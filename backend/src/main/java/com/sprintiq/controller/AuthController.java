package com.sprintiq.controller;

import com.sprintiq.dto.AuthDtos.*;
import com.sprintiq.entity.OneTimeToken;
import com.sprintiq.exception.ApiException;
import com.sprintiq.util.ClientIp;
import org.springframework.beans.factory.annotation.Value;
import com.sprintiq.security.OAuthCookieService;
import com.sprintiq.service.OneTimeTokenService;
import java.time.Duration;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import com.sprintiq.security.UserPrincipal;
import com.sprintiq.service.AuthService;
import com.sprintiq.service.RefreshCookieService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService auth;
    private final RefreshCookieService cookies;

    private final ObjectProvider<ClientRegistrationRepository> googleClients;
    private final OneTimeTokenService oneTime;
    private final OAuthCookieService oauthCookies;
    private final boolean trustForwardedFor;

    public AuthController(AuthService auth, RefreshCookieService cookies, ObjectProvider<ClientRegistrationRepository> googleClients,
                          OneTimeTokenService oneTime, OAuthCookieService oauthCookies,
                          @Value("${app.security.trust-forwarded-for:false}") boolean trustForwardedFor) {
        this.trustForwardedFor = trustForwardedFor;
        this.auth = auth;
        this.cookies = cookies;
        this.googleClients = googleClients;
        this.oneTime = oneTime;
        this.oauthCookies = oauthCookies;
    }

    /** Which sign-in providers are enabled (lets the login page enable/disable the Google button). */
    @GetMapping("/providers")
    public ProvidersResponse providers() { return new ProvidersResponse(googleClients.getIfAvailable() != null); }

    /**
     * Step 1 of linking Google to the CURRENT account: a signed-in user gets a single-use, 5-minute intent in an HttpOnly
     * cookie, then the browser navigates to the Google authorization URL. The user id is never taken from the client.
     */
    @PostMapping("/google/link/start")
    public LinkStartResponse startGoogleLink(@AuthenticationPrincipal UserPrincipal principal, HttpServletResponse res) {
        if (googleClients.getIfAvailable() == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Google sign-in is not configured on this server.");
        }
        String intent = oneTime.issue(principal.getId(), OneTimeToken.Type.GOOGLE_LINK, Duration.ofMinutes(5));
        oauthCookies.set(res, OAuthCookieService.LINK_INTENT_COOKIE, intent, OAuthCookieService.LINK_PATH, Duration.ofMinutes(5));
        return new LinkStartResponse("/api/oauth2/authorization/google");
    }

    @PostMapping("/register")
    public ResponseEntity<RegisterResponse> register(@Valid @RequestBody RegisterRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(auth.register(req));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest req, HttpServletRequest http, HttpServletResponse res) {
        AuthService.LoginResult r = auth.login(req, ClientIp.of(http, trustForwardedFor));
        cookies.write(res, r.refresh());
        return noStore(r.body());
    }

    /** Requires the HttpOnly refresh cookie AND a valid CSRF header (enforced by the security filter chain). */
    @PostMapping("/refresh")
    public ResponseEntity<AuthResponse> refresh(@CookieValue(name = RefreshCookieService.COOKIE_NAME, required = false) String refreshToken,
                                                HttpServletResponse res) {
        try {
            AuthService.LoginResult r = auth.refresh(refreshToken);
            cookies.write(res, r.refresh());
            return noStore(r.body());
        } catch (ApiException e) {
            if (e.getStatus() == HttpStatus.UNAUTHORIZED) cookies.clear(res);
            throw e;
        }
    }

    @PostMapping("/logout")
    public ResponseEntity<MessageResponse> logout(@CookieValue(name = RefreshCookieService.COOKIE_NAME, required = false) String refreshToken,
                                                  HttpServletResponse res) {
        auth.logout(refreshToken);
        cookies.clear(res);
        return ResponseEntity.ok(new MessageResponse("Signed out."));
    }

    @GetMapping("/me")
    public UserResponse me(@AuthenticationPrincipal UserPrincipal principal) {
        return auth.me(principal.getId());
    }

    @PostMapping("/verify-email")
    public MessageResponse verifyEmail(@Valid @RequestBody TokenRequest req) { return auth.verifyEmail(req.token()); }

    @PostMapping("/resend-verification")
    public MessageResponse resend(@Valid @RequestBody EmailRequest req, HttpServletRequest http) {
        return auth.resendVerification(req.email(), ClientIp.of(http, trustForwardedFor));
    }

    @PostMapping("/forgot-password")
    public MessageResponse forgot(@Valid @RequestBody EmailRequest req, HttpServletRequest http) {
        return auth.forgotPassword(req.email(), ClientIp.of(http, trustForwardedFor));
    }

    @PostMapping("/reset-password")
    public MessageResponse reset(@Valid @RequestBody ResetPasswordRequest req) { return auth.resetPassword(req); }

    /** Issues the CSRF token (also sets the XSRF-TOKEN cookie). The SPA echoes the token in the X-XSRF-TOKEN header. */
    @GetMapping("/csrf")
    public ResponseEntity<CsrfResponse> csrf(CsrfToken token) {
        return noStore(new CsrfResponse(token.getToken(), token.getHeaderName(), token.getParameterName()));
    }

    private static <T> ResponseEntity<T> noStore(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);
    }
}
