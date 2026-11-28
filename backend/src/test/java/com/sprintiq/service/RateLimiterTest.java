package com.sprintiq.service;

import static org.junit.jupiter.api.Assertions.*;

import java.time.Duration;
import org.junit.jupiter.api.Test;

class RateLimiterTest {
    @Test void blocksAfterLimitAndClears() {
        RateLimiter r = new RateLimiter();
        Duration w = Duration.ofMinutes(5);
        assertTrue(r.tryAcquire("k", 2, w));
        assertTrue(r.tryAcquire("k", 2, w));
        assertFalse(r.tryAcquire("k", 2, w));
        assertTrue(r.retryAfterSeconds("k", w) > 0);
        r.clear("k");
        assertTrue(r.tryAcquire("k", 2, w));
    }

    @Test void keysAreIndependent() {
        RateLimiter r = new RateLimiter();
        r.record("a"); r.record("a");
        assertEquals(2, r.count("a", Duration.ofMinutes(1)));
        assertEquals(0, r.count("b", Duration.ofMinutes(1)));
    }
}
