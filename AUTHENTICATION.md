# SprintIQ – Authentication & Authorization

## Architecture
```
React (Vite)  --/api (proxy)-->  Spring Boot  -->  MongoDB
 access token: memory only         JwtAuthFilter       users, refresh_tokens, one_time_tokens
 refresh token: HttpOnly cookie    RBAC + project-level checks
 CSRF: X-XSRF-TOKEN header         BCrypt(12), SHA-256 for opaque tokens
```
* **Login** → BCrypt check via `AuthenticationManager` → 10-min signed JWT (returned in JSON, kept in JS memory) + random 256-bit refresh token (HttpOnly cookie `siq_refresh`, path `/api/auth`, only its SHA-256 stored).
* **Refresh** (`POST /api/auth/refresh`, cookie + CSRF header) atomically revokes the presented token and issues a successor in the same *family*. Re-presenting a rotated token (outside a 10 s multi-tab grace window) revokes the whole family. Sessions also die after 30 days regardless of activity.
* **Every request** re-loads the user from MongoDB: role and status come from the database, never from the token or the client. Disabled users, and tokens issued before a password reset, are rejected.
* **Authorization**: `@PreAuthorize` per endpoint + `AccessControlService` (project owner/member) + `TaskService` rules.

| Role | Can do |
|---|---|
| ADMIN | everything, incl. `/api/admin/users`, all projects |
| PRODUCT_OWNER | create/update/delete own projects, manage members, create/edit/delete tasks (backlog) |
| SCRUM_MASTER | create/delete sprints, create/edit/delete tasks in member projects |
| DEVELOPER | create tasks; edit tasks assigned to them/unassigned (cannot reassign/delete) |
| TESTER | change task **status** only |
All non-admin access requires project membership (owner or listed member).

## MongoDB collections
* `users`: id, fullName, email (unique idx), passwordHash, role, accountStatus (ACTIVE/DISABLED), emailVerified, failedLoginAttempts, lockedUntil, tokensValidAfter, createdAt, updatedAt
* `refresh_tokens`: id, userId, tokenHash (unique), tokenFamilyId, expiresAt (TTL), revokedAt, revokedReason, persistent, familyCreatedAt, createdAt
* `one_time_tokens`: id, userId, type (EMAIL_VERIFICATION/PASSWORD_RESET), tokenHash (unique), expiresAt (TTL), usedAt, createdAt
* `projects`: + ownerId, memberIds · `tasks`: + createdBy, createdAt, updatedAt · `sprints`: + createdBy, createdAt

On first start `DataMigrationRunner` upgrades old data: `name→fullName`, `password→passwordHash`, `status→accountStatus`, legacy users marked email-verified, legacy projects get `ownerId` from `ownerEmail`.

## API
| Endpoint | Auth | Notes |
|---|---|---|
| `POST /api/auth/register` | public | `{name,email,password,confirmPassword,role}` → 201 `{message,user,verificationEmailDispatched}`. Roles: PRODUCT_OWNER, SCRUM_MASTER, DEVELOPER, TESTER. ADMIN → 403. Duplicate → 409. Invalid → 400 `{message,errors{field}}` |
| `POST /api/auth/login` | public | `{email,password,rememberMe}` → `{accessToken,tokenType,expiresIn,user}` + refresh cookie. Failures: generic 401; 429 + `Retry-After` when rate limited; 403 `EMAIL_NOT_VERIFIED` (only if enabled) |
| `POST /api/auth/refresh` | cookie + `X-XSRF-TOKEN` | rotates cookie, returns new access token. 401 clears cookie |
| `POST /api/auth/logout` | cookie + `X-XSRF-TOKEN` | revokes the session family, clears cookie |
| `GET /api/auth/me` | Bearer | current user |
| `GET /api/auth/csrf` | public | `{token,headerName,parameterName}` |
| `POST /api/auth/verify-email` | public | `{token}` single-use |
| `POST /api/auth/resend-verification` | public | `{email}` generic reply, 3/h per email |
| `POST /api/auth/forgot-password` | public | `{email}` generic reply; 503 if SMTP not configured |
| `POST /api/auth/reset-password` | public | `{token,password,confirmPassword}`; revokes all sessions |
| `GET/POST /api/admin/users`, `PATCH /api/admin/users/{id}/role`, `/status` | ADMIN | provisioning (only way to create ADMIN besides bootstrap) |
| `/api/projects`, `/api/projects/{id}/members`, `/api/tasks`, `/api/sprints` | Bearer + role + membership | see table above |

Password policy: 8–72 chars, upper, lower, digit, symbol.

## Setup (Windows PowerShell)
```powershell
# 1. MongoDB: install MongoDB Community (or: docker run -d -p 27017:27017 --name mongo mongo:7)
# 2. Backend config
cd PROJECT\SprintIQ\backend
Copy-Item .env.example .env
notepad .env            # set JWT_SECRET, ADMIN_BOOTSTRAP_EMAIL / ADMIN_BOOTSTRAP_PASSWORD (+ SMTP_* for email)
# generate a secret:
[Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }) -as [byte[]])
# 3. Run backend (Java 17+, Maven)  -> http://localhost:8081
.\run-backend.ps1
# 4. Frontend (new terminal)        -> http://localhost:5173
cd PROJECT\SprintIQ\frontend
npm install
npm run dev
# Tests
cd ..\backend ; mvn test
cd ..\frontend ; npm test
```
Sign in with the bootstrap admin, then remove `ADMIN_BOOTSTRAP_*` from `.env`.

**Email without a real provider:** run Mailpit (`mailpit.exe`, SMTP `localhost:1025`, UI `http://localhost:8025`) and set `SMTP_HOST=localhost`, `SMTP_PORT=1025`, `SMTP_STARTTLS=false`, `SMTP_AUTH=false`, `MAIL_FROM=no-reply@sprintiq.local`. Without `SMTP_HOST`, no mail is sent and the API says so.

**Adding people to a project** (no UI yet): an ADMIN/PRODUCT_OWNER calls `PUT /api/projects/{id}/members` with `{"emails":["dev@x.com"]}`; members then see the project.

**Production:** HTTPS, `COOKIE_SECURE=true`, real `FRONTEND_ALLOWED_ORIGINS`, serve API and SPA under one site (or `COOKIE_SAME_SITE=None`).
