package com.sprintiq.service;

import com.sprintiq.entity.OneTimeToken;
import com.sprintiq.exception.ApiException;
import com.sprintiq.repository.OneTimeTokenRepository;
import com.sprintiq.util.TokenUtil;
import java.time.Duration;
import java.time.Instant;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

/** Single-use, expiring, hashed tokens for email verification and password reset. */
@Service
public class OneTimeTokenService {
    private final OneTimeTokenRepository repo;
    private final MongoTemplate mongo;

    public OneTimeTokenService(OneTimeTokenRepository repo, MongoTemplate mongo) {
        this.repo = repo;
        this.mongo = mongo;
    }

    /** Issues a new token and invalidates any earlier unused token of the same type for that user. Returns the RAW token. */
    public String issue(String userId, OneTimeToken.Type type, Duration ttl) {
        repo.deleteByUserIdAndTypeAndUsedAtIsNull(userId, type);
        String raw = TokenUtil.randomToken(32);
        OneTimeToken t = new OneTimeToken();
        t.setUserId(userId);
        t.setType(type);
        t.setTokenHash(TokenUtil.sha256Hex(raw));
        t.setExpiresAt(Instant.now().plus(ttl));
        repo.save(t);
        return raw;
    }

    /** Atomically marks the token used and returns its userId; throws 400 if unknown, expired or already used. */
    public String consume(String raw, OneTimeToken.Type type) {
        if (raw == null || raw.isBlank() || raw.length() > 200) throw invalid();
        Instant now = Instant.now();
        Query q = Query.query(Criteria.where("tokenHash").is(TokenUtil.sha256Hex(raw))
                .and("type").is(type).and("usedAt").is(null).and("expiresAt").gt(now));
        OneTimeToken t = mongo.findAndModify(q, new Update().set("usedAt", now),
                FindAndModifyOptions.options().returnNew(true), OneTimeToken.class);
        if (t == null) throw invalid();
        return t.getUserId();
    }

    private static ApiException invalid() {
        return ApiException.badRequest("This link is invalid or has expired. Please request a new one.");
    }
}
