# SprintIQ enterprise upgrade – honest status

Legend: ✅ implemented **and tested here** · 🟡 implemented, **not run here** (needs your `mvn test` / Docker) · ⬜ not started

| Area (spec §) | Status | Notes |
|---|---|---|
| §3 AI service (FastAPI): delay risk, task estimate, risks, workload, priorities, summary, assistant | ✅ | 23 pytest tests pass. Methods are explainable rule/statistics based (velocity extrapolation, median cycle time, thresholds) – **not trained ML**, and the assistant is a keyword intent matcher, **not an LLM**. Every response states its method. |
| §3 "evaluation instead of claimed accuracy" | ✅ | `/v1/evaluate/velocity-forecast` backtests on your real sprint history and reports MAE, or refuses with < 4 sprints. No accuracy number is claimed anywhere. |
| §3 Spring ↔ AI secure channel | 🟡 | `AiClient` + `AiController`: project-membership check, shared secret `X-Internal-Token` (service refuses to start without it), compose publishes no AI port. |
| AI UI (AI Insights under Analytics) | ✅ | 4 component tests pass; build + lint clean. |
| §6 `ai_predictions` collection | 🟡 | Stored on delay-risk and risk calls. |
| §11 Health checks | 🟡 | `/actuator/health` (public, no details); everything else under actuator denied. |
| §12 Dockerfiles, Compose, GitHub Actions, env template | 🟡 | YAML validated; images **not built** (no Docker here). HTTPS = terminate TLS at a proxy/LB and set `COOKIE_SECURE=true`. Monitoring beyond health/logs not set up. |
| §5 TOTP MFA, recovery codes, sessions UI, audit log, login notifications | ⬜ | Refresh-token sessions/revocation already exist from the previous phase (no UI). |
| §5 Redis rate limiting | ⬜ | Current limiter is in-memory per instance. |
| §4 WebSocket/STOMP, comments, mentions, activity feed, presence, notifications | ⬜ | |
| §6 S3 attachments / profile images; workspaces; invitations; user settings | ⬜ | |
| §7 Velocity history, burndown forecast, capacity, health score UI | ⬜ (partly via AI panel) | Existing analytics/reports unchanged. |
| §8 Team management UI with invitations & real users | ⬜ | Member API exists (`PUT /api/projects/{id}/members`), no UI yet. |
| §9 Reminders / scheduled automation / workflow rules | ⬜ | |
| §10 Full redesign / design system | ⬜ | Existing UI untouched apart from the AI panel. |
| §11 DTO-only API contracts, pagination, OpenAPI docs | ⬜ | Project/Task/Sprint still bind entities (with server-controlled fields protected). |

## Run
```powershell
# AI service (Python 3.12)
cd SprintIQ\ai-service
python -m venv .venv ; .\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
python -m pytest -q
$env:AI_SERVICE_TOKEN = "<random 32+ chars>"
uvicorn app.main:app --port 8000
# Backend: add to backend\.env ->  AI_SERVICE_URL=http://localhost:8000  and the SAME AI_SERVICE_TOKEN
# Whole stack
cd SprintIQ ; Copy-Item .env.example .env ; notepad .env ; docker compose --env-file .env up --build
```

## Verified in this session
* `python -m pytest` (ai-service): 23 passed · `npm test`: 12 passed · `npm run lint`: 0 errors (20 pre-existing warnings) · `npm run build`: OK
* Java: parse-level check only (Maven Central unreachable here). `mvn clean test` has **not** been run.
