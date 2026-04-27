# How to Package a Workflow for Sale

**Purpose:** Step-by-step guide for turning any production workflow into a complete, client-ready delivery package. Built from real experience packaging WF-ShortVideo — every step here is something we learned by doing it wrong first.

**Last updated:** April 13, 2026

---

## The Golden Rule

**The client should never need to call you to make it work.** If they have to ask "where do I get this?" or "what does this connect to?" — the package is incomplete. Every dependency, every credential, every table, every service must be documented or included.

---

## Package Structure

Every workflow package follows this structure:

```
package-name/
├── PACKAGE-CONTENTS.md           ← What's in the box + quick start
├── SETUP-GUIDE.md                ← Step-by-step from zero to running
├── ROI-ANALYSIS.md               ← Time + cost savings (realistic)
├── SUPPORT.md                    ← Scope, license, contact, add-ons
├── env-template.env              ← Every env var with "where to get it"
├── migrations.sql                ← All database tables needed
├── sample-input.json             ← Working test data
├── workflow.json                 ← The n8n workflow
├── service-name/                 ← Each external service the workflow depends on
│   ├── Dockerfile                ← If it needs a container
│   ├── package.json              ← If it's a Node.js service
│   └── source files              ← Stripped to only what this workflow uses
└── proxy-or-worker/              ← Any middleware (optional)
    ├── README.md                 ← When you need this + deploy steps
    └── source code
```

---

## Phase 1 — Audit Dependencies

Before packaging anything, list EVERYTHING the workflow touches. Miss one and the client gets a broken product.

### Checklist: What does your workflow connect to?

For each Code node, grep for:

```
$env.          → environment variables (API keys, URLs, secrets)
httpRequest    → external API calls (what services?)
helpers.request → binary downloads (what URLs?)
```

Build a dependency table:

| Dependency | Type | Client needs | Included in package? |
|---|---|---|---|
| Supabase | Database | Account + tables | migrations.sql |
| ElevenLabs | Paid API | Account + API key | env-template.env |
| Pexels | Free API | API key | env-template.env |
| Remotion server | Custom service | Docker container | remotion-server/ |
| Cloudflare R2 | Storage | Account + bucket | env-template.env |
| ElevenLabs proxy | Middleware | Cloudflare Worker | elevenlabs-proxy/ |

**If something is in the "Client needs" column but NOT in "Included in package" — the package is incomplete.**

---

## Phase 2 — Strip Personal Data

The workflow running on YOUR server has YOUR data baked in. The package must have NONE of it.

### What to find and replace:

| Look for | Replace with | Where |
|---|---|---|
| Your R2 public URL | `process.env.R2_PUBLIC_URL` or placeholder | Server code |
| Your social handle | Generic `@handle` or env var | Server code + workflow |
| Your brand name | `process.env.BRAND_NAME` or placeholder | Server code |
| Your voice clone IDs | Document as "replace with your IDs" | workflow.json |
| Your error handler workflow ID | Document as "replace or remove" | workflow.json settings |
| Any API keys/tokens | NEVER include — use env vars | Everywhere |
| Your Supabase project URL | Placeholder in env template | env-template.env |

### How to verify:

```bash
# Search for YOUR specific values
grep -rn "your-name\|your-domain\|your-r2-url\|your-api-key" package/

# Should return ZERO matches in server files and env templates
# workflow.json will have some (voice IDs, handles) — document those in PACKAGE-CONTENTS.md
```

> **LEARNED THE HARD WAY:** We exported server files directly from our Docker container. They had our R2 URL hardcoded (`pub-6d2cb2e...`), our handle (`@leonelulloa_ai`), and our brand name (`L7AI`). A client importing these files would render videos with OUR branding. Always search the exported files before packaging.

---

## Phase 3 — Make Services Standalone

Your workflow probably calls services that run on your server. The client doesn't have your server. Each service needs to be independently deployable.

### For each external service:

1. **Export only the files this workflow needs** — if your server has 20 endpoints but the workflow uses 3, strip the other 17. Don't ship your entire codebase.

2. **Create a Dockerfile** — the client should be able to run `docker build -t service . && docker run -d service`. No manual Node.js setup.

3. **Create a package.json** — list every dependency. Don't assume the client has anything installed.

4. **Replace hardcoded values with env vars** — URLs, keys, brand names, public URLs. Everything configurable.

5. **Test the Dockerfile builds and starts** from scratch:
   ```bash
   # This must work on a fresh machine
   docker build -t test-service ./service-folder/
   docker run -d -p 3100:3100 -e RENDERER_API_KEY=test -e R2_ENDPOINT=... test-service
   curl http://localhost:3100/health  # Should return {"status":"ok"}
   ```

