# Google sign-in for SprintIQ

## How it works
```
Browser ── GET /api/oauth2/authorization/google ──▶ Spring (state, nonce, PKCE saved in MongoDB, HttpOnly binding cookie)
        ◀── 302 ── accounts.google.com ── user picks account & consents
        ── GET /api/login/oauth2/code/google?code&state ──▶ Spring validates state+cookie, exchanges code (client secret),
                                                            validates the ID token (signature, issuer, audience, nonce)
        GoogleOAuthSuccessHandler: find/create the SprintIQ user → same refresh-token session + HttpOnly cookie as password login
        ◀── 302 ── {FRONTEND_URL}/oauth/callback?status=success      (a status/error CODE only – never a token)
SPA: AuthProvider calls the existing POST /api/auth/refresh → SprintIQ JWT (JwtService) in memory.
```
Google's own tokens are discarded; SprintIQ never uses them as its JWT. Logout, refresh rotation, reuse detection and RBAC are the existing ones.

## Account rules
| Situation | Result |
|---|---|
| Google id already linked | signs in that user (role/password untouched); DISABLED → `account_disabled` |
| Google email not verified | rejected (`unverified_email`) |
| New email | account created: role **DEVELOPER**, email verified, random unusable password (use *Forgot password* to add one) |
| Email already used by an email/password account | **not auto-linked** (a pre-registered attacker account could otherwise keep access) → `link_required`. The owner signs in with the password, then Settings → *Link Google account* |
| Linking while signed in | server issues a single-use 5-min intent (HttpOnly cookie); Google account must not belong to another user |
Admin accounts are never created or promoted through Google.

## MongoDB changes (additive)
`users`: `googleSub` (unique, sparse index), `googleEmail`, `googleLinkedAt`, `authProviders` (legacy users migrated to `["LOCAL"]`). New collection `oauth_states` (state, binding hash, PKCE/nonce, expiry – TTL index, deleted on first use).

## Google Cloud Console
1. <https://console.cloud.google.com> → create/select a project.
2. **APIs & Services → OAuth consent screen**: User type *External* (or Internal for Workspace); app name, support email, developer email; scopes `openid`, `email`, `profile`; while in *Testing* add your Google accounts as **Test users**.
3. **Credentials → Create credentials → OAuth client ID → Web application**.
4. **Authorized JavaScript origins**: `http://localhost:5173` (dev) · `https://your-domain` (prod).
5. **Authorized redirect URIs** (must match exactly – this is the URL the backend sends to Google):
   * dev: `http://localhost:5173/api/login/oauth2/code/google`
   * prod: `https://your-domain/api/login/oauth2/code/google`
6. Copy the client ID/secret into `backend/.env` (never commit them):
```
GOOGLE_CLIENT_ID=...apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=...
OAUTH_PUBLIC_BASE_URL=http://localhost:5173      # origin the browser uses (dev: the Vite dev server proxies /api)
FRONTEND_URL=http://localhost:5173
```
Production: `OAUTH_PUBLIC_BASE_URL=https://your-domain`, `FRONTEND_URL=https://your-domain`, `COOKIE_SECURE=true`, serve SPA and `/api` from the same origin (the provided nginx does), terminate TLS in front.
Without `GOOGLE_CLIENT_ID` the Google feature is simply off (button disabled) and password login is unchanged.

## Troubleshooting
| Symptom | Cause / fix |
|---|---|
| Google page: `redirect_uri_mismatch` | the URI in Google Console differs from `OAUTH_PUBLIC_BASE_URL + /api/login/oauth2/code/google` (scheme, host, port, path) |
| Google page: `access blocked / app not verified` | consent screen in Testing → add your account as Test user |
| Back on login with "Google sign-in failed" | state/cookie mismatch (cookies blocked, different host than `OAUTH_PUBLIC_BASE_URL`, flow older than 10 min) – always start from the same origin you registered; check backend log line `Google OAuth callback rejected: <code>` |
| "An account with this email already exists…" | by design: sign in with password, then link from Settings |
| Button greyed out | `GOOGLE_CLIENT_ID`/`SECRET` not set on the backend (`GET /api/auth/providers` → `{"google":false}`) |
| App refuses to start: "GOOGLE_CLIENT_SECRET is missing" | set both variables or neither |
| Signed in on callback but bounced to login | refresh cookie not stored: in production `COOKIE_SECURE=true` needs HTTPS; cross-site setups need `COOKIE_SAME_SITE=None` |
