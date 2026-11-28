package com.sprintiq.security;

import static org.junit.jupiter.api.Assertions.*;

import com.sprintiq.entity.Role;
import com.sprintiq.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import org.junit.jupiter.api.Test;

class JwtServiceTest {
    private static final String SECRET = "unit-test-secret-unit-test-secret-0123456789";
    private final JwtService jwt = new JwtService(SECRET, 10, "sprintiq");

    private User user() {
        User u = new User();
        u.setId("u1"); u.setEmail("a@b.com"); u.setRole(Role.SCRUM_MASTER);
        return u;
    }

    @Test void validTokenRoundTrips() {
        Claims c = jwt.parse(jwt.generateAccessToken(user()));
        assertEquals("u1", c.getSubject());
        assertEquals("SCRUM_MASTER", c.get("role", String.class));
        assertNotNull(c.getExpiration());
        assertTrue(c.getExpiration().getTime() - c.getIssuedAt().getTime() <= 10 * 60 * 1000L + 1000);
    }

    @Test void expiredTokenRejected() {
        String t = Jwts.builder().subject("u1").issuer("sprintiq").issuedAt(new Date(System.currentTimeMillis() - 120_000))
                .expiration(new Date(System.currentTimeMillis() - 60_000))
                .signWith(Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8))).compact();
        assertThrows(JwtException.class, () -> jwt.parse(t));
    }

    @Test void wrongSignatureRejected() {
        String t = Jwts.builder().subject("u1").issuer("sprintiq").issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(Keys.hmacShaKeyFor("another-secret-another-secret-0123456789!!".getBytes(StandardCharsets.UTF_8))).compact();
        assertThrows(JwtException.class, () -> jwt.parse(t));
    }

    @Test void wrongIssuerRejected() {
        String t = Jwts.builder().subject("u1").issuer("evil").issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8))).compact();
        assertThrows(JwtException.class, () -> jwt.parse(t));
    }

    @Test void unsignedTokenRejected() {
        String t = Jwts.builder().subject("u1").issuer("sprintiq").expiration(new Date(System.currentTimeMillis() + 60_000)).compact();
        assertThrows(JwtException.class, () -> jwt.parse(t));
    }

    @Test void malformedTokenRejected() {
        assertThrows(JwtException.class, () -> jwt.parse("not.a.jwt"));
        assertThrows(RuntimeException.class, () -> jwt.parse(""));
    }

    @Test void refusesMissingOrShortSecret() {
        assertThrows(IllegalStateException.class, () -> new JwtService("", 10, "sprintiq"));
        assertThrows(IllegalStateException.class, () -> new JwtService("short", 10, "sprintiq"));
    }
}
