# Setup Guide: {{WORKFLOW_NAME}}

**Time to install:** ~{{INSTALL_TIME}} minutes
**Prerequisites:** A running n8n instance (self-hosted or cloud), accounts for each service listed below

---

## Before you start — the checklist

- [ ] You have an n8n instance running (version {{N8N_VERSIONS}})
- [ ] You have admin access to create credentials in n8n
- [ ] You have accounts ready for: {{SERVICES_LIST}}
- [ ] You have ~{{INSTALL_TIME}} minutes of uninterrupted time

---

## Step 1 — Get your API keys and credentials

You'll need to create accounts and get API keys for each of these services. Open each link in a new tab and grab the key.

### {{SERVICE_1_NAME}}

- **What it's for:** {{purpose}}
- **Where to get the key:** {{SERVICE_1_DASHBOARD_URL}}
- **Permissions needed:** {{SCOPES}}
- **Cost:** {{pricing_tier}}
- **Tips:** {{any_gotchas}}

### {{SERVICE_2_NAME}}

- **What it's for:** {{purpose}}
- **Where to get the key:** {{SERVICE_2_DASHBOARD_URL}}
- **Permissions needed:** {{SCOPES}}
- **Cost:** {{pricing_tier}}
- **Tips:** {{any_gotchas}}

### {{SERVICE_3_NAME}}

- **What it's for:** {{purpose}}
- **Where to get the key:** {{SERVICE_3_DASHBOARD_URL}}
- **Permissions needed:** {{SCOPES}}
- **Cost:** {{pricing_tier}}
- **Tips:** {{any_gotchas}}

---

## Step 2 — Set your spend caps (⚠️ IMPORTANT — do this before step 3)

This protects you from runaway API costs. For every paid API, set a hard monthly spend cap in the provider's dashboard.

### {{PAID_SERVICE_1}}
1. Go to {{BILLING_URL}}
2. Find "Spend limit" or "Usage limit"
3. Set **hard limit** to: `${{SUGGESTED_CAP}}`
4. Save
5. Screenshot it and save to `evidence/spend-cap-{{service}}.png`

### {{PAID_SERVICE_2}}
1. {{Similar steps}}

**Why this matters:** A bug in the workflow could theoretically generate thousands of API calls. The spend cap is your final safety net. It costs nothing to set and prevents disaster invoices.

---

## Step 3 — Copy the environment template

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Open `.env` in a text editor
3. Fill in each value using the keys you got in Step 1

**⚠️ Never commit `.env` to git.** The file `.env.example` is the template — that's what's shared. The real `.env` with your values stays local.

---

## Step 4 — Import the workflow into n8n

1. In n8n, go to **Workflows** → **Import from File**
2. Select `import.json` from this folder
3. The workflow appears in your n8n with name **{{WORKFLOW_NAME}}**
4. **Do not activate it yet** — we need to configure credentials first

---

## Step 5 — Configure n8n credentials

The workflow references credentials by name. You need to create them in n8n so the workflow can find them.

### For each of these credentials, in n8n → Credentials → New:

| Credential name (exact) | Type | Values to paste from your .env |
|---|---|---|
| `{{cred_1_name}}` | {{type}} | {{env_var_references}} |
| `{{cred_2_name}}` | {{type}} | {{env_var_references}} |
| `{{cred_3_name}}` | {{type}} | {{env_var_references}} |

---

## Step 6 — Set up the kill switch

This workflow checks a `workflow_kill_switch` table in Supabase (or your chosen database) at the first node. Without this table, the workflow will fail immediately.

### If you already have the table (from a previous workflow)
Add a row:
```sql
INSERT INTO workflow_kill_switch (workflow_id, enabled, reason)
VALUES ('{{WORKFLOW_ID}}', true, NULL);
```

### If this is your first workflow using the framework
Create the table:
```sql
CREATE TABLE workflow_kill_switch (
  workflow_id TEXT PRIMARY KEY,
  enabled BOOLEAN DEFAULT true,
  disabled_by TEXT,
  disabled_at TIMESTAMPTZ,
  reason TEXT
);

INSERT INTO workflow_kill_switch (workflow_id, enabled)
VALUES ('{{WORKFLOW_ID}}', true);
```

---

## Step 7 — Choose your notification channel

The workflow sends alerts for errors, kill-switch trips, and rate limits. You pick where those alerts land.

In your `.env`, set:
```bash
NOTIFICATION_CHANNEL=slack  # or telegram, email, webhook
```

Then fill in the credentials for your chosen channel:

### If Slack
1. Create an Incoming Webhook at https://api.slack.com/apps
2. Copy the webhook URL into `SLACK_WEBHOOK_URL` in `.env`

### If Telegram
1. Create a bot via @BotFather on Telegram
2. Get your chat ID via @userinfobot
3. Fill in `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`

### If email
1. Get a SendGrid API key (or equivalent)
2. Fill in `SENDGRID_API_KEY` and `NOTIFY_EMAIL`

### If custom webhook
1. Fill in `NOTIFY_WEBHOOK_URL` with your endpoint

---

## Step 8 — Smoke test (do NOT skip this)

Before activating the workflow for real data, run a smoke test.

### Happy path test
1. Trigger the workflow manually with test data from `TEST.md` → "Happy path"
2. Verify:
   - [ ] The workflow completes successfully
   - [ ] The expected output appears at {{OUTPUT_LOCATION}}
   - [ ] No errors in n8n execution history
3. Check your notification channel — you should NOT receive an error alert

### Failure path test
1. Deliberately break something per `TEST.md` → "Failure modes"
2. Verify:
   - [ ] The error is caught by retry logic
   - [ ] If retries exhaust, the error workflow fires
   - [ ] You receive an alert in your notification channel within 60 seconds
3. Fix what you deliberately broke
4. Re-run the happy path test to confirm recovery

---

## Step 9 — Activate

Only after steps 8 passes:

1. Go to the workflow in n8n
2. Toggle **Active** → ON
3. Verify the trigger is listening (webhook URL accepts calls / schedule shows next run time)

---

## Step 10 — Document your deployment

Inside the `deployments/` folder of this workflow, create a file named after your organization:
```
deployments/my-company.md
```

Include:
- Date deployed
- Who installed it
- Which n8n instance (URL)
- Any custom configuration choices
- Link to your `.env` in a secure vault (1Password, Bitwarden, etc.)

**Do not** paste the actual `.env` contents into this file. Only document where to find them.

---

## You're done 🎉

The workflow is now running in production. Next steps:

- **Monitor** — check the notification channel regularly for the first week
- **Tune** — if rate limits are too tight or too loose, adjust in `.env`
- **Upgrade** — when a new version of this workflow is released, see `README.md` → "Upgrading"

---

## Need help?

- **Stuck on setup?** See `HANDOVER.md` → "Support escalation"
- **Want to report a bug?** {{BUG_REPORT_URL}}
- **Walkthrough video:** 🎥 {{LOOM_URL}}
