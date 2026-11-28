package com.sprintiq.service;

/** Expected, user-facing failures of the Google flow. The code (never a message or token) is sent to the frontend. */
public class OAuthLoginException extends RuntimeException {
    public enum Code {
        UNVERIFIED_EMAIL("unverified_email"), ACCOUNT_DISABLED("account_disabled"), LINK_REQUIRED("link_required"),
        ALREADY_LINKED("already_linked"), INVALID_PROFILE("oauth_failed"), SERVER_ERROR("oauth_failed");
        public final String param;
        Code(String param) { this.param = param; }
    }

    private final Code code;

    public OAuthLoginException(Code code) {
        super(code.name(), null, false, false);
        this.code = code;
    }

    public Code getCode() { return code; }
}
