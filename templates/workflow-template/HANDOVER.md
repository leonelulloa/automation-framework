# Handover: {{WORKFLOW_NAME}}

**Client:** {{CLIENT_NAME}}
**Handover date:** {{DATE}}
**Workflow version:** {{VERSION}}
**Delivered by:** {{YOUR_NAME}}

---

## What you're receiving

- ✅ The workflow import file (`import.json`) ready to drop into your n8n
- ✅ A step-by-step install guide (`SETUP.md`)
- ✅ A `.env.example` template listing every environment variable with instructions
- ✅ A Loom video walkthrough ({{VIDEO_DURATION}}): {{LOOM_URL}}
- ✅ This handover document
- ✅ Signed SLA (`SLA.md`)
- ✅ A live audit of the workflow against my production readiness gate (`AUDIT.md`)

---

## Handover checklist (complete before we wrap the delivery call)

- [ ] You have access to your n8n instance (self-hosted or cloud)
- [ ] I have walked you through `SETUP.md` live on a screenshare
- [ ] You have installed the workflow and run the happy-path smoke test
- [ ] You have confirmed alerts arrive in your chosen notification channel
- [ ] You have the Loom walkthrough URL saved
- [ ] You know where to find `README.md`, `SETUP.md`, and `TEST.md` for future reference
- [ ] You understand where `.env` lives and how to update it
- [ ] You have confirmed the spend caps on paid APIs are set
- [ ] You have tested the kill switch procedure
- [ ] Your team has access to support channels (see below)

---

## Credential handover procedure

This section covers how I received credentials from you during build and how those credentials are handled going forward.

### How credentials were shared during build
{{Choose one:}}
- **Option A — Client ran setup themselves:** You entered all credentials directly into your own n8n instance. I never saw the actual values, only the structure of the workflow.
- **Option B — Temporary admin access:** You granted me temporary admin access to your n8n instance via {{method}}. Credentials were stored in your instance only. Access revoked on {{date}}.
- **Option C — Shared vault:** Credentials were delivered via {{1Password | Bitwarden | Dashlane}} shared vault. You can revoke my access at any time.

### Going forward
- **I do not retain any of your credentials.** All credentials live exclusively in your n8n instance and your chosen secret vault.
- **If you need me to debug production issues**, I'll ask for temporary read-only access to the affected credential, use it once, and it remains in your vault.
- **Credential rotation** is your responsibility. Recommended schedule is in `SECURITY.md`.

### Emergency credential revocation
If you suspect a credential has been compromised:
1. Rotate it in the provider's dashboard immediately
2. Update the new value in your n8n Credentials
3. Flip the workflow's kill switch to `disabled` while you verify
4. Contact me via {{support_channel}} for incident support

---

## Update cadence

How new versions are delivered and tested.

### Regular updates (non-breaking)
- **Frequency:** {{monthly | quarterly | on-demand}}
- **What you'll get:** a new `import.json`, updated `README.md`, change notes
- **Notification method:** {{email | Slack | portal}}
- **Testing responsibility:** I test on a reference instance; you test on your instance before replacing production

### Breaking updates (major versions)
- **Notification lead time:** 30 days
- **Migration guide:** included in `README.md` → "Upgrading from v{{X}}.x to v{{Y}}.0"
- **Support during migration:** {{included | additional charge}}

### Emergency patches (security / critical bugs)
- **Notification:** within 24h of discovery
- **Patch delivery:** within 48h of notification
- **Recommended action:** apply within 7 days

---

## Support escalation

Where to go when things go wrong.

### Self-service first (solves 80% of issues in 5 minutes)
1. Check the notification channel — the error alert usually contains the fix hint
2. Open `README.md` → "How to debug" — common errors are listed with fixes
3. Check the execution history in n8n — the failed node shows input + error
4. Try the relevant test in `TEST.md` to isolate the issue

### Standard support (level 1)
- **Channel:** {{email | Slack | portal}}
- **Contact:** {{contact_info}}
- **Response time:** per SLA.md
- **For:** feature questions, configuration help, minor bugs, "how do I" questions

### Critical support (level 2)
- **Channel:** {{emergency_channel}}
- **Response time:** 4h, 24/7 during business days
- **For:** workflow down, data loss risk, security incident, spend runaway

### Escalation (level 3)
- **Channel:** {{escalation_channel}}
- **For:** unresolved level 2 issues after 24h

---

## Knowledge transfer — what you should know going forward

A 20-minute read that catches you up on how this workflow actually works.

### 1. The big picture
{{ONE_PARAGRAPH_OVERVIEW}}

See [architecture.mermaid](./architecture.mermaid) for the diagram.

### 2. The 5 files that matter most
| File | When you open it |
|---|---|
| `README.md` | Every time something breaks — the "how to debug" section first |
| `SETUP.md` | When re-installing or giving access to a new team member |
| `SECURITY.md` | When rotating keys or doing a security review |
| `TEST.md` | Before deploying any changes |
| `.env` | When a credential expires |

### 3. The 3 things you should never do
1. **Never edit the workflow directly in the n8n UI without exporting the JSON back to git.** You'll drift from the source of truth and I won't be able to support you.
2. **Never disable the kill switch permanently.** If you need to bypass it, document why and set a reminder to re-enable.
3. **Never hardcode a secret into a node.** Always use `.env` + credentials. Hardcoded secrets leak eventually.

### 4. The 3 things you should always do
1. **Watch the notification channel for the first week after any change.** Most bugs surface in the first 48 hours.
2. **Keep your `.env` file in a secret vault, not on your laptop.** 1Password shared vault is the minimum bar.
3. **Run the tests in `TEST.md` every 90 days.** Things rot silently — regular smoke tests catch it early.

---

## Acceptance

By signing below, both parties confirm:
- The workflow works as specified in the original scope
- The handover checklist above is complete
- The client understands how to operate, update, and troubleshoot the workflow
- The SLA and support terms in `SLA.md` are agreed

**Delivered by:**
Name: {{YOUR_NAME}}
Signature: _________________________
Date: {{DATE}}

**Received by:**
Name: {{CLIENT_NAME}}
Role: {{CLIENT_ROLE}}
Signature: _________________________
Date: {{DATE}}
