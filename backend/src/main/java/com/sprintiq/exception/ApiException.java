package com.sprintiq.exception;

import java.util.Map;
import org.springframework.http.HttpStatus;

public class ApiException extends RuntimeException {
    private final HttpStatus status;
    private final Map<String, String> errors;
    private final String code;
    private final Long retryAfterSeconds;

    public ApiException(HttpStatus status, String message) { this(status, message, null, null, null); }

    public ApiException(HttpStatus status, String message, Map<String, String> errors, String code, Long retryAfterSeconds) {
        super(message, null, false, false); // no stack trace needed for expected API errors
        this.status = status;
        this.errors = errors;
        this.code = code;
        this.retryAfterSeconds = retryAfterSeconds;
    }

    public static ApiException badRequest(String m) { return new ApiException(HttpStatus.BAD_REQUEST, m); }
    public static ApiException fieldError(String field, String m) { return new ApiException(HttpStatus.BAD_REQUEST, m, Map.of(field, m), null, null); }
    public static ApiException unauthorized(String m) { return new ApiException(HttpStatus.UNAUTHORIZED, m); }
    public static ApiException forbidden(String m) { return new ApiException(HttpStatus.FORBIDDEN, m); }
    public static ApiException notFound(String m) { return new ApiException(HttpStatus.NOT_FOUND, m); }
    public static ApiException conflict(String m) { return new ApiException(HttpStatus.CONFLICT, m); }
    public static ApiException tooMany(String m, long retryAfter) { return new ApiException(HttpStatus.TOO_MANY_REQUESTS, m, null, null, retryAfter); }
    public static ApiException withCode(HttpStatus s, String m, String code) { return new ApiException(s, m, null, code, null); }

    public HttpStatus getStatus() { return status; }
    public Map<String, String> getErrors() { return errors; }
    public String getCode() { return code; }
    public Long getRetryAfterSeconds() { return retryAfterSeconds; }
}
