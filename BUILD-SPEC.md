# BUILD-SPEC.md — How to Build a Production Workflow Correctly

**Purpose:** This file is the universal build guide for automation workflows. It ensures any workflow — built by a human or AI, on n8n or any platform — passes production quality gates on the FIRST attempt.

**Last updated:** April 13, 2026 — Major rewrite after production debugging session. Every "LEARNED THE HARD WAY" section is a real bug that cost hours to diagnose.

---

## Why this document exists — and why it keeps growing

This is not a static rulebook I wrote once and forgot about. It's a **living document** that grows every time I ship a workflow, debug a production issue, or discover a better way to do something.

Every "LEARNED THE HARD WAY" section below started as a real problem that cost real time — sometimes hours of debugging at 1am. Instead of just fixing the bug and moving on, I capture the root cause, the symptoms, and the fix so that:

1. **I never hit the same problem twice.** Each failure makes every future workflow more reliable.
2. **Anyone following this guide — human or AI — gets the benefit of those lessons** without paying the cost. A new team member or automation tool can build to this standard on day one.
3. **Clients get workflows that work quietly in the background.** No silent failures, no surprise API bills, no "it broke and nobody noticed for a week." The goal isn't engineering perfection — it's **workflows that save people time and don't create new problems.**

The 13 checks at the end aren't bureaucracy. They're the minimum bar I hold myself to because I've seen what happens when you skip them: a workflow that works in testing, breaks in production, and the person depending on it loses trust in automation.

I manage 27 production workflows today — video rendering, voice generation, social media publishing, Google Drive syncing — all running unattended. This guide is how I keep them reliable while continuously shipping new ones. Every week I'm faster and better at this because every mistake becomes a new rule in this document.

**Bottom line:** I treat automation like a craft. I'm always improving, always documenting, and always making sure the next workflow I build is better than the last one.

---

## Who this guide is for

| Audience | How to use this |
|---|---|
| **AI agent building workflows** | Follow every phase. Run all checks. Report results. |
| **Human developer (you or a client)** | Read the principles and "WHY" sections. Skip the JSON-level checks if building in a GUI. |
| **Someone using Make / Zapier / other platform** | Read "Platform Portability" at the bottom. The PRINCIPLES apply everywhere. The IMPLEMENTATION details are n8n-specific. |

---

## Phase 1 — READ before writing

1. Read the original workflow (if refactoring)
2. Read `shared/production-utilities.js` — shared functions to embed
3. Read the workflow's `REFACTOR.md` (if it exists)
4. Read this file (BUILD-SPEC.md) — you're reading it now

---

## Phase 2 — BUILD with all features

### 2.1 Secrets and Environment Variables

**Rule:** Zero hardcoded API keys, tokens, or URLs in any node. Every secret reads from environment variables (`$env.VARIABLE_NAME` in n8n).

> **LEARNED THE HARD WAY — Env Var Naming Mismatch (2026-04-13):**
> The docker-compose environment used `ELEVENLABS_API_KEY` but the workflow code used `$env.ELEVENLABS_KEY`. The workflow ran, connected to Supabase fine, but TTS silently failed because the ElevenLabs key was empty. No error said "key is empty" — just `401 Unauthorized`.
>
> **Fix:** Before deploying, verify that EVERY `$env.VARIABLE_NAME` in the workflow code has a MATCHING entry in the server environment. Print a table mapping code refs to env vars and check each one.
>
> **Known aliases in our infrastructure:**
> | Workflow Code (`$env`) | Docker Compose | Same value? |
> |---|---|---|
> | `ELEVENLABS_KEY` | `ELEVENLABS_API_KEY` | Yes (alias added) |
> | `ELEVENLABS_PROXY` | `ELEVENLABS_PROXY_URL` | Yes (alias added) |
> | `ELEVENLABS_PROXY_SECRET` | `ELEVENLABS_PROXY_KEY` | Yes (alias added) |
> | `REMOTION_API_KEY` | `REMOTION_API_KEY` | Direct match |
> | `SUPABASE_URL` | `SUPABASE_URL` | Direct match |
> | `SUPABASE_SERVICE_KEY` | `SUPABASE_SERVICE_KEY` | Direct match |

### 2.2 Workflow ID — HARDCODE IT

**Rule:** Every workflow's identity string MUST be a hardcoded string literal, NOT from `$env`.

```javascript
// CORRECT
const WORKFLOW_ID = 'wf03-blog-supply-scanner';

// WRONG — all workflows share the same container and env vars
const WORKFLOW_ID = $env.WORKFLOW_ID;
```

