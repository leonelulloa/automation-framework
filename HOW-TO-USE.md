# How to Use This Framework

**Version:** 1.0
**Purpose:** This is the operating manual for the automation-framework folder. If you're new (or coming back after weeks), start here.

---

## What's in this folder

```
automation-framework/
├── PRODUCTION.md               ← the universal production readiness gate (32 items)
├── HOW-TO-USE.md               ← this file
├── templates/
│   └── workflow-template/      ← copy this folder every time you start a new workflow
│       ├── README.md           ← template
│       ├── SETUP.md            ← template
│       ├── SECURITY.md         ← template
│       ├── TEST.md             ← template
│       ├── AUDIT.md            ← copy of the PRODUCTION.md audit template
│       ├── HANDOVER.md         ← template
│       ├── SLA.md              ← template
│       ├── .env.example        ← template
│       ├── architecture.mermaid← placeholder diagram
│       ├── evidence/           ← folder for screenshots, logs, test runs
│       └── deployments/        ← per-client deployment notes
└── workflows/
    └── [your workflows live here, one folder each]
```

---

## The 4 things this framework does for you

| What | How | Result |
|---|---|---|
| **Consistent quality** | Every workflow uses the same template structure and is audited against `PRODUCTION.md` | Every workflow you ship hits the same bar |
| **Easy client delivery** | Template includes `SETUP.md`, `.env.example`, `import.json`, `HANDOVER.md` | Clients self-install in 15 minutes |
| **Fast onboarding (yours)** | A stranger (future you, collaborator, hire) can read README + run the audit and know everything | You can take a week off without the system rotting |
| **Cheap multi-client scaling** | One audited workflow → many client deployments. Fix once, update all. | Your time scales beyond 1 client per week |

---

## The 6-step process to build and ship a workflow

### Step 1: Copy the template
```bash
cp -r templates/workflow-template workflows/my-new-workflow
```
Every file inside has `{{PLACEHOLDERS}}` that need filling in. Don't edit the template folder itself — it's the master.

### Step 2: Specify the workflow (you, in plain English)
In a chat, describe what the workflow should do:
- What triggers it?
- What inputs does it take?
- What external services does it call?
- What outputs does it produce?
- Which failure modes matter?
- Who's the client (if any)?

Example: *"Build a workflow that pulls Typeform responses, scores CVs with OpenAI against criteria the client defines, auto-books high-score applicants via Calendly, and sends polite rejections to low-score applicants. Log everything to Airtable. Client is an HR lead at a 30-person SaaS company."*

### Step 3: Claude builds it
- Fills in `README.md`, `SETUP.md`, `SECURITY.md`, `.env.example` from your spec
- Writes `workflow.json` (the n8n export) with production-grade patterns
- Draws `architecture.mermaid`
- Wires up error handling, kill switch, rate limiter, notification abstraction
- Creates the `TEST.md` with happy path + failure mode test plans

### Step 4: You verify behaviorally
Open n8n, import the workflow, set env vars, trigger it with real test data. Does it do what it should? Does it recover from a deliberate failure? If yes, move on. If no, describe what's wrong and ask Claude to fix.

### Step 5: Run the audit
Ask Claude: *"audit workflows/my-new-workflow against PRODUCTION.md"*

Claude walks through every item in `PRODUCTION.md`, reports pass/fail in plain English, fills in `AUDIT.md`, and returns a verdict:
- ✅ **PRODUCTION READY** — ship it
- ⚠️ **CONDITIONALLY READY** — P1 items deferred, document why
- ❌ **NOT READY** — fix P0 failures first

### Step 6: Ship / deliver
- **For yourself:** deploy to your n8n instance, commit the folder to git
- **For a client:** export `import.json`, record the Loom walkthrough, send `SETUP.md` + the import + credentials inventory, schedule the handover call

---

## Shared patterns used across all workflows

These are conventions used by every workflow built from this template. Learning them once means every future workflow feels familiar.

### 🔑 Credentials — always via `$env` or n8n Credentials

Never hardcode. Always:
```js
const OPENAI_API_KEY = $env.OPENAI_API_KEY;
```
Every env var is documented in `.env.example` with a link to where to get it.

### 🔔 Notifications — abstracted via `NOTIFICATION_CHANNEL`

Instead of hardcoding Telegram or Slack, every workflow reads:
```js
const channel = $env.NOTIFICATION_CHANNEL; // "telegram" | "slack" | "email" | "webhook"
```
and routes to the configured channel. Clients pick their preferred channel in `.env`, no code changes.

