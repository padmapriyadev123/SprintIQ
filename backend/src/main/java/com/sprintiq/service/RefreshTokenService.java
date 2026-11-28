package com.sprintiq.service;

import com.sprintiq.entity.RefreshToken;
import com.sprintiq.exception.ApiException;
import com.sprintiq.repository.RefreshTokenRepository;
import com.sprintiq.util.TokenUtil;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

/**
 * Refresh-token rotation with token families and reuse detection.
 * - 256-bit random opaque tokens; only SHA-256 hashes are stored.
 * - Each refresh atomically revokes the presented token and issues a successor in the same family.
 * - Presenting an already-rotated token (outside a short grace window for concurrent tabs) is treated as theft:
 *   the whole family is revoked.
 */
@Service
public class RefreshTokenService {
    private static final Logger log = LoggerFactory.getLogger(RefreshTokenService.class);

    public record Issued(String rawToken, Instant expiresAt, boolean persistent) {}
    public record Rotation(String userId, Issued issued) {}

    private final RefreshTokenRepository repo;
    private final MongoTemplate mongo;
    private final Duration persistentTtl;
    private final Duration sessionTtl;
    private final Duration maxFamilyAge;
    private final Duration reuseGrace;

    public RefreshTokenService(RefreshTokenRepository repo, MongoTemplate mongo,
                               @Value("${app.refresh.days-persistent:14}") long persistentDays,
                               @Value("${app.refresh.hours-session:24}") long sessionHours,
                               @Value("${app.refresh.max-session-days:30}") long maxSessionDays,
                               @Value("${app.refresh.reuse-grace-seconds:10}") long graceSeconds) {
        this.repo = repo;
        this.mongo = mongo;
        this.persistentTtl = Duration.ofDays(persistentDays);
        this.sessionTtl = Duration.ofHours(sessionHours);
        this.maxFamilyAge = Duration.ofDays(maxSessionDays);
        this.reuseGrace = Duration.ofSeconds(graceSeconds);
    }

    /** Starts a new session (new token family) at login. */
    public Issued startSession(String userId, boolean persistent) {
        Instant now = Instant.now();
        return store(userId, UUID.randomUUID().toString(), persistent, now, now);
    }

    public Rotation rotate(String rawToken) {
        if (rawToken == null || rawToken.isBlank() || rawToken.length() > 200) {
            throw ApiException.unauthorized("Session expired. Please sign in again.");
        }
        String hash = TokenUtil.sha256Hex(rawToken);
        Instant now = Instant.now();

        // Atomic claim: only ONE concurrent request can flip revokedAt from null for this token.
        Query active = Query.query(Criteria.where("tokenHash").is(hash).and("revokedAt").is(null).and("expiresAt").gt(now));
        Update revoke = new Update().set("revokedAt", now).set("revokedReason", "ROTATED");
        RefreshToken old = mongo.findAndModify(active, revoke, FindAndModifyOptions.options().returnNew(false), RefreshToken.class);

        if (old == null) {
            repo.findByTokenHash(hash).ifPresent(existing -> {
                if (existing.getRevokedAt() != null && "ROTATED".equals(existing.getRevokedReason())) {
                    if (existing.getRevokedAt().plus(reuseGrace).isAfter(now)) {
                        throw ApiException.conflict("Session refresh already in progress. Please retry.");
                    }
                    revokeFamily(existing.getTokenFamilyId(), "REUSE_DETECTED");
                    log.warn("Refresh-token reuse detected; session family revoked for user {}", existing.getUserId());
                }
            });
            throw ApiException.unauthorized("Session expired. Please sign in again.");
        }

        Instant familyStart = old.getFamilyCreatedAt() != null ? old.getFamilyCreatedAt() : old.getCreatedAt();
        if (familyStart.plus(maxFamilyAge).isBefore(now)) {
            revokeFamily(old.getTokenFamilyId(), "EXPIRED");
            throw ApiException.unauthorized("Session expired. Please sign in again.");
        }
        Issued next = store(old.getUserId(), old.getTokenFamilyId(), old.isPersistent(), familyStart, now);
        return new Rotation(old.getUserId(), next);
    }

    /** Logout: revokes the whole session family of the presented token (if it is valid or already revoked). */
    public void revokeSessionOf(String rawToken) {
        if (rawToken == null || rawToken.isBlank() || rawToken.length() > 200) return;
        repo.findByTokenHash(TokenUtil.sha256Hex(rawToken))
                .ifPresent(t -> revokeFamily(t.getTokenFamilyId(), "LOGOUT"));
    }

    public void revokeFamily(String familyId, String reason) {
        mongo.updateMulti(Query.query(Criteria.where("tokenFamilyId").is(familyId).and("revokedAt").is(null)),
                new Update().set("revokedAt", Instant.now()).set("revokedReason", reason), RefreshToken.class);
    }

    public void revokeAllForUser(String userId, String reason) {
        mongo.updateMulti(Query.query(Criteria.where("userId").is(userId).and("revokedAt").is(null)),
                new Update().set("revokedAt", Instant.now()).set("revokedReason", reason), RefreshToken.class);
    }

    private Issued store(String userId, String familyId, boolean persistent, Instant familyStart, Instant now) {
        String raw = TokenUtil.randomToken(32);
        RefreshToken t = new RefreshToken();
        t.setUserId(userId);
        t.setTokenHash(TokenUtil.sha256Hex(raw));
        t.setTokenFamilyId(familyId);
        t.setPersistent(persistent);
        t.setFamilyCreatedAt(familyStart);
        t.setCreatedAt(now);
        t.setExpiresAt(now.plus(persistent ? persistentTtl : sessionTtl));
        repo.save(t);
        return new Issued(raw, t.getExpiresAt(), persistent);
    }
}
