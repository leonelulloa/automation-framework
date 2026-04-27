# PRODUCTION.md — Automation Workflow Production Readiness Gate

**Version:** 1.0
**Last updated:** 2026-04-11
**Owner:** Leonel Ulloa
**Purpose:** This is the universal quality gate every automation workflow must pass before being delivered to a client or deployed to production. No workflow ships without an audit against this file.

---

## How to read this file

This file has **two audiences** and works for both:

| Audience | What they read | What they do |
|---|---|---|
| 👤 **The architect (you)** | The plain-English rule and "Why it matters" explanation inside each item | Decide whether an item applies, review audit results, approve shipping |
| 🤖 **The AI implementer / auditor** | The machine-readable spec inside each `<!-- AUDIT_SPEC -->` comment block | Build workflows that pass the rules, run automated audits, report pass/fail |

**You (the architect) never need to read the audit spec blocks.** They exist so the audit tool knows how to verify each item automatically. If you want to ignore them, ignore them — they're in hidden comments and won't show when this file is rendered.

---

## The 3-tier gate

Every item in this file has one of three tiers:

| Tier | Meaning | Rule |
|---|---|---|
| 🔴 **P0 — MUST PASS** | Security, runaway protection, core reliability | **If any P0 fails, the workflow does NOT ship. No exceptions, no "we'll fix it later."** |
| 🟡 **P1 — SHOULD PASS** | Observability, maintainability, delivery quality | Must pass unless there's a written reason for deferral + a date to come back to it |
| 🟢 **P2 — NICE TO HAVE** | Advanced monitoring, full automation, enterprise features | Roadmap items. Not blocking. |

---

## Applicability — not every item applies to every workflow

Every item has an applicability rule:

| Tag | Meaning |
|---|---|
| 🌐 **ALWAYS** | Applies to every workflow, no exceptions |
| 📌 **IF [condition]** | Only applies when the condition is true. If false, mark as `N/A` with a one-sentence reason. |

**The golden rule:** you never silently skip an item. Every item gets a status — PASS, FAIL, or N/A with reason.

---

## The 8 sections

