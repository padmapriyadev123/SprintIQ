package com.sprintiq.config;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import org.junit.jupiter.api.Test;

class ProductionSafetyCheckTest {
    private static final String GOOD_SECRET = "Zk3pQ9vT1xW7yB5nM2cR8fH4jL6dS0aG";

    private static List<String> check(String secret, boolean secure, String sameSite, String mongo, String front, String oauth, String cors) {
        return ProductionSafetyCheck.problems(secret, secure, sameSite, mongo, front, oauth, cors);
    }

    @Test void validProductionConfigurationHasNoProblems() {
        assertTrue(check(GOOD_SECRET, true, "Lax", "mongodb+srv://u:p@cluster0.abc.mongodb.net/sprintiq_db", "https://app.example.com",
                "https://app.example.com", "https://app.example.com").isEmpty());
    }

    @Test void everyUnsafeSettingIsReported() {
        List<String> p = check("short", false, "Weird", "mongodb://localhost:27017/x", "http://app.example.com", "http://localhost:5173", "*");
        assertEquals(7, p.size(), p.toString());
    }

    @Test void secretsAreNeverEchoedInMessages() {
        String joined = String.join(" ", check("super-secret-value", true, "Lax", "mongodb+srv://user:hunter2@c.mongodb.net/x",
                "https://a.com", "https://a.com", "https://a.com"));
        assertFalse(joined.contains("super-secret-value") || joined.contains("hunter2"));
    }

    @Test void lowEntropySecretIsRejected() { assertFalse(check("a".repeat(40), true, "Lax", "mongodb+srv://c", "https://a.com", "https://a.com", "https://a.com").isEmpty()); }

    @Test void localhostOrWildcardCorsIsRejected() {
        assertFalse(check(GOOD_SECRET, true, "Lax", "mongodb+srv://c", "https://a.com", "https://a.com", "https://a.com,http://localhost:5173").isEmpty());
    }

    @Test void constructorFailsFastOnUnsafeConfig() {
        assertThrows(IllegalStateException.class, () -> new ProductionSafetyCheck("short", false, "Lax", "", "", "", ""));
    }
}
