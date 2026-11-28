package com.sprintiq.service;

import static org.junit.jupiter.api.Assertions.*;

import com.sprintiq.util.ClientIp;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

class ClientIpTest {
    private static MockHttpServletRequest req(String xff) {
        MockHttpServletRequest r = new MockHttpServletRequest(); r.setRemoteAddr("10.0.0.5");
        if (xff != null) r.addHeader("X-Forwarded-For", xff);
        return r;
    }

    @Test void ignoresForwardedHeaderUnlessTrusted() { assertEquals("10.0.0.5", ClientIp.of(req("1.2.3.4"), false)); }
    @Test void usesFirstForwardedAddressWhenTrusted() { assertEquals("203.0.113.9", ClientIp.of(req("203.0.113.9, 76.76.21.21"), true)); }
    @Test void rejectsGarbageHeaderValues() { assertEquals("10.0.0.5", ClientIp.of(req("<script>"), true)); }
    @Test void fallsBackToRemoteAddress() { assertEquals("10.0.0.5", ClientIp.of(req(null), true)); }
}