### 🛑 Kill switch — always at the first node

Every workflow's first step checks a shared kill switch flag:
```js
const { data } = await supabase
  .from('workflow_kill_switch')
  .select('enabled, reason')
  .eq('workflow_id', 'my-workflow-id')
  .single();

if (!data.enabled) {
  throw new Error(`KILL SWITCH ACTIVE: ${data.reason}`);
}
```
You can halt any workflow from your phone by flipping a boolean in the database.

### 💰 Cost safety — 5 layers for paid APIs

If the workflow uses a paid API (OpenAI, Anthropic, Replicate, ElevenLabs, etc.), it has:
1. Provider-level spend cap (provider dashboard)
2. Workflow-level rate limiter (counter in shared storage)
3. Input batch sanity check (bail on unexpected volume)
4. Circuit breaker (stop after N errors)
5. Spend alerts wired to notification channel

See `PRODUCTION.md` section 2.5 for the full model.

### 🔁 Idempotency — safe retries

Writes use idempotency keys (usually a hash of the input or a source event ID) so retries don't create duplicates.

### 📝 Structured errors — always include context

Errors always carry: workflow ID, node name, input hash, full error message, and raw API response if applicable. Debugging should never require guessing.

---

## Architecture patterns — when to use which

### Pattern 1: Scheduled batch (WF2-WF6 style)

**Use when:** data collection, weekly scans, reports — items don't need immediate processing.

```
[Schedule: Sunday 6AM] → [Kill Switch] → [Fetch items] → [Process each] → [Save results]
```

- One execution per scheduled run
- If it fails, next week's run catches up
- Cheapest option — 4-5 executions/month per workflow
- **Example:** YouTube Scanner, Blog Supply Scanner, AI News Monitor

### Pattern 2: Direct webhook (simple real-time)

**Use when:** each trigger needs immediate processing AND losing an item is acceptable.

```
[Webhook fires] → [Process immediately] → [Save + Respond]
```

- One execution per trigger event
- If it fails, that item is lost (no retry)
- Simple and fast — response in seconds
- **Example:** Slack notification, simple logging, non-critical alerts

### Pattern 3: Webhook chain + queue (production real-time)

**Use when:** each trigger needs processing AND losing an item is UNACCEPTABLE.

This is the correct architecture for any workflow where every incoming item must be processed — job applications, orders, payments, form submissions that trigger business actions.

**Why not direct webhook?** If the processing step fails (API down, rate limit, timeout), the item is lost forever. The client never gets a response, and you never know it happened.

**The solution:** separate INTAKE from PROCESSING with a queue table in between.

```
WORKFLOW A — Intake (instant, never fails)
┌─────────────────────────────────────────────┐
│ [Webhook fires]                              │
│      ↓                                       │
│ [Save to queue table: status = 'pending']    │
│      ↓                                       │
│ [Trigger Workflow B immediately]             │
│      ↓                                       │
│ [Respond: "received"]  ← takes 200ms        │
└─────────────────────────────────────────────┘

WORKFLOW B — Processor (has safety layers, may fail safely)
┌─────────────────────────────────────────────┐
│ [Triggered by Workflow A]                    │
│      ↓                                       │
│ [Kill Switch + Circuit Breaker checks]       │
│      ↓                                       │
│ [Fetch this item from queue]                 │
│      ↓                                       │
│ [Process: AI scoring, API calls, etc.]       │
│      ↓                                       │
│ [Update queue: status = 'done' or 'failed']  │
└─────────────────────────────────────────────┘

WORKFLOW C — Sweep (safety net, catches stuck items)
┌─────────────────────────────────────────────┐
│ [Schedule: every 60 minutes]                 │
│      ↓                                       │
│ [Fetch items stuck as 'pending' > 10 min]    │
│      ↓                                       │
│ [Re-process them]                            │
│      ↓                                       │
│ [If nothing found → exit silently]           │
└─────────────────────────────────────────────┘
```

**How it protects against data loss:**

| Failure scenario | Without queue | With queue |
|---|---|---|
| API down during processing | Item lost forever | Item stays as 'pending', retried by sweep |
| Circuit breaker trips | Next items rejected | Next items saved to queue, processed when breaker closes |
| n8n restarts mid-execution | Item lost | Item stays as 'pending', picked up on next sweep |
| Processing takes too long | Webhook times out, item lost | Intake already responded "received", processing continues |

**The queue table pattern:**