1. 🔒 [Security](#1--security) — can secrets leak? can unauthorized people trigger this?
2. 🛡️ [Reliability](#2--reliability) — does it survive failures? (includes Cost & Rate Safety sub-section)
3. 🔬 [Observability](#3--observability) — when it breaks, can we debug it in 5 minutes?
4. 🔄 [Maintainability](#4--maintainability) — can we upgrade and roll back safely?
5. 📖 [Documentation](#5--documentation) — can a stranger understand this in 10 minutes?
6. 📦 [Deliverability](#6--deliverability) — can a client install it themselves?
7. ✅ [Testing](#7--testing) — did we prove it actually works?
8. 🤝 [Support](#8--support) — what happens after delivery?

---

## 1. 🔒 Security

**What this section protects against:** Secrets leaking into git, logs, or client hands. Unauthorized people triggering the workflow. API keys with too much power.

**Why it matters in one sentence:** A single leaked OpenAI key can cost $10,000 overnight; a single unprotected webhook can be spammed by bots.

---

### S1. Zero hardcoded secrets
- **Tier:** 🔴 P0
- **Scope:** 🌐 ALWAYS
- **Rule:** No API keys, tokens, passwords, or private URLs are written directly into workflow nodes or code.
- **Why it matters:** Hardcoded secrets leak into git, into workflow exports, into screenshots, and into client hands. Rotation becomes impossible when they're scattered across 20 places.
- **How to verify:** Search the workflow JSON for patterns that look like secrets (`sk-`, `Bearer `, `AIza`, long base64 strings). Zero matches.

<!-- AUDIT_SPEC
id: S1
tier: P0
scope: always
check_type: grep
target: workflow.json
pattern: (sk-[A-Za-z0-9_-]{20,}|Bearer\s+[A-Za-z0-9_-]{20,}|AIza[A-Za-z0-9_-]{35}|[A-Za-z0-9+/]{40,}=)
expected_matches: 0
fail_message: Hardcoded secret pattern detected in workflow.json
-->

---

### S2. Secrets loaded via `$env` or n8n Credentials
- **Tier:** 🔴 P0
- **Scope:** 🌐 ALWAYS
- **Rule:** Every secret the workflow uses is read from `$env.VAR_NAME` in Code nodes, or loaded via n8n's Credentials feature in HTTP Request / service nodes.
- **Why it matters:** Centralizing secret access means one place to rotate, one place to audit, zero chance of accidentally committing secrets.
- **How to verify:** Every Code node that uses a secret references `$env.*`. Every HTTP node uses a named credential.

<!-- AUDIT_SPEC
id: S2
tier: P0
scope: always
check_type: ast
target: workflow.json
rule: every_secret_via_env_or_credentials
fail_message: Code node references a secret that is not loaded from $env or credentials
-->

---

### S3. `.env.example` file exists and documents every required variable
- **Tier:** 🔴 P0
- **Scope:** 🌐 ALWAYS
- **Rule:** The workflow folder contains a `.env.example` file listing every environment variable the workflow needs, with a comment explaining where to get each one.
- **Why it matters:** This is the #1 tool for making workflows shippable to clients. They clone the template, copy `.env.example` → `.env`, paste their values, and the workflow works.
- **How to verify:** File exists. Every `$env.X` reference in the workflow has a matching entry in `.env.example` with a descriptive comment.

<!-- AUDIT_SPEC
id: S3
tier: P0
scope: always
check_type: file_exists
target: .env.example
and_then: verify_all_env_refs_documented
fail_message: .env.example missing or does not document all required variables
-->

---

### S4. Webhook authentication implemented
- **Tier:** 🔴 P0
- **Scope:** 📌 IF the workflow has a webhook trigger
- **Rule:** Any webhook endpoint verifies authenticity before executing — via shared secret header, HMAC signature verification, or OAuth.
- **Why it matters:** An unprotected webhook URL can be scraped from logs, referer headers, or n8n exports and then spammed by bots. A protected webhook is useless to attackers.
- **How to verify:** First node after webhook trigger checks a header/signature and throws if missing or invalid.

<!-- AUDIT_SPEC
id: S4
tier: P0
scope: if_webhook_trigger
check_type: ast
target: workflow.json
rule: first_node_after_webhook_validates_auth
fail_message: Webhook trigger has no authentication check in first downstream node
-->

---

### S5. API keys use least privilege scopes
- **Tier:** 🟡 P1
- **Scope:** 📌 IF the APIs used support scoped keys (Airtable, Slack, GitHub, Google Workspace, etc.)
- **Rule:** Each API key is scoped to the minimum permissions needed. A workflow that only reads Airtable uses a read-only key, not a full-access key.
- **Why it matters:** If the key leaks, the blast radius is limited to what that key can do. A read-only key leaked is an incident; a full-access admin key leaked is a disaster.
- **How to verify:** Documented in `SECURITY.md` with a table listing each key, its scope, and why that scope was chosen.

<!-- AUDIT_SPEC
id: S5
tier: P1
scope: if_scoped_apis_used
check_type: manual
prompt: Are all API keys scoped to least privilege? (y/n)
evidence_required: true
-->

---

### S6. Secret rotation plan documented
- **Tier:** 🟡 P1
- **Scope:** 🌐 ALWAYS
- **Rule:** There is a written plan for each secret: who owns rotation, how often, how to rotate without downtime.
- **Why it matters:** Secrets that never rotate become permanent liabilities. A secret that was safe when set can be exposed months later by a breach elsewhere.
- **How to verify:** `SECURITY.md` has a "Rotation schedule" section listing every secret, owner, cadence, and procedure.

<!-- AUDIT_SPEC
id: S6
tier: P1
scope: always
check_type: file_exists
target: SECURITY.md
and_then: verify_contains_section
section: Rotation schedule
-->

---

### S7. Encryption at rest verified on the n8n instance
- **Tier:** 🟡 P1
- **Scope:** 🌐 ALWAYS
- **Rule:** The n8n instance running this workflow has `N8N_ENCRYPTION_KEY` set, so credentials stored in n8n are encrypted at rest.
- **Why it matters:** Without this, anyone with filesystem access to the n8n container can read every credential in plain text. It's a one-line fix that most self-hosters forget.
- **How to verify:** Check `.env` or compose file on the n8n instance — `N8N_ENCRYPTION_KEY` must be set to a random 32+ character value.

<!-- AUDIT_SPEC
id: S7
tier: P1
scope: always
check_type: manual
prompt: Does the n8n instance have N8N_ENCRYPTION_KEY set? (y/n)
evidence_required: true
-->

---

## 2. 🛡️ Reliability

**What this section protects against:** Transient failures cascading into outages. Retries storming a broken API. Cost runaways from bugs. Silent data loss.

**Why it matters in one sentence:** The difference between a hobby workflow and a production workflow is how it behaves when things go wrong — which they always do.

---

### R1. Error workflow linked in workflow settings
- **Tier:** 🔴 P0
- **Scope:** 🌐 ALWAYS
- **Rule:** The workflow's Settings → Error Workflow is set to a dedicated global error handler that logs, notifies, and (if applicable) retries or escalates.
- **Why it matters:** Unhandled errors in n8n without an error workflow are invisible — they disappear into execution history and nobody knows. An error workflow turns failures into alerts.
- **How to verify:** `workflow.json` has `settings.errorWorkflow` set to a valid workflow ID.

<!-- AUDIT_SPEC
id: R1
tier: P0
scope: always
check_type: json_path
target: workflow.json
path: settings.errorWorkflow
expected: non_empty_string
-->

---

### R2. Every external call has an explicit timeout
- **Tier:** 🔴 P0
- **Scope:** 📌 IF the workflow makes any HTTP/API calls
- **Rule:** Every HTTP request node and every `helpers.httpRequest` call sets an explicit timeout (recommended: 30 seconds default, shorter for fast APIs, longer only when justified).
- **Why it matters:** A hanging API call can block the entire workflow indefinitely. Without timeouts, one slow provider can stall your whole pipeline.
- **How to verify:** Every HTTP node has `options.timeout` set. Every Code node call has a `timeout` parameter.

<!-- AUDIT_SPEC
id: R2
tier: P0
scope: if_http_calls
check_type: ast
target: workflow.json
rule: all_http_calls_have_timeout
max_missing: 0
fail_message: One or more external calls missing explicit timeout
-->

---

### R3. Retry configured on all idempotent external calls
- **Tier:** 🔴 P0
- **Scope:** 📌 IF the workflow makes any HTTP/API calls
- **Rule:** Every external call that is safe to retry has "Retry On Fail" enabled (3 retries minimum) with exponential backoff.
- **Why it matters:** Transient network blips happen constantly. A single retry recovers ~80% of them. Zero retries means every blip = a workflow failure.
- **How to verify:** HTTP nodes have `retryOnFail: true`. Code node HTTP calls include retry logic.

<!-- AUDIT_SPEC
id: R3
tier: P0
scope: if_http_calls
check_type: ast
target: workflow.json
rule: all_idempotent_calls_have_retry
min_retries: 3
-->

---

### R4. Kill switch implemented (developer tool — not client-facing)
- **Tier:** 🟢 P2
- **Scope:** 🌐 ALWAYS
- **Rule:** The workflow checks a shared kill-switch flag (database row) at its first node. If the flag is `false`, the workflow exits immediately. This is a **developer convenience tool** for remote emergency halts — the client uses n8n's built-in Active/Inactive toggle instead.
- **Why it matters for the developer:** When you maintain workflows for multiple clients, the kill switch lets you halt any workflow via a database query without needing access to each client's n8n UI. It supplements (not replaces) n8n's built-in toggle.
- **Why it's P2 not P0:** The rate limiter, circuit breaker, and batch sanity check handle 95% of failure cases automatically. For the remaining 5%, n8n's built-in Active toggle is simpler for the client. The kill switch adds value only for multi-client developers who need remote database-level control.
- **How to verify:** First node reads from `workflow_kill_switch` table and throws "KILL SWITCH ACTIVE" if disabled.

<!-- AUDIT_SPEC
id: R4
tier: P2
scope: always
check_type: ast
target: workflow.json
rule: first_node_checks_kill_switch
fail_message: Kill switch check missing from first node
-->

---

### R5. Idempotency keys on all write operations
- **Tier:** 🟡 P1
- **Scope:** 📌 IF the workflow writes data to external systems
- **Rule:** Every write operation (database insert, API POST, file upload) uses an idempotency key so retries don't create duplicates.
- **Why it matters:** A retried POST without an idempotency key creates duplicate records. Retries are necessary for reliability, but without idempotency they corrupt data.
- **How to verify:** Writes include a unique key derived from the input (e.g., a hash of the input, a source event ID). The target system either natively supports idempotency keys or the workflow checks "does this already exist?" before inserting.

<!-- AUDIT_SPEC
id: R5
tier: P1
scope: if_writes_data
check_type: manual
prompt: Do all write operations use idempotency keys or existence checks? (y/n)
evidence_required: true
-->

---

### R6. Dead-letter handling for failed items
- **Tier:** 🟡 P1
- **Scope:** 📌 IF the workflow processes batches of items
- **Rule:** Items that fail processing after all retries are written to a dead-letter queue (table, file, or topic) so they can be inspected, re-processed, or reported.
- **Why it matters:** Without a dead-letter pattern, failed items disappear silently. You find out weeks later that 3% of CVs were never processed.
- **How to verify:** On exhausted retries, failed items are inserted into a dedicated dead-letter store with original input + error details.

<!-- AUDIT_SPEC
id: R6
tier: P1
scope: if_batch_processing
check_type: manual
prompt: Do exhausted-retry items land in a dead-letter store? (y/n)
evidence_required: true
-->

---

## 2.5 💰 Cost & Rate Safety (the 5-layer runaway defense)

**What this sub-section protects against:** A bug in the workflow or upstream system causing runaway API calls that burn through the client's budget. This is one of the most common production disasters and most workflows have zero defense against it.

**Why it matters in one sentence:** Without these 5 layers, a single off-by-one bug can generate a $1,000 OpenAI invoice overnight.

---

### C1. Provider-level spend cap configured
- **Tier:** 🔴 P0
- **Scope:** 📌 IF the workflow uses any paid API (OpenAI, Anthropic, Replicate, ElevenLabs, Twilio, etc.)
- **Rule:** Every paid API provider has a hard monthly spend limit set in the provider's own dashboard, documented in `SECURITY.md` with a screenshot or confirmation.
- **Why it matters:** This is the absolute last line of defense. Even if every other layer fails, the provider stops billing at the cap. It costs zero effort and prevents bankruptcy-level invoices.
- **How to verify:** Login to each provider dashboard → confirm a hard limit is set → screenshot it → store in `/evidence/spend-caps/`.

<!-- AUDIT_SPEC
id: C1
tier: P0
scope: if_paid_api
check_type: manual
prompt: Is a hard spend cap configured on every paid API provider? (y/n)
evidence_required: true
evidence_type: screenshot_or_link
-->

---

### C2. Workflow-level rate limiter on expensive calls
- **Tier:** 🔴 P0
- **Scope:** 📌 IF the workflow uses any paid API
- **Rule:** The workflow tracks how many expensive calls it has made in a rolling time window (e.g., 60 minutes) and refuses to proceed if a documented limit is exceeded.
- **Why it matters:** Provider caps reset monthly. A workflow-level limiter catches runaways in minutes, not weeks. Two nets are better than one.
- **How to verify:** Rate-limit counter is stored in a shared location (database or in-memory cache). Before expensive calls, workflow queries the counter and aborts if over limit.

<!-- AUDIT_SPEC
id: C2
tier: P0
scope: if_paid_api
check_type: ast
target: workflow.json
rule: rate_limit_check_before_expensive_calls
fail_message: No rate limiter detected before paid API calls
-->

---

### C3. Input batch size sanity check
- **Tier:** 🔴 P0
- **Scope:** 📌 IF the workflow processes batches of items
- **Rule:** Before processing, the workflow checks how many items are in the batch. If the count exceeds a documented maximum, the workflow alerts and exits instead of processing.
- **Why it matters:** Catches upstream bugs (pagination glitches, test floods, infinite loops) before they burn money. A CV scoring workflow that expects 15 CVs but receives 1500 should stop and ask questions.
- **How to verify:** Code block early in the workflow checks `items.length > MAX_BATCH_SIZE` and throws with an alert.

<!-- AUDIT_SPEC
id: C3
tier: P0
scope: if_batch_processing
check_type: ast
target: workflow.json
rule: batch_size_check_before_processing
fail_message: No batch size sanity check found
-->

---

### C4. Circuit breaker on repeated failures
- **Tier:** 🟡 P1
- **Scope:** 📌 IF the workflow makes expensive external calls
- **Rule:** If the workflow detects 5+ errors in the last 5 minutes, it opens a circuit breaker and refuses to run for a cooldown period (typically 10 minutes).
- **Why it matters:** Without a circuit breaker, an API outage causes infinite retries burning money on requests that all fail. The breaker gives the upstream system time to recover.
- **How to verify:** Circuit breaker state is stored in shared storage. Test: break the API deliberately, watch the breaker trip after the 5th failure, confirm cooldown behavior.

<!-- AUDIT_SPEC
id: C4
tier: P1
scope: if_expensive_calls
check_type: manual
prompt: Is a circuit breaker implemented and tested? (y/n)
evidence_required: true
-->

---

### C5. Spend alerts wired to notification channel
- **Tier:** 🟡 P1
- **Scope:** 📌 IF the workflow uses any paid API
- **Rule:** If the rate limiter or circuit breaker trips, a notification fires to the configured notification channel (Slack, Telegram, email, webhook).
- **Why it matters:** Defenses that trip silently are useless. Without alerts, you only find out when someone checks the logs hours later.
- **How to verify:** Trigger a rate limit or circuit breaker in test → confirm alert is received in the configured channel within 60 seconds.

<!-- AUDIT_SPEC
id: C5
tier: P1
scope: if_paid_api
check_type: manual
prompt: Do rate limit / circuit breaker trips send alerts? (y/n)
evidence_required: true
-->

---

### C6. Dry-run mode available
- **Tier:** 🟢 P2
- **Scope:** 📌 IF the workflow uses any paid API
- **Rule:** The workflow supports a `DRY_RUN=true` mode where it executes end-to-end without making actual paid API calls, useful for testing.
- **Why it matters:** Tests become free. You can verify workflow logic without paying for real API calls. Makes debugging 10x cheaper.
- **How to verify:** Set `$env.DRY_RUN=true`, trigger the workflow, confirm no real API calls are made (check provider usage dashboard = zero).

<!-- AUDIT_SPEC
id: C6
tier: P2
scope: if_paid_api
check_type: manual
prompt: Is DRY_RUN mode implemented? (y/n)
-->

---

## 3. 🔬 Observability

**What this section protects against:** Silent failures. Debugging sessions that take hours because nobody knows what happened.

**Why it matters in one sentence:** If you can't figure out why a workflow failed within 5 minutes, you don't actually own it.

---

### O1. Structured logs on every execution
- **Tier:** 🟡 P1
- **Scope:** 🌐 ALWAYS
- **Rule:** Every workflow execution emits structured log entries with at minimum: workflow ID, execution ID, timestamp, step name, and either success or error details.
- **Why it matters:** Unstructured logs are unsearchable. Structured logs are queryable, filterable, and machine-readable — they turn debugging from "grep the text" into "find all failures for brief 155 in the last hour."
- **How to verify:** Error paths include objects like `{workflow, execution_id, node, input_hash, error_message, error_code}`.

<!-- AUDIT_SPEC
id: O1
tier: P1
scope: always
check_type: manual
prompt: Are logs structured with workflow_id, execution_id, node, error? (y/n)
evidence_required: true
-->

---

### O2. Error messages capture full context
- **Tier:** 🟡 P1
- **Scope:** 🌐 ALWAYS
- **Rule:** Every thrown error includes the input that caused it, the node where it happened, and the raw response from any API that was called.
- **Why it matters:** "Error: request failed" tells you nothing. "Error in OpenAI node (brief 155, CV 7): 429 rate limit — retry after 60s" tells you everything.
- **How to verify:** Deliberately break the workflow and read the error message. If you can fix the bug from the error alone, it passes.

<!-- AUDIT_SPEC
id: O2
tier: P1
scope: always
check_type: manual
prompt: Do errors include input + node + raw API response? (y/n)
evidence_required: true
-->

---

### O3. Execution history retention configured
- **Tier:** 🟢 P2
- **Scope:** 🌐 ALWAYS
- **Rule:** The n8n instance is configured to retain execution history for at least 14 days, and the retention setting is documented.
- **Why it matters:** If history disappears after 24 hours, you can't investigate problems that are reported late.
- **How to verify:** `.env` or config shows `EXECUTIONS_DATA_MAX_AGE` or equivalent set to ≥ 336 (hours).

<!-- AUDIT_SPEC
id: O3
tier: P2
scope: always
check_type: manual
prompt: Is execution history retained for 14+ days? (y/n)
-->

---

## 4. 🔄 Maintainability

**What this section protects against:** Breaking changes during upgrades. Losing the ability to roll back. Drift between "what's in git" and "what's actually running."

**Why it matters in one sentence:** A workflow you can't upgrade or roll back is a workflow you can't own.

---

### M1. Workflow JSON is version controlled
- **Tier:** 🟡 P1
- **Scope:** 🌐 ALWAYS
- **Rule:** The workflow JSON is exported and committed to git (or equivalent version control) as the source of truth.
- **Why it matters:** n8n's UI state drifts. Git is the only source of truth. Without it, you can't diff versions, you can't roll back, you can't review changes.
- **How to verify:** `workflow.json` exists in the workflow folder and has a git history of at least the initial commit.

<!-- AUDIT_SPEC
id: M1
tier: P1
scope: always
check_type: file_in_git
target: workflow.json
-->

---

### M2. n8n version compatibility documented
- **Tier:** 🟡 P1
- **Scope:** 🌐 ALWAYS
- **Rule:** `README.md` documents the n8n version(s) this workflow has been tested against.
- **Why it matters:** When n8n upgrades, node parameter schemas sometimes change. Knowing the tested version lets you decide whether to test before upgrading.
- **How to verify:** `README.md` contains a "Tested n8n versions" line with one or more version numbers.

<!-- AUDIT_SPEC
id: M2
tier: P1
scope: always
check_type: grep
target: README.md
pattern: Tested n8n versions?:
expected_matches: 1
-->

---

### M3. Internal service URLs stored as env vars
- **Tier:** 🟡 P1
- **Scope:** 📌 IF the workflow calls internal services (other containers, local APIs)
- **Rule:** Hostnames for internal services (`http://remotion-renderer:3100`, `http://browserless:3000`, etc.) are stored as environment variables, not hardcoded in workflow nodes.
- **Why it matters:** If Coolify renames the container, if you move services across servers, if the Docker network changes — you update one env var, not 27 workflows.
- **How to verify:** Grep workflow JSON for Docker service hostnames. Zero matches — every internal URL is read from `$env.X_URL`.

<!-- AUDIT_SPEC
id: M3
tier: P1
scope: if_internal_services
check_type: grep
target: workflow.json
pattern: http://[a-z-]+:\d+
expected_matches: 0
fail_message: Hardcoded internal service hostname found
-->

---

### M4. Rollback procedure documented
- **Tier:** 🟡 P1
- **Scope:** 🌐 ALWAYS
- **Rule:** `README.md` has a "Rollback" section with step-by-step instructions for reverting to the previous working version.
- **Why it matters:** When a deploy breaks, the first question is "how do I undo this?" A written rollback procedure answers that in 30 seconds.
- **How to verify:** `README.md` contains a "Rollback" section with ≥ 3 numbered steps.

<!-- AUDIT_SPEC
id: M4
tier: P1
scope: always
check_type: grep
target: README.md
pattern: ##\s+Rollback
expected_matches: 1
-->

---

## 5. 📖 Documentation

**What this section protects against:** "Only the person who built it can maintain it." Knowledge loss when you take a week off.

**Why it matters in one sentence:** If a stranger can't understand the workflow in 10 minutes, it's not shippable.

---

### D1. README.md exists with required sections
- **Tier:** 🟡 P1
- **Scope:** 🌐 ALWAYS
- **Rule:** The workflow folder contains a `README.md` with sections: Purpose, Trigger, Inputs, Outputs, Owner, SLA, How to run, How to debug, Rollback.
- **Why it matters:** These 9 sections answer 95% of the questions anyone will ever ask about the workflow.
- **How to verify:** File exists. Every required section heading is present.

<!-- AUDIT_SPEC
id: D1
tier: P1
scope: always
check_type: file_sections
target: README.md
required_sections: [Purpose, Trigger, Inputs, Outputs, Owner, SLA, How to run, How to debug, Rollback]
-->

---

### D2. Architecture diagram exists
- **Tier:** 🟡 P1
- **Scope:** 🌐 ALWAYS
- **Rule:** The workflow folder contains an architecture diagram as Mermaid, SVG, or PNG showing inputs, processing steps, external services, and outputs.
- **Why it matters:** A diagram communicates the shape of the system in 5 seconds. Words take minutes. Always start with the diagram.
- **How to verify:** File exists at `architecture.mermaid`, `architecture.svg`, or `architecture.png` (one of them).

<!-- AUDIT_SPEC
id: D2
tier: P1
scope: always
check_type: file_exists_any
targets: [architecture.mermaid, architecture.svg, architecture.png]
-->

---

### D3. In-workflow sticky notes (6 color-coded panels)
- **Tier:** 🟡 P1
- **Scope:** 🌐 ALWAYS
- **Rule:** The workflow canvas contains 6 sticky notes, color-coded by purpose, so anyone opening the workflow in n8n can immediately understand it without reading external files. Notes: 🟢 Welcome/Overview, 🟡 API Keys & Setup, 🔵 How It Works (step-by-step), 🔴 Error Handling & Common Fixes, 🟣 Configuration via .env, 🟠 Cost & Rate Limits.
- **Why it matters:** External docs require switching tabs. Sticky notes put the most critical information right on the canvas where the user already is. This delivers a premium experience — the workflow looks professional and self-documented from the moment someone opens it.
- **How to verify:** Open the workflow in n8n's editor. Six colored sticky notes are visible. Each covers its designated topic with enough detail to be useful without reading external docs.

**Sticky note content rules:**

| Content type | Format | Example | Why |
|---|---|---|---|
| External URLs (API dashboards, docs) | Clickable Markdown link `[text](https://...)` | `[Google Cloud Console](https://console.cloud.google.com)` | Helps user navigate directly to where they need to go |
| Local file references (README.md, SETUP.md) | Code backticks `` `filename` `` | `` `SETUP.md` → install guide `` | Prevents n8n from creating broken links to non-existent URLs |
| Environment variable names | Code backticks `` `$env.NAME` `` | `` `YOUTUBE_API_KEY` `` | Visual distinction from regular text |
| Error messages | Bold text `**message**` | `**KILL SWITCH ACTIVE**` | Scannable at a glance |

**Sticky note structure rules:**
- Use `#` headers (not `##`) — renders bigger and more readable in n8n
- Use `---` horizontal rules between sections — creates visual breathing room
- Use bold key-value pairs instead of tables — tables render too small in sticky notes
- Use bullet lists for steps — easier to scan than paragraphs
- Each note must include `Developed by: {{YOUR_NAME}}` in the Welcome panel — professional attribution
- Each note must include `Contact: {{YOUR_WEBSITE}}` — so clients know who to call

<!-- AUDIT_SPEC
id: D3
tier: P1
scope: always
check_type: manual
prompt: Does the workflow have 6 color-coded sticky notes with correct link formatting (external=clickable, local files=backtick code)? (y/n)
evidence_required: true
-->

---

### D4. SETUP.md — step-by-step install guide
- **Tier:** 🔴 P0
- **Scope:** 🌐 ALWAYS
- **Rule:** The workflow folder contains a `SETUP.md` with numbered steps a non-technical person can follow to install the workflow from scratch — including where to get each API key.
- **Why it matters:** This is how you ship to clients without being on a Zoom call for 2 hours. A good `SETUP.md` turns workflows into products.
- **How to verify:** File exists. Has ≥ 5 numbered steps. Each credential mentioned has a link to where to create it.

<!-- AUDIT_SPEC
id: D3
tier: P0
scope: always
check_type: file_exists
target: SETUP.md
and_then: verify_has_numbered_steps
min_steps: 5
-->

---

## 6. 📦 Deliverability

**What this section protects against:** "I built it but I can't ship it." Client setup failures. Re-doing the same work for every new client.

**Why it matters in one sentence:** A workflow that only you can install isn't a product — it's a favor.

---

### DL1. `import.json` ready for direct n8n import
- **Tier:** 🟡 P1
- **Scope:** 📌 IF the workflow will be shared with clients
- **Rule:** The folder contains `import.json` — a clean export of the workflow with no client-specific values, no hardcoded IDs, and only `$env` references for anything configurable.
- **Why it matters:** Clients drop this file into their n8n UI → it imports → they edit `.env` → done. Zero friction.
- **How to verify:** File exists. Opening it in a diff against `workflow.json` shows only the sanitization changes (no secrets, no customer IDs).

<!-- AUDIT_SPEC
id: DL1
tier: P1
scope: if_shared_with_clients
check_type: file_exists
target: import.json
-->

---

### DL2. Notification channel is abstracted via env var
- **Tier:** 🟡 P1
- **Scope:** 🌐 ALWAYS
- **Rule:** The workflow reads `$env.NOTIFICATION_CHANNEL` and routes notifications to the configured channel (telegram, slack, email, webhook). Switching channels requires zero code changes.
- **Why it matters:** Different clients want different channels. Building this once at the notification layer means every future workflow ships with choice. Don't hardcode Telegram.
- **How to verify:** Code reads `$env.NOTIFICATION_CHANNEL`, has a switch/case for at least 3 channels, documentation lists supported options.

<!-- AUDIT_SPEC
id: DL2
tier: P1
scope: always
check_type: grep
target: workflow.json
pattern: \$env\.NOTIFICATION_CHANNEL
expected_matches_min: 1
-->

---

### DL3. Notifications are errors-only (no success spam)
- **Tier:** 🔴 P0
- **Scope:** 🌐 ALWAYS
- **Rule:** The workflow sends notifications ONLY when something fails — errors, rate limit trips, kill switch activations, circuit breaker trips. Successful runs are silent. Success data lives in execution history, database tables, and structured logs — never in push notifications.
- **Why it matters:** If a client gets 5 "success" messages every week, they start ignoring ALL messages — including the one real error. This is called alert fatigue and it kills production monitoring. Silence means everything is fine. A notification means act now.
- **How to verify:** Run the workflow with valid data. Confirm: zero notifications received. Then deliberately break something (bad API key). Confirm: error notification received within 60 seconds.

<!-- AUDIT_SPEC
id: DL3
tier: P0
scope: always
check_type: manual
prompt: Does a successful run produce ZERO notifications? (y/n)
evidence_required: true
-->

---

### DL4. Loom video walkthrough recorded
- **Tier:** 🟡 P1
- **Scope:** 📌 IF the workflow will be shared with clients
- **Rule:** A ≤10-minute Loom video walks through: what the workflow does, how to install it, how to configure credentials, how to verify it works, where to find support.
- **Why it matters:** A good video eliminates ~2 hours of support calls per client. It's the single highest-leverage delivery artifact.
- **How to verify:** Loom URL is in `README.md` under a "Walkthrough video" section. Video is under 10 minutes.

<!-- AUDIT_SPEC
id: DL3
tier: P1
scope: if_shared_with_clients
check_type: manual
prompt: Is there a Loom walkthrough video (<= 10 min) linked in README? (y/n)
evidence_required: true
-->

---

### DL5. Cost estimate with worst-case assumptions
- **Tier:** 🟡 P1
- **Scope:** 📌 IF the workflow will be shared with clients
- **Rule:** A `COST.md` file exists with: per-item API costs using real published pricing, n8n execution costs assuming the client's plan is at capacity, all external service costs at the required plan tier, a comparison to the current manual process with monthly savings and ROI payback period.
- **Why it matters:** Clients need to know what automation costs BEFORE buying. Never say "basically free" — show precise math with worst-case assumptions. Surprises on invoices destroy trust.
- **How to verify:** `COST.md` exists. Every API has a per-item cost calculated from published pricing. Total monthly cost is shown at the client's stated volume. Savings vs manual process is quantified.

<!-- AUDIT_SPEC
id: DL4
tier: P1
scope: if_shared_with_clients
check_type: file_exists
target: COST.md
-->

---

## 7. ✅ Testing

**What this section protects against:** "It worked on my machine." Shipping workflows that were never actually verified end-to-end.

**Why it matters in one sentence:** Claiming a workflow works without running it is not engineering, it's hope.

---

### T1. Happy path tested end-to-end with real data
- **Tier:** 🔴 P0
- **Scope:** 🌐 ALWAYS
- **Rule:** The workflow has been run end-to-end with real (or realistic) input data at least once, and the expected output verified.
- **Why it matters:** Most bugs only appear when the workflow actually runs. A workflow never tested is never shipped.
- **How to verify:** Test run log exists in `TEST.md` or `/evidence/` with timestamp, input, and verified output.

<!-- AUDIT_SPEC
id: T1
tier: P0
scope: always
check_type: manual
prompt: Has the happy path been tested end-to-end with real data? (y/n)
evidence_required: true
evidence_type: test_run_log
-->

---

### T2. At least 2 failure modes tested
- **Tier:** 🔴 P0
- **Scope:** 🌐 ALWAYS
- **Rule:** At least two deliberate failure scenarios have been tested: e.g., bad API key, API timeout, malformed input, rate limit. The workflow's response to each is documented.
- **Why it matters:** Real production workflows spend significant time in failure modes. Testing only the happy path means testing only 50% of what matters.
- **How to verify:** `TEST.md` has a "Failure modes" section with at least 2 tests, each with expected behavior and actual result.

<!-- AUDIT_SPEC
id: T2
tier: P0
scope: always
check_type: manual
prompt: Have at least 2 failure modes been tested? (y/n)
evidence_required: true
-->

---

### T3. Kill switch verified
- **Tier:** 🔴 P0
- **Scope:** 🌐 ALWAYS
- **Rule:** The kill switch (R4) has been tested: flip the flag, trigger the workflow, confirm it exits at the first node.
- **Why it matters:** An untested kill switch is not a kill switch. It's a hope.
- **How to verify:** `TEST.md` documents a kill switch test with timestamp and observed behavior.

<!-- AUDIT_SPEC
id: T3
tier: P0
scope: always
check_type: manual
prompt: Has the kill switch been tested and verified? (y/n)
evidence_required: true
-->

---

### T4. Idempotency verified
- **Tier:** 🟡 P1
- **Scope:** 📌 IF the workflow writes data to external systems
- **Rule:** The workflow has been run twice with the same input and verified that no duplicates were created.
- **Why it matters:** Idempotency bugs are invisible until they corrupt data at scale. Testing once catches 99% of them.
- **How to verify:** `TEST.md` has an idempotency test with before/after record counts showing no duplicates.

<!-- AUDIT_SPEC
id: T4
tier: P1
scope: if_writes_data
check_type: manual
prompt: Has idempotency been verified by running the workflow twice with same input? (y/n)
evidence_required: true
-->

---

## 8. 🤝 Support

**What this section protects against:** Ambiguity after delivery. "Is this your problem or mine?" arguments. Orphaned workflows with no owner.

**Why it matters in one sentence:** Delivery is the start of the relationship, not the end.

---

### Sup1. SLA documented
- **Tier:** 🟡 P1
- **Scope:** 📌 IF the workflow is delivered to a client
- **Rule:** A signed SLA sheet exists with: response time, fix time, escalation path, supported hours, excluded scenarios.
- **Why it matters:** Without a written SLA, every urgent client request feels like an emergency. With one, expectations are mutual.
- **How to verify:** `SLA.md` or `SLA.pdf` exists in the delivery folder with required fields.

<!-- AUDIT_SPEC
id: Sup1
tier: P1
scope: if_client_delivery
check_type: file_exists
target: SLA.md
-->

---

### Sup2. Credential handover procedure agreed
- **Tier:** 🟡 P1
- **Scope:** 📌 IF the workflow is delivered to a client
- **Rule:** There is a documented procedure for how the client shares credentials during install (and revokes them afterward if needed) — e.g., temporary admin access, shared 1Password vault, time-limited key.
- **Why it matters:** Clients are rightly nervous about sharing API keys. A written procedure removes friction and protects both sides.
- **How to verify:** `HANDOVER.md` contains a credentials section with agreed procedure.

<!-- AUDIT_SPEC
id: Sup2
tier: P1
scope: if_client_delivery
check_type: manual
prompt: Is credential handover procedure documented and agreed? (y/n)
-->

---

### Sup3. Update cadence agreed
- **Tier:** 🟡 P1
- **Scope:** 📌 IF the workflow is delivered to a client
- **Rule:** Client and builder have agreed in writing on how often the workflow will be updated, how changes are communicated, and who is responsible for testing updates.
- **Why it matters:** Without this, "updates" become a source of conflict. Every change either feels rushed or ignored.
- **How to verify:** `HANDOVER.md` has an "Update cadence" section.

<!-- AUDIT_SPEC
id: Sup3
tier: P1
scope: if_client_delivery
check_type: manual
prompt: Is update cadence agreed with client? (y/n)
-->

---

# The Audit Template

**When you audit a new workflow, copy everything below into a new file called `AUDIT.md` inside that workflow's folder. Fill in Status and Evidence for every row. The file becomes your proof of production readiness.**

---

```markdown
# Workflow Audit: [WORKFLOW NAME] v[VERSION]

**Auditor:** [Your name]
**Date:** [YYYY-MM-DD]
**Workflow ID:** [n8n workflow ID]
**PRODUCTION.md version:** 1.0

## Verdict
- [ ] ✅ PRODUCTION READY
- [ ] ⚠️ CONDITIONALLY READY (P1 items deferred — see notes)
- [ ] ❌ NOT READY

## Summary
- P0 items: __/__ pass
- P1 items: __/__ pass
- P2 items: __/__ pass

## Full audit

### 1. Security
| ID | Item | Tier | Applies? | Status | Evidence |
|----|------|------|----------|--------|----------|
| S1 | Zero hardcoded secrets | P0 | ALWAYS | | |
| S2 | Secrets via $env or credentials | P0 | ALWAYS | | |
| S3 | .env.example exists | P0 | ALWAYS | | |
| S4 | Webhook authentication | P0 | IF webhook | | |
| S5 | Least privilege API keys | P1 | IF scoped APIs | | |
| S6 | Secret rotation plan | P1 | ALWAYS | | |
| S7 | Encryption at rest | P1 | ALWAYS | | |

### 2. Reliability
| ID | Item | Tier | Applies? | Status | Evidence |
|----|------|------|----------|--------|----------|
| R1 | Error workflow linked | P0 | ALWAYS | | |
| R2 | Timeouts on external calls | P0 | IF HTTP | | |
| R3 | Retry configured | P0 | IF HTTP | | |
| R4 | Kill switch implemented | P0 | ALWAYS | | |
| R5 | Idempotency keys on writes | P1 | IF writes | | |
| R6 | Dead-letter handling | P1 | IF batch | | |

### 2.5 Cost & Rate Safety
| ID | Item | Tier | Applies? | Status | Evidence |
|----|------|------|----------|--------|----------|
| C1 | Provider spend cap set | P0 | IF paid API | | |
| C2 | Workflow rate limiter | P0 | IF paid API | | |
| C3 | Batch size sanity check | P0 | IF batch | | |
| C4 | Circuit breaker | P1 | IF expensive | | |
| C5 | Spend alerts configured | P1 | IF paid API | | |
| C6 | Dry-run mode | P2 | IF paid API | | |

### 3. Observability
| ID | Item | Tier | Applies? | Status | Evidence |
|----|------|------|----------|--------|----------|
| O1 | Structured logs | P1 | ALWAYS | | |
| O2 | Error context captured | P1 | ALWAYS | | |
| O3 | Execution history retention | P2 | ALWAYS | | |

### 4. Maintainability
| ID | Item | Tier | Applies? | Status | Evidence |
|----|------|------|----------|--------|----------|
| M1 | Workflow JSON in git | P1 | ALWAYS | | |
| M2 | n8n version documented | P1 | ALWAYS | | |
| M3 | Internal URLs as env vars | P1 | IF internal | | |
| M4 | Rollback procedure | P1 | ALWAYS | | |

### 5. Documentation
| ID | Item | Tier | Applies? | Status | Evidence |
|----|------|------|----------|--------|----------|
| D1 | README.md with required sections | P1 | ALWAYS | | |
| D2 | Architecture diagram | P1 | ALWAYS | | |
| D3 | In-workflow sticky notes (6 panels) | P1 | ALWAYS | | |
| D4 | SETUP.md install guide | P0 | ALWAYS | | |

### 6. Deliverability
| ID | Item | Tier | Applies? | Status | Evidence |
|----|------|------|----------|--------|----------|
| DL1 | import.json ready | P1 | IF shared | | |
| DL2 | Notification channel abstracted | P1 | ALWAYS | | |
| DL3 | Notifications are errors-only | P0 | ALWAYS | | |
| DL4 | Loom walkthrough video | P1 | IF shared | | |
| DL5 | Cost estimate (COST.md) | P1 | IF shared | | |

### 7. Testing
| ID | Item | Tier | Applies? | Status | Evidence |
|----|------|------|----------|--------|----------|
| T1 | Happy path tested | P0 | ALWAYS | | |
| T2 | Failure modes tested (min 2) | P0 | ALWAYS | | |
| T3 | Kill switch verified | P0 | ALWAYS | | |
| T4 | Idempotency verified | P1 | IF writes | | |

### 8. Support
| ID | Item | Tier | Applies? | Status | Evidence |
|----|------|------|----------|--------|----------|
| Sup1 | SLA documented | P1 | IF client | | |
| Sup2 | Credential handover procedure | P1 | IF client | | |
| Sup3 | Update cadence agreed | P1 | IF client | | |

## Deferred items (if any)
[List any P1 items marked as deferred with reason and target date]

## Notes
[Any context needed to interpret the audit — known issues, limitations, roadmap]

## Sign-off
- Audited by: [name]
- Approved for production: [ ] yes / [ ] no
- Date: [YYYY-MM-DD]
```

---

## Status values

| Value | Meaning |
|---|---|
| `✅` | Item passes |
| `❌` | Item fails — blocks shipping if P0 |
| `⚪ N/A` | Item does not apply — MUST include one-sentence reason |
| `⏸️ DEFERRED` | Item is P1 or P2 and deliberately postponed — MUST include reason and target date |

---

## How to run an audit (today's manual process)

1. Copy the "Audit Template" above into `AUDIT.md` inside the workflow folder.
2. Go through every row top to bottom.
3. For each 🌐 ALWAYS item: mark Status and fill in Evidence.
4. For each 📌 IF item: first decide if the condition applies. If yes, audit it. If no, mark `⚪ N/A` with reason.
5. At the bottom, count P0/P1/P2 pass rates.
6. Fill in the Verdict:
   - **All P0 pass** → ✅ PRODUCTION READY (even if some P1 deferred)
   - **Any P0 fail** → ❌ NOT READY — fix before shipping
7. Commit `AUDIT.md` to git alongside the workflow.

**Later:** an `audit.js` tool will automate steps 2–5 by parsing the `<!-- AUDIT_SPEC -->` comments in this file. You will never need to read that tool — it runs and reports in plain English.

---

## Changelog

| Version | Date | Changes |
|---|---|---|
| 1.0 | 2026-04-11 | Initial version — 8 sections, 32 items, manual audit template |
