# Handover: YouTube Topic Scanner

**Client:** {{CLIENT_NAME}}
**Handover date:** {{DATE}}
**Workflow version:** 2.0.0
**Delivered by:** Leonel Ulloa / L715 Studio

---

## What you're receiving

- ✅ `import.json` — ready to drop into your n8n
- ✅ `SETUP.md` — 10-step install guide, no dev skills required
- ✅ `.env.example` — every variable documented with links to where to get keys
- ✅ Loom video walkthrough ({{VIDEO_DURATION}}): {{LOOM_URL}}
- ✅ This handover document
- ✅ `SLA.md` — signed service terms
- ✅ `AUDIT.md` — verified production readiness against 32-item gate

---

## Handover checklist (complete before we wrap the delivery call)

- [ ] You have your own n8n instance running (self-hosted or cloud)
- [ ] I have walked you through `SETUP.md` live on a screenshare
- [ ] You have imported the workflow and set all env vars
- [ ] You have created the required Supabase tables from the SQL in SETUP.md Step 2
- [ ] You have populated the `topics` table with your initial keywords (min 5)
- [ ] You have run the smoke test and confirmed `youtube_videos` and `topic_weekly_stats` tables got new rows
- [ ] You have confirmed alerts arrive in your chosen notification channel
- [ ] You have tested the kill switch procedure
- [ ] You know where your `.env` file lives and how to update it
- [ ] You have the Loom walkthrough URL saved for future reference
- [ ] You understand the YouTube quota limit (10,000 units/day free)

---

## Credential handover procedure

This section covers how credentials were shared during the build phase and how they're handled ongoing.

### How credentials were shared during build

**Option A — Client self-install:** You followed `SETUP.md` yourself. You entered all credentials directly into your own n8n instance. I never saw the actual values, only the structure of the workflow.

**Option B — Temporary admin access:** You granted me temporary access to your n8n instance via {{method}}. Credentials were stored in your instance only. My access was revoked on {{date}}.

**Option C — Shared vault:** Credentials were delivered via a shared 1Password / Bitwarden vault. You can revoke my access at any time.

### Going forward

- **I do not retain your credentials.** All credentials live exclusively in your n8n instance and your chosen secret vault.
- **If you need me to debug production issues**, I'll ask for temporary read-only access to the specific failing credential, use it once, and it remains in your vault.
- **Credential rotation** is your responsibility. The recommended schedule is in `SECURITY.md`.

### Emergency credential revocation

If you suspect a credential has been compromised:

1. **Rotate it in the provider's dashboard immediately** (Google Cloud Console for YouTube, Supabase for DB)
2. **Update the new value** in your `.env` and restart n8n
3. **Flip the kill switch** while you verify:
   ```sql
   UPDATE workflow_kill_switch
   SET enabled = false, reason = 'Credential rotation in progress'
   WHERE workflow_id = 'wf02-youtube-scanner';
   ```
4. **Run the happy path test** with the new credentials
5. **Re-enable the kill switch** once verified
6. **Contact me** via {{support_channel}} if you need incident support

---

## Update cadence

How new versions of this workflow reach you.

### Regular updates (non-breaking)

- **Frequency:** Monthly
- **What you'll get:** A new `import.json`, updated `README.md`, a short changelog
- **Notification method:** {{email | slack | portal}}
- **Your responsibility:** Test the update on a non-production schedule before making it live. We recommend setting a "staging" copy of the workflow you can test on.

### Breaking updates (major versions)

- **Notification lead time:** 30 days
- **Migration guide:** Included in `README.md` → "Upgrading from vX.x to vY.0"
- **Support during migration:** Included in standard support

### Emergency patches (security/critical)

- **Notification:** within 24h of discovery
- **Patch delivery:** within 48h of notification
- **Recommended action:** apply within 7 days

---

## Support escalation

### Self-service first (handles 80% of issues)

1. Check the notification channel — the error alert usually contains the fix
2. Open `README.md` → "How to debug" — common errors and fixes listed
3. Check the execution history in n8n — the failed node shows input + error object
4. Run the relevant test in `TEST.md` to isolate the issue

### Standard support (level 1)

- **Channel:** {{email | slack | portal}}
- **Contact:** {{contact_info}}
- **Response time:** per `SLA.md`
- **For:** feature questions, configuration help, minor bugs, "how do I" questions

### Critical support (level 2)

- **Channel:** {{emergency_channel}}
- **Response time:** 4h, 24/7 during business days
- **For:** scanner completely down, YouTube quota burned through, data loss risk

### Escalation (level 3)

- **Channel:** {{escalation_channel}}
- **For:** unresolved level 2 issues after 24h

---

## Knowledge transfer — 20-minute read

### 1. The big picture

YouTube Topic Scanner runs once a week on Sunday at 6am. For every `active` row in your `topics` table, it searches YouTube for the top 5 videos in the last 30 days, fetches their stats + the channel's stats, calculates an outlier score (how much the video outperformed its channel's average), and writes the results to `youtube_videos` + `topic_weekly_stats`.

The outlier score is the key signal — a video with 100K views is impressive only if the channel's average is 1K (outlier = 100). If the channel's average is 500K, the same video is underperforming (outlier = 0.2).

### 2. The 5 files that matter most to you

| File | When you open it |
|---|---|
| `README.md` | Every time something breaks — "How to debug" section first |
| `SETUP.md` | When re-installing or giving access to a new team member |
| `SECURITY.md` | When rotating keys or doing a security review |
| `TEST.md` | Before deploying any changes |
| `.env` | When a credential expires |

### 3. The 3 things you should never do

1. **Never edit the workflow directly in the n8n UI without exporting the JSON to git afterwards.** You'll drift from the source of truth.
2. **Never disable the kill switch permanently.** If you need to bypass it, document why and set a calendar reminder to re-enable.
3. **Never hardcode a secret into a node.** Always use env vars. Hardcoded secrets leak eventually.

### 4. The 3 things you should always do

1. **Watch the notification channel for the first week after any change.** Most bugs surface in the first 48 hours.
2. **Keep your `.env` in a secret vault, not on your laptop.** 1Password shared vault is the minimum bar.
3. **Run the tests in `TEST.md` every 90 days.** Things rot silently — regular smoke tests catch it.

---

## Acceptance

By signing below, both parties confirm:
- The workflow works as specified in the scope
- The handover checklist above is complete
- The client understands how to operate, update, and troubleshoot
- The SLA and support terms in `SLA.md` are agreed

**Delivered by:**
Name: Leonel Ulloa
Company: L715 Studio
Signature: _________________________
Date: {{DATE}}

**Received by:**
Name: {{CLIENT_NAME}}
Role: {{CLIENT_ROLE}}
Signature: _________________________
Date: {{DATE}}