```sql
CREATE TABLE item_queue (
  id SERIAL PRIMARY KEY,
  
  -- Input data
  source_id TEXT UNIQUE,         -- prevents duplicates (e.g., Typeform response ID)
  payload JSONB,                 -- the actual data to process
  
  -- Processing state
  status TEXT DEFAULT 'pending', -- pending → processing → done → failed → dead_letter
  retry_count INTEGER DEFAULT 0,
  max_retries INTEGER DEFAULT 3,
  
  -- Results
  result JSONB,
  error_message TEXT,
  
  -- Tracking
  created_at TIMESTAMPTZ DEFAULT NOW(),
  picked_up_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
);
```

**Status flow:**

```
pending → processing → done ✅
    ↑         │
    │         ↓
    └──── failed (retry_count < 3 → back to pending)
               │
               ↓ (retry_count >= 3)
          dead_letter 💀 → human investigates
```

**Execution cost comparison (at 100 items/day = 3,000/month):**

| Design | Executions/month | n8n Cloud Pro fit? |
|---|---|---|
| Polling every 5 min (BAD) | 8,640 + 3,000 = 11,640 | ❌ Over limit |
| Webhook chain (CORRECT) | 3,000 + 720 sweep = 3,720 | ✅ 37% of plan |
| Direct webhook (no queue) | 3,000 | ✅ Cheapest BUT items can be lost |

**The rule:** polling is almost never the right answer. Use webhook chain for real-time, scheduled batch for periodic.

**When to choose the sweep interval:**

| Question | Answer |
|---|---|
| How long can the user wait for a retry? | That's your sweep interval |
| Job application → 60 min is invisible | Sweep every 60 min (720 exec/month) |
| Payment processing → 5 min matters | Sweep every 15 min (2,880 exec/month) |
| Weekly report → hours don't matter | Sweep every 4 hours (180 exec/month) |

### Pattern 4: Sub-workflow (combine executions)

**Use when:** you want to call one workflow from another WITHOUT creating a separate execution (saves n8n Cloud costs).

n8n's "Execute Workflow" node runs Workflow B INSIDE Workflow A's execution — counted as 1 execution, not 2. Use this when:
- Intake + Processor are always called together
- You want to minimize execution count on n8n Cloud
- The sub-workflow doesn't need to run independently

```
[Webhook] → [Save to queue] → [Execute Workflow: Processor] → [Respond]
                                        ↓
                               Runs inside same execution
                               Counted as 1 execution total
```

### How to choose

| Your situation | Pattern | Why |
|---|---|---|
| Weekly data scan | **Scheduled batch** | No urgency, cheapest |
| Slack notification on event | **Direct webhook** | Loss acceptable, instant needed |
| Job application scoring | **Webhook chain + queue** | Every item MUST be processed |
| Form → process → respond | **Sub-workflow** | Instant + cheap |
| 5 related tasks on same trigger | **Sub-workflow** | One execution for all 5 |

---

## How to audit an existing workflow

If you have a workflow that wasn't built from this template (e.g., anything in your L7AI pipeline), here's how to retrofit it:

1. Copy the template into a new folder next to the existing workflow's n8n JSON
2. Ask Claude: *"audit [workflow name] against PRODUCTION.md, fill in AUDIT.md, and list what needs to change to pass"*
3. Claude returns:
   - Filled-in `AUDIT.md` showing current state
   - List of needed changes (ranked by tier)
   - Estimated effort for each fix
4. You decide which fixes to do now and which to defer (with documented reasons)
5. Claude implements the fixes
6. Re-run the audit → target: ✅ PRODUCTION READY

---

## Versioning workflows

Each workflow folder has a version. Bump it when you make meaningful changes:

- **v1.0 → v1.1** — bug fix, no spec change
- **v1.0 → v2.0** — breaking change, may require client re-onboarding

The version lives in `README.md` at the top. When you ship v2.0, you also:
1. Re-run the audit (new `AUDIT.md`)
2. Update the Loom walkthrough if any client-facing steps changed
3. Document the migration in `README.md` → "Upgrading from v1.x" section
4. Notify deployed clients via their preferred channel

---

## The update strategy — how fixes reach clients

One of the hardest questions in productized automation work: **when a bug is found in a workflow that's already live at one or more clients, how does the fix actually reach them?**

There are three plausible answers, each with real tradeoffs. This section documents all three, shows the honest economics, and records which one we use today and why.

### Level 1 — Manual Markdown patch (the boring, correct answer for most cases)

You write a plain-English Markdown file that tells the client exactly what to change in n8n. They follow the steps.