**Why:** Multiple workflows run in the same n8n container. A shared `$env.WORKFLOW_ID` means all workflows identify as the same one — kill switch checks hit the wrong row, errors log under the wrong name, circuit breakers trip for the wrong workflow.

### 2.3 Kill Switch Check

First node after the trigger. Queries `workflow_kill_switch` table in Supabase. If disabled, throws immediately — no processing, no API calls, no cost.

### 2.4 HTTP Calls — `httpWithRetry` Wrapper

Every HTTP call goes through `httpWithRetry.call(this, {...})`. Never raw `this.helpers.httpRequest`. The wrapper handles:
- Exponential backoff with jitter
- 429 rate limit detection (reads `Retry-After` header)
- Auto-enriched error messages with service name + status code

### 2.5 Circuit Breaker + Rate Limits + Dead Letter Queue

- `checkCircuitBreaker.call(this)` before main processing
- `recordCircuitError.call(this, err)` in every catch block
- `checkRateLimit.call(this, apiName, limit, window)` before paid API calls
- `logDeadLetter.call(this, itemRef, error, details)` for per-item failures

> **LEARNED THE HARD WAY — Circuit Breaker Accumulation (2026-04-13):**
> During debugging, each failed test run logged errors to `workflow_errors`. After 5 failed tests, the circuit breaker tripped and blocked ALL subsequent runs — including the one with the fix. We had to manually `DELETE FROM circuit_breakers WHERE workflow_id = 'wf-shortvideo'` and `DELETE FROM workflow_errors WHERE workflow_id = 'wf-shortvideo'` between test attempts.
>
> **Lesson for testing:** Always clear circuit breaker state between test runs when debugging. The circuit breaker is great in production but blocks iteration during development.

### 2.6 Notifications — ERRORS ONLY

The last node calls `notify()` ONLY inside `if (hasErrors)`. Success runs are SILENT. Never send "workflow completed successfully" messages.

### 2.7 Dry Run Mode

If the workflow calls paid APIs, check `$env.DRY_RUN === 'true'` and return mock data instead.

### 2.8 Sticky Notes (6 required)

Every workflow ships with 6 color-coded sticky notes:
- Green (4): Welcome — name, version, what it does
- Yellow (1): API Keys — what's needed, where to get it
- Blue (5): How It Works — numbered steps
- Red (3): Errors — common errors + fixes
- Purple (6): Configuration — all `$env` vars with defaults
- Orange (2): Cost & Limits — API costs, safety layers

---

## Phase 3 — DEPLOY CORRECTLY

This section is critical. Most of our bugs were not in the workflow logic — they were in HOW the workflow was deployed to n8n.

### 3.1 NEVER edit workflow code via bash `node -e`

> **LEARNED THE HARD WAY — $env Stripping (2026-04-13, root cause of 6+ hours of debugging):**
> When editing workflow JSON via bash commands like `node -e "...code with $env..."`, bash interprets `$env` as a shell variable (which is empty) and silently replaces `$env.SUPABASE_URL` with empty string. The resulting workflow JSON looks correct in structure but has blank strings where env var references should be.
>
> **Symptoms:** Workflow passes all static checks but fails at runtime with 401/403 errors or empty responses. `grep '$env'` on the exported workflow shows ZERO matches.
>
> **This caused:** WF-ShortVideo had 0 of 48 `$env` references, WF10-v2-selective had 0 of its `$env` references. Both looked correct in the n8n UI but silently used empty strings for all API keys.
>
> **The ONLY safe methods:**
> 1. **Write workflow JSON to a file** using your editor/IDE (Write tool, VS Code, etc.)
> 2. **Import via n8n REST API** `PUT /api/v1/workflows/{id}` — this properly syncs workflow_history
> 3. **Import via n8n GUI** — paste JSON in the UI
>
> **NEVER do this:**
> ```bash
> # DANGEROUS — bash eats $env references
> node -e "const wf = require('./workflow.json'); wf.nodes[0].parameters.jsCode = '...code with $env...'; ..."
>
> # DANGEROUS — heredoc with $env
> cat << EOF > workflow.json
> {"jsCode": "const url = $env.SUPABASE_URL; ..."}
> EOF
> ```

### 3.2 Use n8n REST API for deployment, NOT CLI import