> **LEARNED THE HARD WAY:** We shipped the full `index.ts` from our production server. It imported 10+ modules we didn't include (video-compose, kling, runway, etc.). The client's `npm start` would crash immediately with "Cannot find module" errors. Always strip to only what the workflow uses.

---

## Phase 4 — Write the Database Migrations

Every table the workflow reads from or writes to must be in `migrations.sql`.

### How to find all tables:

```bash
# Search for Supabase table references in workflow code
grep -o "rest/v1/[a-z_]*" workflow.json | sort -u
```

This gives you every table name. For each one:

1. **Export the CREATE TABLE statement** from Supabase (SQL Editor → right-click table → Generate DDL)
2. **Include all indexes** the workflow queries depend on
3. **Include seed data** — like the kill switch registration:
   ```sql
   INSERT INTO workflow_kill_switch (workflow_id, enabled) VALUES ('wf-name', true);
   ```

### Required columns matter:

> **LEARNED THE HARD WAY:** Our `content_media` table had NOT NULL constraints on `platform`, `file_format`, `scan_week`, and `scan_year`. The workflow code didn't set these fields. The insert silently failed (caught by try/catch) and the client would never see their video results in the database. Always verify the workflow's INSERT statements include ALL non-nullable columns.

**How to verify:**

```sql
-- List all NOT NULL columns for a table
SELECT column_name, is_nullable, column_default
FROM information_schema.columns
WHERE table_name = 'content_media' AND is_nullable = 'NO';
```

Then check that the workflow's body in the POST/PATCH request includes every non-nullable column.

---

## Phase 5 — Write the Environment Template

`env-template.env` is the single most important file in the package. If one variable is missing or mislabeled, the workflow breaks.

### Rules:

1. **Every `$env.` reference in the workflow must be in the template** — grep and compare:
   ```bash
   grep -o '\$env\.[A-Z_]*' workflow.json | sort -u > workflow-vars.txt
   grep -o '^[A-Z_]*=' env-template.env | sed 's/=//' | sort > template-vars.txt
   diff workflow-vars.txt template-vars.txt
   ```

2. **Every variable gets a comment explaining where to get it** — not just "your API key" but "Get from: https://elevenlabs.io → Profile → API Key"

3. **Include defaults where applicable** — `HTTP_TIMEOUT_MS=30000` is better than `HTTP_TIMEOUT_MS=` with a comment saying "default is 30000"

4. **Separate n8n env vars from service env vars** — the client sets n8n vars on the n8n container and service vars on the service container. If they mix them up, nothing works.

5. **Flag URL vars that need paths** — if the code uses the URL directly (no path appended), say so:
   ```env
   REMOTION_UPLOAD_URL=http://remotion-renderer:3100/upload
   # IMPORTANT: Must include /upload path — the workflow uses this URL directly
   ```

> **LEARNED THE HARD WAY:** Docker-compose had `ELEVENLABS_API_KEY` but the workflow code used `$env.ELEVENLABS_KEY`. Both are valid names. The workflow silently used empty strings. The env template must use the EXACT names the workflow code expects — not what "makes sense" or what the API provider calls it.

---

## Phase 6 — Write the ROI Analysis

This is what justifies the price. Be honest — exaggerated numbers destroy trust.

### Rules for realistic numbers:

1. **Time the manual process yourself** — actually do the task manually and time it. Don't guess.

2. **Use the time for someone EXPERIENCED** — a skilled video editor with templates and shortcuts, not a beginner fumbling through Premiere Pro for the first time.

3. **Break it into visible steps** — "find B-roll: 5-8 min, generate voice: 3-5 min, sync subtitles: 5-8 min" is more believable than "total: 2 hours"

4. **Show the math, not just the result:**
   ```
   25 min manual × 10 videos/week = 250 min/week
   1.5 min automated × 10 videos/week = 15 min/week
   Savings: 235 min/week = ~4 hours/week = ~16 hours/month
   At $30/hr = $480/month saved
   ```

5. **Include running costs** — API fees, server costs. Show net ROI, not gross.

6. **Show multiple scenarios** — solo creator vs. bilingual vs. agency. Lets the client see where they fit.

7. **List what it does NOT replace** — script writing, creative direction, review. Under-promise, over-deliver.

> **Bad:** "Saves 1-2 hours per video" (for a 30-second video? No one spends 2 hours on that)
> **Good:** "Saves 20-25 minutes per video — the repetitive production work, not the creative work"