**Example:** `patches/cv-scoring-v1.2.0-to-v1.2.1.md` with sections:
- What this fixes (one paragraph)
- Severity and time to apply
- Numbered steps with screenshots
- Rollback procedure

**Time cost:** ~30 min to write a patch, ~10 min for each client to apply
**Build infrastructure:** zero
**Safety:** high (client reviews every change before applying)
**Scales to:** ~10 patches per month before fatigue

**When to use:** 95% of real patches. Small bug fixes. Config tweaks. Documentation updates. Anything under 5 node changes.

---

### Level 2 — Full workflow replacement via `import.json`

Instead of editing nodes in place, you ship a complete new `import.json`. The client deletes the old workflow and re-imports. Credentials need to be re-linked.

**Example:** Ship `cv-scoring-v1.3.0-import.json` + `UPGRADE.md` explaining what changed and any new env vars.

**Time cost:** ~15 min to prepare, ~5 min for each client to apply
**Build infrastructure:** zero (your template already supports it via DL1)
**Safety:** very high (atomic replacement, trivial rollback)
**Scales to:** unlimited patches — this is the baseline pattern

**When to use:** Major changes (5+ node changes), breaking updates, version bumps, anything that touches the workflow's overall shape.

---

### Level 3 — Self-Update Node (the dream, not built today)

Each deployed workflow contains a dedicated "Self-Update Node" whose job is to modify the surrounding nodes in the same workflow, based on a signed patch file. The node:

1. Receives a patch file (via webhook, manual trigger, or scheduled check)
2. Verifies the signature against a shared secret
3. Backs up the current workflow definition via n8n's REST API
4. Applies the changes to the in-memory workflow JSON
5. Runs smoke tests against the modified version
6. If tests pass → writes the new version via `PUT /api/v1/workflows/{id}`
7. If tests fail → restores from backup
8. Reports status back to the builder

This works because n8n stores workflows as JSON in its database and exposes full CRUD via its REST API. A Code node running inside a workflow can call that REST API on its own workflow's ID — effectively letting the workflow modify itself.

**Build infrastructure:** ~40 hours (signing, backup, test gating, rollback, self-preservation safeguards, hardening)

#### The 5 required safeguards for Level 3

| # | Safeguard | What it prevents |
|---|---|---|
| 1 | Signature verification (HMAC or public key) | Malicious patches from attackers |
| 2 | Automatic backup before any change | Unrecoverable bad updates |
| 3 | Smoke tests before commit | Shipping broken code to production |
| 4 | **Self-preservation rule** — the patch cannot modify the Self-Update Node itself | The update system lobotomizing itself |
| 5 | Auto-rollback on test failure | Half-applied patches leaving corrupt state |

Safeguard #4 is the subtlest and most important. In platform engineering this is called *"the update system can't update itself"* — the same rule that prevents self-modifying viruses from becoming unstoppable. Without it, one bad patch could remove your ability to fix the problem remotely.

#### Architecture sketch

```
┌─────────── Builder side ───────────┐    ┌─────────── Client's n8n ───────────┐
│                                     │    │                                     │
│  1. Bug is detected                 │    │  5. Patch arrives (webhook/manual) │
│                                     │    │                                     │
│  2. Builder writes patch.md with    │────┼─▶  6. Self-Update Node reads it    │
│     JSON change descriptor          │    │                                     │
│                                     │    │  7. Verifies signature              │
│  3. Patch signed with shared secret │    │                                     │
│                                     │    │  8. GET /api/v1/workflows/{id}      │
│  4. Patch URL delivered via email   │    │     → save as backup                │
│     or scheduled check              │    │                                     │
│                                     │    │  9. Apply changes in memory         │
│                                     │    │                                     │
│                                     │    │ 10. Run smoke test suite            │
│                                     │    │                                     │
│                                     │    │ 11a. Tests pass?                    │
│                                     │    │     → PUT /api/v1/workflows/{id}    │
│                                     │    │     → notify "applied"              │
│                                     │    │                                     │
│                                     │    │ 11b. Tests fail?                    │
│                                     │    │     → restore from backup           │
│                                     │    │     → notify "failed, rolled back"  │
└─────────────────────────────────────┘    └─────────────────────────────────────┘
```

### Why we use Level 1 + 2 today and not Level 3

Level 3 is genuinely cool. It's also economically wrong at our current scale. Here's the honest math:

**Assumptions:**
- 5 workflows in production across 1-10 clients
- ~2 patches per workflow per year (realistic for well-tested workflows)
- **10 patches/year total**