> **LEARNED THE HARD WAY — workflow_history Desync (2026-04-12):**
> `n8n import:workflow` only updates `workflow_entity.nodes` — NOT `workflow_history`. n8n executes code from the version in `workflow_history` pointed to by `activeVersionId`. After CLI import, the workflow UI shows the new code but EXECUTES THE OLD CODE.
>
> **Fix:** Always use the REST API:
> ```bash
> # Create new workflow
> POST https://n8n.yoursite.com/api/v1/workflows
> Header: X-N8N-API-KEY: <your-key>
> Body: { "name": "...", "nodes": [...], "connections": {...}, "settings": {...} }
>
> # Update existing workflow
> PUT https://n8n.yoursite.com/api/v1/workflows/{id}
> Header: X-N8N-API-KEY: <your-key>
> Body: { "name": "...", "nodes": [...], "connections": {...}, "settings": {...} }
>
> # Activate
> POST https://n8n.yoursite.com/api/v1/workflows/{id}/activate
> ```
> The REST API properly syncs workflow_history. The CLI does not.

### 3.3 Verify `$env` references AFTER deployment

After deploying, ALWAYS export the workflow from the server and count `$env` references:

```bash
# Export from server
n8n export:workflow --id=<ID> --output=/tmp/check.json

# Count $env refs (use proper escaping!)
grep -o '\$env\.[A-Z_]*' /tmp/check.json | sort | uniq -c | sort -rn

# Compare with local source
grep -o '\$env\.[A-Z_]*' workflow.json | sort | uniq -c | sort -rn
```

If the server count is lower than local, the deployment corrupted `$env` references. Re-deploy using the REST API.

### 3.4 Verify external service endpoints exist

> **LEARNED THE HARD WAY — Missing Remotion Endpoints (2026-04-13):**
> The workflow called `/render/ffmpeg-video` and `/transcode` on the Remotion server. These endpoints existed as code files (`ffmpeg-video.ts`) but were never registered as Express routes in `index.ts`. The workflow got 404 errors.
>
> **Fix:** After deploying code to any service container, test EVERY endpoint the workflow will call:
> ```bash
> # Test each endpoint returns non-404
> curl -X POST http://service:port/endpoint -H "Content-Type: application/json" -d "{}"
> # Expected: 400 (missing params) = endpoint EXISTS
> # Bad: 404 = endpoint NOT REGISTERED
> ```

### 3.5 Video encoding compatibility

> **LEARNED THE HARD WAY — yuv444p Encoding (2026-04-13):**
> ffmpeg defaulted to `yuv444p` pixel format (H.264 High 4:4:4 profile). This produces files that look fine in ffprobe but won't play in Windows Media Player, Google Drive, phones, or most browsers. Error: "unsupported encoding settings" (0x80004005).
>
> **Fix:** Always add `-pix_fmt yuv420p` to ffmpeg H.264 commands:
> ```bash
> ffmpeg -i input.mp4 -c:v libx264 -pix_fmt yuv420p -crf 18 -preset fast output.mp4
> ```

### 3.6 Google OAuth refresh tokens expire

> **LEARNED THE HARD WAY — invalid_grant (2026-04-13):**
> Google Cloud projects in "Testing" mode issue refresh tokens that expire after 7 days. The WF11 Drive Sync worked for a week then started returning `invalid_grant`.
>
> **Fix options:**
> 1. **Publish the app** in Google Cloud Console → OAuth consent screen → makes tokens permanent
> 2. **Re-authorize** via OAuth Playground → gets new 7-day token (temporary fix)
> 3. **Use a service account** instead of OAuth (best for server-to-server, no user consent needed)

### 3.7 R2/S3 upload functions return keys, not URLs

