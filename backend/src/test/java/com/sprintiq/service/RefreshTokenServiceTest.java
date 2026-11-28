package com.sprintiq.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import com.sprintiq.entity.RefreshToken;
import com.sprintiq.exception.ApiException;
import com.sprintiq.repository.RefreshTokenRepository;
import com.sprintiq.util.TokenUtil;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;

class RefreshTokenServiceTest {
    RefreshTokenRepository repo = mock(RefreshTokenRepository.class);
    MongoTemplate mongo = mock(MongoTemplate.class);
    RefreshTokenService svc;

    @BeforeEach void setUp() {
        svc = new RefreshTokenService(repo, mongo, 14, 24, 30, 10);
        when(repo.save(any(RefreshToken.class))).thenAnswer(i -> i.getArgument(0));
    }

    private RefreshToken stored(String raw, String reason, Instant revokedAt) {
        RefreshToken t = new RefreshToken();
        t.setUserId("u1"); t.setTokenFamilyId("fam1"); t.setTokenHash(TokenUtil.sha256Hex(raw));
        t.setPersistent(true); t.setCreatedAt(Instant.now()); t.setFamilyCreatedAt(Instant.now());
        t.setExpiresAt(Instant.now().plusSeconds(3600)); t.setRevokedAt(revokedAt); t.setRevokedReason(reason);
        return t;
    }

    private void claimReturns(RefreshToken t) {
        when(mongo.findAndModify(any(Query.class), any(Update.class), any(FindAndModifyOptions.class), eq(RefreshToken.class))).thenReturn(t);
    }

    @Test void startSessionStoresOnlyHash() {
        RefreshTokenService.Issued i = svc.startSession("u1", true);
        verify(repo).save(argThat((RefreshToken t) -> t.getTokenHash().equals(TokenUtil.sha256Hex(i.rawToken()))
                && !t.getTokenHash().equals(i.rawToken())));
    }

    @Test void rotationIssuesNewTokenInSameFamily() {
        claimReturns(stored("old", null, null));
        RefreshTokenService.Rotation r = svc.rotate("old");
        assertEquals("u1", r.userId());
        assertNotEquals("old", r.issued().rawToken());
        verify(repo).save(argThat((RefreshToken t) -> "fam1".equals(t.getTokenFamilyId())));
    }

    @Test void reuseOfRotatedTokenRevokesFamily() {
        claimReturns(null);
        when(repo.findByTokenHash(TokenUtil.sha256Hex("stolen"))).thenReturn(Optional.of(stored("stolen", "ROTATED", Instant.now().minusSeconds(120))));
        ApiException e = assertThrows(ApiException.class, () -> svc.rotate("stolen"));
        assertEquals(HttpStatus.UNAUTHORIZED, e.getStatus());
        verify(mongo).updateMulti(any(Query.class), any(Update.class), eq(RefreshToken.class)); // family revoked
    }

    @Test void concurrentRefreshInsideGraceWindowDoesNotRevokeFamily() {
        claimReturns(null);
        when(repo.findByTokenHash(TokenUtil.sha256Hex("tab2"))).thenReturn(Optional.of(stored("tab2", "ROTATED", Instant.now().minusSeconds(2))));
        ApiException e = assertThrows(ApiException.class, () -> svc.rotate("tab2"));
        assertEquals(HttpStatus.CONFLICT, e.getStatus());
        verify(mongo, never()).updateMulti(any(Query.class), any(Update.class), eq(RefreshToken.class));
    }

    @Test void unknownOrMissingTokenRejected() {
        claimReturns(null);
        when(repo.findByTokenHash(any())).thenReturn(Optional.empty());
        assertEquals(HttpStatus.UNAUTHORIZED, assertThrows(ApiException.class, () -> svc.rotate("nope")).getStatus());
        assertEquals(HttpStatus.UNAUTHORIZED, assertThrows(ApiException.class, () -> svc.rotate(null)).getStatus());
    }

    @Test void logoutRevokesWholeFamily() {
        when(repo.findByTokenHash(TokenUtil.sha256Hex("cur"))).thenReturn(Optional.of(stored("cur", null, null)));
        svc.revokeSessionOf("cur");
        verify(mongo).updateMulti(any(Query.class), any(Update.class), eq(RefreshToken.class));
    }
}