**Operating cost with Level 1 only:**
- 30 min/patch to write × 10 = 5 hours writing patches
- 10 min/apply × average 1.5 clients/patch = ~2.5 hours of client-side effort
- **~7.5 hours/year total**

**Operating cost with Level 3:**
- 40 hours one-time build
- 15 min/patch (structured format is harder) × 10 = 2.5 hours/year operating
- **Savings per year vs Level 1: ~5 hours**
- **Break-even: 40 ÷ 5 = 8 years**

**Level 3 pays back after ~8 years at our current scale.** That's further away than any real project horizon. The 40-hour build budget is better spent on:
- Building one more production-grade workflow (~40 hours)
- Writing the next Loom walkthrough (~4 hours each × 10)
- Improving the PRODUCTION.md audit tool
- Literally anything client-facing

### When Level 3 becomes worth building

These are the real conditions under which the 40-hour investment pays off:

| Condition | Why it flips the math |
|---|---|
| **20+ deployments of the same workflow** | Amortize the build cost across enough identical targets |
| **Air-gapped or locked-down client environments** | Level 1 and 2 are physically impossible |
| **Regulated industries with specific support** | Audit-compliant automated patching has real enterprise value |
| **Shipping a product, not a service** | End-users expect SaaS-style auto-updates |
| **A single workflow that needs frequent patches** (e.g., monthly) | Patch frequency × deployment count justifies the build |

**Our current state:** none of these apply. Revisit this decision when we hit 20+ deployments of a single workflow.

### The rule we actually follow

> Invest in up-front quality so patches are rare.
> When patches ARE needed, ship them at Level 1 or Level 2.
> Document Level 3 as a design until the economics flip.

This is the boring answer. It is also the correct answer for 2026.

### The interview talking point

When asked about maintenance and update delivery in a senior interview, the Level 3 "self-patching workflow" design is a killer story — **not because we built it, but because we designed it, analyzed it, and deliberately chose not to**. That's the kind of tradeoff thinking engineering leaders pay for.

The line to use:

> *"I designed a self-patching workflow architecture where a node inside each workflow could receive signed patch files and modify its own other nodes with automatic backup, smoke tests, and rollback. I documented the architecture, ran the ROI math, and rejected it — break-even was 8 years at my current scale. The real pattern I ship today is invest-in-quality-so-patches-are-rare, plus manual patches for small fixes and full-replacement for major changes. The Level 3 design is documented as a roadmap item for when deployment count justifies the build."*

The phrase "I rejected it — break-even was 8 years at my current scale" is the money line. It signals disciplined engineering tradeoff analysis, not shiny-object chasing. Almost nobody in an interview says "I deliberately chose not to build something." The ones who do get remembered.

---

## The "one workflow, many clients" model

This is the multiplier that makes the whole framework worth building.

```
workflows/
└── cv-scoring/
    ├── workflow.json       ← ONE canonical version
    ├── README.md
    ├── SETUP.md
    ├── AUDIT.md            ← ONE audit, applies to all deployments
    ├── evidence/
    └── deployments/
        ├── acme-hr.md      ← per-client notes (env values, credentials, custom fields)
        ├── beta-recruit.md
        ├── gamma-startup.md
        ├── delta-saas.md
        └── epsilon-agency.md
```

**The rule:** you never fork the workflow per client. You change `workflow.json` once. When you deploy an update, you push the new version to every client's n8n instance (or ask them to re-import).

**Why this works:** each client's unique configuration lives entirely in their `.env` file and their n8n Credentials. The workflow itself is identical. This means:
- Fix a bug → every client benefits
- Add a feature → every client gets it
- Security update → rolled out everywhere in minutes

---

## Quick reference — commands you'll use in chat

When you want me to do something specific, use these phrases:

| What you say | What I do |
|---|---|
| *"build a workflow for [description]"* | Copy the template, fill in all files, write the workflow.json |
| *"audit [workflow folder] against PRODUCTION.md"* | Walk through every item, fill in AUDIT.md, report verdict |
| *"fix the P0 failures in [workflow folder]"* | Read AUDIT.md, implement fixes, re-audit |
| *"refactor [existing workflow] to production grade"* | Adopt the template, fix issues, deliver audited folder |
| *"prep [workflow] for client delivery"* | Sanitize workflow.json → import.json, draft Loom script, prep HANDOVER.md |
| *"write the Loom script for [workflow]"* | 5-10 minute walkthrough script you can read aloud while recording |

---

## Changelog

| Version | Date | Changes |
|---|---|---|
| 1.0 | 2026-04-11 | Initial version — PRODUCTION.md + workflow-template + HOW-TO-USE |
