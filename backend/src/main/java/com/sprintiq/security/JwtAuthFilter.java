package com.sprintiq.security;

import com.sprintiq.entity.AccountStatus;
import com.sprintiq.entity.User;
import com.sprintiq.repository.UserRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Bearer-token authentication. NOT a Spring bean on purpose: it is created inside SecurityConfig and added only to the
 * security filter chain (a @Component filter would also be auto-registered as a plain servlet filter and run twice).
 * Identity and role are always re-loaded from MongoDB; the token's claims are never trusted for authorization.
 */
public class JwtAuthFilter extends OncePerRequestFilter {
    private final JwtService jwt;
    private final UserRepository users;

    public JwtAuthFilter(JwtService jwt, UserRepository users) {
        this.jwt = jwt;
        this.users = users;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String header = req.getHeader("Authorization");
        if (header != null && header.regionMatches(true, 0, "Bearer ", 0, 7)) {
            String token = header.substring(7).trim();
            try {
                Claims claims = jwt.parse(token);
                Optional<User> found = users.findById(claims.getSubject());
                if (found.isPresent() && isUsable(found.get(), claims)) {
                    UserPrincipal principal = UserPrincipal.from(found.get());
                    var auth = new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities());
                    auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(req));
                    SecurityContextHolder.getContext().setAuthentication(auth);
                }
            } catch (JwtException | IllegalArgumentException e) {
                SecurityContextHolder.clearContext(); // invalid/expired/forged -> stays unauthenticated -> 401
            }
        }
        chain.doFilter(req, res);
    }

    private static boolean isUsable(User u, Claims claims) {
        if (u.getAccountStatus() != AccountStatus.ACTIVE) return false;
        if (u.getTokensValidAfter() != null
                && claims.getIssuedAt().toInstant().isBefore(u.getTokensValidAfter().truncatedTo(ChronoUnit.SECONDS))) {
            return false;
        }
        return true;
    }
}
