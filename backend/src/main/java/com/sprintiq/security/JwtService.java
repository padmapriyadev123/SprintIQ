package com.sprintiq.security;

import com.sprintiq.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Issues and validates short-lived signed access tokens (HMAC-SHA).
 * The signing secret comes ONLY from configuration (JWT_SECRET); the app refuses to start without a strong one.
 */
@Service
public class JwtService {
    private final SecretKey key;
    private final Duration accessTtl;
    private final String issuer;

    public JwtService(@Value("${app.jwt.secret:}") String secret,
                      @Value("${app.jwt.access-token-minutes:10}") long accessMinutes,
                      @Value("${app.jwt.issuer:sprintiq}") String issuer) {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("JWT_SECRET is not set. Set the JWT_SECRET environment variable to a random string of at least 32 characters.");
        }
        byte[] bytes = secret.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < 32) {
            throw new IllegalStateException("JWT_SECRET is too short: it must be at least 32 characters (256 bits).");
        }
        if (accessMinutes < 1 || accessMinutes > 60) {
            throw new IllegalStateException("JWT_ACCESS_TOKEN_MINUTES must be between 1 and 60 (recommended 5-15).");
        }
        this.key = Keys.hmacShaKeyFor(bytes);
        this.accessTtl = Duration.ofMinutes(accessMinutes);
        this.issuer = issuer;
    }

    public long getExpiresInSeconds() { return accessTtl.toSeconds(); }

    public String generateAccessToken(User user) {
        Instant now = Instant.now();
        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .issuer(issuer)
                .subject(user.getId())
                .claim("email", user.getEmail())
                .claim("role", user.getRole().name())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(accessTtl)))
                .signWith(key)
                .compact();
    }

    /** Verifies signature, expiry and issuer. Throws JwtException/IllegalArgumentException for anything invalid. */
    public Claims parse(String token) throws JwtException {
        Claims c = Jwts.parser().verifyWith(key).requireIssuer(issuer).build().parseSignedClaims(token).getPayload();
        if (c.getSubject() == null || c.getSubject().isBlank() || c.getIssuedAt() == null || c.getExpiration() == null) {
            throw new JwtException("Missing required claims");
        }
        return c;
    }
}