> **LEARNED THE HARD WAY — undefined publicUrl (2026-04-13):**
> Our `uploadToR2FromBuffer()` returns the R2 key as a plain string. Code that destructured `const { publicUrl } = await uploadToR2FromBuffer(...)` got `undefined`. The workflow silently stored no B-roll URLs.
>
> **Fix:** Always construct the public URL manually:
> ```javascript
> const key = await uploadToR2FromBuffer(buffer, r2Key, "video/mp4");
> const publicUrl = `https://pub-6d2cb2e1eb2747bbbdfe232e94a7fac5.r2.dev/${key}`;
> ```

### 3.8 Env var URLs must include the full path

> **LEARNED THE HARD WAY — 404 from correct service (2026-04-13):**
> `REMOTION_UPLOAD_URL` was set to `http://remotion-renderer:3100` but the workflow code used it directly as `url: REMOTION_UPLOAD_URL` — expecting the full path including `/upload`. The code had a fallback `$env.REMOTION_UPLOAD_URL || 'http://remotion-renderer:3100/upload'` but since the env var WAS set (just missing the path), the fallback never fired. Every upload POSTed to the root path and got 404.
>
> **This was invisible because:** The 404 error said "Request failed with status code 404" — no URL, no service name. We tested FLUX (worked), tested the proxy (worked), tested the upload endpoint directly (worked). Everything worked individually. The bug was in the *value* of the env var, not the code or the service.
>
> **Fix:** When setting URL env vars, always include the FULL path the code expects:
> ```bash
> # WRONG — missing /upload path
> REMOTION_UPLOAD_URL: "http://remotion-renderer:3100"
>
> # CORRECT — full path included
> REMOTION_UPLOAD_URL: "http://remotion-renderer:3100/upload"
> ```
>
> **CHECK 14 now verifies this** — for every `$env` URL variable, confirm the value includes the full path that the code appends nothing to.

---

## Phase 4 — VERIFY before returning

After writing the workflow JSON, run these checks. Report failures — do NOT return a workflow that fails any check.

```
CHECK 1:  No hardcoded secrets (grep for 'eyJhbG', API key patterns)
CHECK 2:  errorWorkflow in settings = "NiVFpuBlDYXjJyNk"
CHECK 3:  6 sticky notes present
CHECK 4:  Kill Switch Check node exists (first after trigger)
CHECK 5:  httpWithRetry in every Code node that makes HTTP calls
CHECK 6:  checkCircuitBreaker exists
CHECK 7:  notify() is conditional (errors only)
CHECK 8:  No clickable links to local files in sticky notes
CHECK 9:  Workflow ID is HARDCODED string, not from $env
CHECK 10: External service auth patterns match (see table below)
CHECK 11: Every $env.VAR_NAME has matching server environment variable
CHECK 12: All Remotion calls include X-API-Key header
CHECK 13: Video ffmpeg commands include -pix_fmt yuv420p
CHECK 14: Every $env URL value includes the full path the code expects (no missing /upload, /v1, etc.)
```

### Service Auth Pattern Reference

| Service | Auth Method | Header/Param |
|---|---|---|
| Supabase REST | Headers | `apikey` + `Authorization: Bearer` |
| Remotion (internal) | Header | `X-API-Key: $env.REMOTION_API_KEY` |
| ElevenLabs (via proxy) | Headers | `xi-api-key` + `X-Proxy-Key` |
| Pexels | Header | `Authorization: <key>` (no Bearer) |
| Pixabay | Query param | `?key=<key>` |
| Replicate | Header | `Authorization: Bearer <key>` |
| Google Drive | OAuth | Refresh token → access token → `Authorization: Bearer` |
| Telegram | URL path | `/bot{token}/sendMessage` |
| Browserless | Query param | `?token=<key>` |

### Report format

```
=== BUILD VERIFICATION ===
Workflow: [name]
Nodes: [N] functional + 6 sticky = [total]

CHECK 1  (secrets):           PASS/FAIL
CHECK 2  (error workflow):    PASS/FAIL
CHECK 3  (sticky notes):     PASS/FAIL
CHECK 4  (kill switch):      PASS/FAIL
CHECK 5  (httpWithRetry):    PASS/FAIL
CHECK 6  (circuit breaker):  PASS/FAIL
CHECK 7  (errors-only notify): PASS/FAIL
CHECK 8  (no local links):   PASS/FAIL
CHECK 9  (hardcoded WF ID):  PASS/FAIL
CHECK 10 (service auth):     PASS/FAIL [list each service]
CHECK 11 (env var match):    PASS/FAIL [list mismatches]
CHECK 12 (Remotion X-API-Key): PASS/FAIL/N/A
CHECK 13 (yuv420p):          PASS/FAIL/N/A
CHECK 14 (env URL paths):   PASS/FAIL [list each URL var + value]

VERDICT: PASSES / FAILS (list failures)
```

---

## Platform Portability — Make, Zapier, and Beyond

This guide is built on n8n but the PRINCIPLES apply to any automation platform. Here's what translates and what doesn't:

### Universal principles (work everywhere)

