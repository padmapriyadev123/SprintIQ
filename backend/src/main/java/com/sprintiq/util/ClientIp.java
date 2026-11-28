package com.sprintiq.util;

import jakarta.servlet.http.HttpServletRequest;

/**
 * Client address for rate limiting. Behind Vercel/Render the TCP peer is a proxy, so (only when explicitly enabled with
 * TRUST_FORWARDED_FOR=true) the first X-Forwarded-For entry is used. That header is client-controlled if someone calls
 * the backend directly, so the per-email limit and database lockout - which do not depend on it - remain the real brute-force defence.
 */
public final class ClientIp {
    private ClientIp() {}

    public static String of(HttpServletRequest request, boolean trustForwardedFor) {
        if (trustForwardedFor) {
            String xff = request.getHeader("X-Forwarded-For");
            if (xff != null && !xff.isBlank()) {
                String first = xff.split(",")[0].trim();
                if (first.length() <= 45 && first.matches("[0-9a-fA-F:.]+")) return first;
            }
        }
        return request.getRemoteAddr();
    }
}
