package com.sprintiq.util;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

class PasswordPolicyTest {
    @Test void acceptsStrongPassword() { assertTrue(PasswordPolicy.isStrong("Str0ng!Pass")); }
    @Test void rejectsTooShort() { assertFalse(PasswordPolicy.isStrong("Ab1!")); }
    @Test void rejectsMissingUpper() { assertFalse(PasswordPolicy.isStrong("weak1234!")); }
    @Test void rejectsMissingLower() { assertFalse(PasswordPolicy.isStrong("WEAK1234!")); }
    @Test void rejectsMissingDigit() { assertFalse(PasswordPolicy.isStrong("Weakpass!!")); }
    @Test void rejectsMissingSymbol() { assertFalse(PasswordPolicy.isStrong("Weakpass123")); }
    @Test void rejectsOver72Bytes() { assertFalse(PasswordPolicy.isStrong("Aa1!" + "x".repeat(70))); }
    @Test void rejectsNull() { assertFalse(PasswordPolicy.isStrong(null)); }
}
