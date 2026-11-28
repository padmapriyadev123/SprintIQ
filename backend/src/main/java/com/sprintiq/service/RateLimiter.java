package com.sprintiq.service;

import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * In-memory sliding-window limiter (per application instance). Account lockout in MongoDB backs it up
 * for multi-instance deployments; put a shared limiter (e.g. Redis / API gateway) in front if you scale out.
 */
@Component
public class RateLimiter {
    private final ConcurrentHashMap<String, Deque<Long>> hits = new ConcurrentHashMap<>();

    public int count(String key, Duration window) {
        Deque<Long> d = hits.get(key);
        if (d == null) return 0;
        synchronized (d) { prune(d, window); return d.size(); }
    }

    public void record(String key) {
        Deque<Long> d = hits.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (d) { d.addLast(System.currentTimeMillis()); }
        if (hits.size() > 50_000) hits.entrySet().removeIf(e -> e.getValue().isEmpty());
    }

    /** Atomically checks the limit and records the hit. Returns false when the limit is already reached. */
    public boolean tryAcquire(String key, int max, Duration window) {
        Deque<Long> d = hits.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (d) {
            prune(d, window);
            if (d.size() >= max) return false;
            d.addLast(System.currentTimeMillis());
            return true;
        }
    }

    public void clear(String key) { hits.remove(key); }

    public long retryAfterSeconds(String key, Duration window) {
        Deque<Long> d = hits.get(key);
        if (d == null) return 1;
        synchronized (d) {
            Long oldest = d.peekFirst();
            if (oldest == null) return 1;
            long ms = oldest + window.toMillis() - System.currentTimeMillis();
            return Math.max(1, (ms + 999) / 1000);
        }
    }

    private static void prune(Deque<Long> d, Duration window) {
        long cutoff = System.currentTimeMillis() - window.toMillis();
        while (!d.isEmpty() && d.peekFirst() < cutoff) d.pollFirst();
    }
}
