# Handover: Blog Supply Gap Scanner

**Client:** {{CLIENT_NAME}}
**Handover date:** {{DATE}}
**Workflow version:** 2.0.0
**Delivered by:** Leonel Ulloa / L715 Studio

---

## What you're receiving

- ✅ `import.json` — ready for your n8n
- ✅ `SETUP.md` — 10-step install guide
- ✅ `.env.example` — every variable documented with links
- ✅ Loom walkthrough: {{LOOM_URL}}
- ✅ This handover document
- ✅ `SLA.md` — signed service terms
- ✅ `AUDIT.md` — verified production readiness

---

## Handover checklist

- [ ] You have your own n8n instance (v1.60+)
- [ ] I walked you through `SETUP.md` live on screenshare
- [ ] You created a Serper account and got your API key
- [ ] You understand Serper's pricing (free 2,500 queries, then $50/mo)
- [ ] You created the `blog_articles` table in Supabase
- [ ] You imported the workflow and set all env vars
- [ ] You populated `topics` with your starting keywords
- [ ] You ran the smoke test and verified `blog_articles` got new rows
- [ ] You confirmed alerts arrive in your notification channel
- [ ] You tested the kill switch
- [ ] You understand the supply scoring thresholds (GAP / LOW / MODERATE / HIGH / SATURATED)
- [ ] You know where your `.env` file lives and how to update it

---

## Credential handover procedure

Same 3 options as WF2 (self-install / temporary access / shared vault). I never retain credentials. You can revoke my access at any time.

### Emergency Serper key revocation
If the Serper key is compromised:
1. Go to https://serper.dev/dashboard → Settings → Regenerate API Key
2. Update `.env` and restart n8n
3. Flip the kill switch while you verify
4. Re-run happy path with new key
5. Re-enable kill switch

---

## Update cadence

### Regular updates (monthly)
- New `import.json` with bug fixes and small improvements
- Notified via your chosen channel
- Your responsibility: test on a staging copy before making live

### Breaking updates (major versions)
- 30 days notice
- Migration guide in README.md
- Support during migration included

### Emergency patches
- Within 48h of discovery
- For critical bugs, security fixes, budget-runaway issues

---

## Support escalation

### Self-service first
1. Check notification channel for the error alert (usually contains the fix hint)
2. Open README.md → How to debug — common errors listed
3. Check n8n execution history
4. Check Serper dashboard — is the plan exhausted?

### Standard support (level 1)
- Channel: {{email | slack}}
- Response time: per SLA.md
- For: configuration help, minor bugs, feature questions

### Critical support (level 2)
- Channel: {{emergency_channel}}
- Response: 4h
- For: scanner down, budget burnt unexpectedly, data loss risk

---

## Knowledge transfer

### 1. The big picture
Blog Supply Gap Scanner runs every Sunday at 7am. For each `active` topic, it queries Google (via Serper), filters out social media URLs from the top 10 results, and scores the topic based on how many "real" blog articles remain.

The idea: if only 1-2 actual blog articles exist for a keyword in the top 10, that's a content gap you can fill. If 8-10 results are all blogs, the topic is saturated.

### 2. Reading the supply scores

| Score | Level | Meaning |
|---|---|---|
| 100 | GAP | Nobody has written about this — maximum opportunity |
| 80 | LOW | Thin competition — great opportunity |
| 55 | MODERATE | Some competition — need differentiation |
| 30 | HIGH | Crowded — need a unique angle |
| 10 | SATURATED | Don't bother unless you have something radically better |

### 3. The 3 things you should never do
1. Edit the workflow in n8n without exporting JSON back to git
2. Disable the kill switch permanently
3. Hardcode the Serper key in a node

### 4. The 3 things you should always do
1. Watch the notification channel for the first week
2. Keep `.env` in a secret vault
3. Check Serper credits monthly — the workflow alerts at 80% but it's good to verify

---

## Acceptance

By signing below, both parties confirm the handover is complete and the SLA is agreed.

**Delivered by:** Leonel Ulloa / L715 Studio
Signature: _________________________ Date: {{DATE}}

**Received by:** {{CLIENT_NAME}}
Role: {{CLIENT_ROLE}}
Signature: _________________________ Date: {{DATE}}
