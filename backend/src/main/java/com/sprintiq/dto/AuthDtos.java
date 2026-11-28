package com.sprintiq.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.sprintiq.entity.User;
import com.sprintiq.util.StrongPassword;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;

/** Request/response shapes for /api/auth/**. Password hashes are never part of any response type. */
public final class AuthDtos {
    private AuthDtos() {}

    public record RegisterRequest(
            @NotBlank(message = "Full name is required.")
            @Size(min = 2, max = 100, message = "Full name must be between 2 and 100 characters.")
            @JsonAlias("fullName") String name,
            @NotBlank(message = "Email is required.")
            @Email(message = "Enter a valid email address.")
            @Size(max = 254, message = "Email is too long.") String email,
            @NotBlank(message = "Password is required.") @StrongPassword String password,
            @NotBlank(message = "Please confirm your password.") String confirmPassword,
            String role) {}

    public record LoginRequest(
            @NotBlank(message = "Email is required.") @Size(max = 254) String email,
            @NotBlank(message = "Password is required.") @Size(max = 200) String password,
            Boolean rememberMe) {}

    public record TokenRequest(@NotBlank(message = "Token is required.") @Size(max = 200) String token) {}

    public record EmailRequest(
            @NotBlank(message = "Email is required.") @Email(message = "Enter a valid email address.")
            @Size(max = 254) String email) {}

    public record ResetPasswordRequest(
            @NotBlank(message = "Token is required.") @Size(max = 200) String token,
            @NotBlank(message = "Password is required.") @StrongPassword String password,
            @NotBlank(message = "Please confirm your password.") String confirmPassword) {}

    public record UserResponse(String id, String name, String email, String role, String accountStatus,
                               boolean emailVerified, Instant createdAt, boolean googleLinked) {
        public static UserResponse from(User u) {
            return new UserResponse(u.getId(), u.getFullName(), u.getEmail(), u.getRole().name(),
                    u.getAccountStatus().name(), u.isEmailVerified(), u.getCreatedAt(), u.getGoogleSub() != null);
        }
    }

    public record AuthResponse(String accessToken, String tokenType, long expiresIn, UserResponse user) {}

    public record RegisterResponse(String message, UserResponse user, boolean verificationEmailDispatched) {}

    public record ProvidersResponse(boolean google) {}

    public record LinkStartResponse(String authorizationUrl) {}

    public record MessageResponse(String message) {}

    public record CsrfResponse(String token, String headerName, String parameterName) {}
}
