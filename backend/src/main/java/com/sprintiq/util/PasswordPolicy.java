package com.sprintiq.util;

import java.nio.charset.StandardCharsets;

/** Single source of truth for the password policy (registration, reset, admin provisioning, bootstrap). */
public final class PasswordPolicy {
    private PasswordPolicy() {}

    public static boolean isStrong(String p) {
        if (p == null) return false;
        int bytes = p.getBytes(StandardCharsets.UTF_8).length; // BCrypt only reads the first 72 bytes
        if (p.length() < 8 || bytes > 72) return false;
        boolean lower = false, upper = false, digit = false, symbol = false;
        for (int i = 0; i < p.length(); i++) {
            char c = p.charAt(i);
            if (Character.isLowerCase(c)) lower = true;
            else if (Character.isUpperCase(c)) upper = true;
            else if (Character.isDigit(c)) digit = true;
            else if (!Character.isWhitespace(c)) symbol = true;
        }
        return lower && upper && digit && symbol;
    }
}