| Principle | n8n | Make | Zapier |
|---|---|---|---|
| **Kill switch** | Code node + Supabase query | HTTP module + Supabase query | Webhook step + filter |
| **Secrets in env vars** | `$env.API_KEY` | Connection credentials or Data Store | Connected accounts |
| **Retry with backoff** | Custom `httpWithRetry` function | Built-in retry on HTTP module (1-5 retries) | Built-in retry (auto) |
| **Circuit breaker** | Custom via Supabase table | Custom via Data Store or external DB | Custom via Zapier Storage or external DB |
| **Rate limiting** | Custom via Supabase table | Built-in rate limiting on some modules | Built-in rate limiting (automatic) |
| **Dead letter queue** | Custom via Supabase table | Error handler route + Data Store | Error handler path + Zapier Storage |
| **Error-only notifications** | Conditional in Code node | Filter + Slack/Telegram module | Filter step + notification action |
| **Structured logging** | console.log(JSON) | No direct equivalent (use Logger module or external) | No direct equivalent (use Webhooks to log service) |
| **Dry run mode** | `$env.DRY_RUN` check | Scenario toggle or Data Store flag | Input field toggle |

### What's n8n-specific (needs adaptation)

| n8n Feature | What other platforms do instead |
|---|---|
| Code nodes with JS | Make: use "Run a function" or HTTP modules. Zapier: use Code by Zapier (JS/Python). |
| `$env` variables | Make: use Data Stores or scenario inputs. Zapier: use environment/config steps. |
| `this.helpers.httpRequest` | Make: HTTP module. Zapier: Webhooks by Zapier. |
| Webhook triggers | Make: Webhooks module. Zapier: Webhooks by Zapier (catch). |
| Sticky notes (documentation) | Make: notes on scenarios. Zapier: step descriptions. |
| Error workflow (`NiVFpuBlDYXjJyNk`) | Make: error handler route. Zapier: error handling path. |
| Docker container deployment | Make: cloud-hosted (no deployment). Zapier: cloud-hosted (no deployment). |

### What to tell a client who asks "does this work with Make/Zapier?"

> "The production quality framework — kill switches, circuit breakers, rate limiting, error handling, notifications — works on any platform. The implementation details change (n8n uses Code nodes, Make uses HTTP modules, Zapier uses built-in steps), but the architecture is the same.
>
> What changes between platforms:
> - **Make** gives you more control (custom HTTP, JS functions, error routes) — closest to n8n
> - **Zapier** handles more automatically (retries, rate limits) but gives less control over error handling
> - **n8n** (self-hosted) gives full control + no per-execution costs, but you manage the infrastructure
>
> The deployment gotchas in this guide (bash $env stripping, workflow_history desync, yuv420p encoding) are n8n/server-specific. Cloud platforms like Make and Zapier don't have these issues because you don't manage the deployment pipeline."

---

## Quick Reference — All Bugs and Fixes

| Bug | Symptom | Root Cause | Fix | Platform |
|---|---|---|---|---|
| `$env` stripping | 401 errors, empty API keys | Bash `node -e` interprets `$env` as shell var | Never edit via bash; use file + REST API | n8n (self-hosted) |
| workflow_history desync | UI shows new code, runs old code | CLI import doesn't sync history table | Use REST API PUT, not CLI import | n8n (self-hosted) |
| Env var naming mismatch | 401 on specific API, others work | Docker env uses different name than code | Verify $env names match server env | n8n (self-hosted) |
| Missing API auth header | 401 from internal service | Endpoint added auth requirement after workflow was written | Always include auth headers for internal services | Any |
| Missing server endpoints | 404 from internal service | Code file exists but route not registered | Test every endpoint returns non-404 after deploy | Any (self-hosted) |
| yuv444p video encoding | "Unsupported encoding" on playback | ffmpeg defaults to yuv444p | Add `-pix_fmt yuv420p` | Any |
| Google OAuth token expiry | `invalid_grant` after 7 days | Testing mode tokens expire | Publish app or re-authorize | Any (Google API) |
| R2 upload returns key not URL | `undefined` publicUrl downstream | Destructuring string as object | Construct URL: `baseUrl + "/" + key` | Any (S3/R2) |
| Circuit breaker blocks debugging | Fixed workflow still fails | Previous errors tripped breaker | Clear `circuit_breakers` table between test runs | Any |
| Env var URL missing path | 404 from correct service | URL set to base without `/upload` path | Include full path in env var value; code uses it directly | Any |

---

## How to include this in agent prompts

```
Read and follow BUILD-SPEC.md at c:\Dev Leonel\automation-framework\BUILD-SPEC.md
Run all 14 verification checks before returning the workflow.
Deploy using the REST API method described in Phase 3.
```