---

## Phase 7 — Create the Sample Input

The client should be able to test the workflow within 5 minutes of setup. The sample input must:

1. **Work immediately** — no broken URLs, no references to data that doesn't exist
2. **Be self-contained** — everything the workflow needs is in the sample
3. **Cover the main use case** — not a minimal "hello world" but a realistic 3-5 scene script
4. **Include both languages** if the workflow is bilingual
5. **Use generic search queries** that will always return results — "technology office workspace" not "quantum entanglement consciousness metaphor"

---

## Phase 8 — Write the Support Document

Set expectations. What the client gets, what they don't, how to reach you.

### Include:
- What's included (the list of files)
- What's NOT included (server management, content strategy, custom development)
- How to report bugs (what to include: error message, execution ID)
- Available add-ons (additional languages, integrations, custom branding)
- License terms (single client use, no redistribution)

---

## Phase 9 — Final Audit

Before delivering, run this checklist:

```
AUDIT 1:  Can you build the Docker image from scratch?
          cd service/ && docker build -t test . && docker run -p 3100:3100 test
          → Must start without errors

AUDIT 2:  Are there ZERO hardcoded secrets/URLs in server files?
          grep -rn "your-specific-values" service/ env-template.env migrations.sql
          → Must return nothing

AUDIT 3:  Does every $env var in workflow.json exist in env-template.env?
          → Diff the two lists, zero missing

AUDIT 4:  Does migrations.sql create ALL tables the workflow references?
          → Check every /rest/v1/TABLE_NAME in the workflow code

AUDIT 5:  Does the sample input work with the workflow?
          → Insert sample, trigger webhook, get result

AUDIT 6:  Are all NOT NULL columns handled in the workflow's INSERT statements?
          → Compare table schema with workflow body payloads

AUDIT 7:  Does the SETUP-GUIDE mention every service that needs to be running?
          → n8n, task-runners, renderer, database, proxy (if needed)

AUDIT 8:  Is the ROI analysis honest?
          → Would YOU pay this price for these savings?

AUDIT 9:  Does PACKAGE-CONTENTS list what the client must customize?
          → Voice IDs, handles, brand names, error handler IDs

AUDIT 10: Can someone who has never seen your system follow the SETUP-GUIDE
          and get a working video in under 1 hour?
          → If not, what step is missing?
```

---

## Common Mistakes (from real experience)

| Mistake | What happens | Fix |
|---|---|---|
| Ship full server codebase | Client gets import errors for modules they don't have | Strip to only used endpoints |
| Hardcoded R2/S3 URLs | Client's videos upload to YOUR bucket | Use `process.env.R2_PUBLIC_URL` |
| Hardcoded brand/handle | Client's videos show YOUR brand | Use env vars |
| Missing database columns | Insert silently fails, results disappear | Test INSERT with all NOT NULL fields |
| Env var name mismatch | 401 errors on specific APIs | Use exact names from workflow code |
| URL missing path | 404 from correct service | Document full path in env template |
| No sample input | Client can't test if it works | Include realistic test data |
| Exaggerated ROI | Client feels deceived when reality doesn't match | Time the manual process yourself |
| No Dockerfile | Client spends hours installing dependencies | Docker build must work from scratch |
| Missing proxy/middleware | Workflow works on your server but not client's | Include or document clearly |

---

## Pricing Guidance

This is not a rule — adjust to your market. But here's a framework:

| Package tier | What's included | Price range |
|---|---|---|
| **Workflow only** | JSON + env template + migrations + sample | $200-500 |
| **Full package** | Above + Dockerfile + proxy + setup guide + ROI | $500-1,500 |
| **Full package + setup** | Above + you set it up on their server | $1,500-3,000 |
| **Full package + setup + support** | Above + 30 days of bug fixes | $2,000-5,000 |

The setup labor is where the real value is. The JSON is the product. The setup guide is the service. The support is the insurance.

---

## Template for Future Packages

When packaging a new workflow, copy this folder structure and replace:

```bash
cp -r delivery-package/ new-workflow-package/
# Then:
# 1. Replace workflow.json
# 2. Update migrations.sql for the tables THIS workflow needs
# 3. Update env-template.env for THIS workflow's variables
# 4. Replace/add service folders for THIS workflow's dependencies
# 5. Write the ROI-ANALYSIS for THIS workflow's use case
# 6. Create a sample-input.json that tests THIS workflow
# 7. Run the 10-point audit
```

---

**Built by Leonel Ulloa** — leonelulloa.com
