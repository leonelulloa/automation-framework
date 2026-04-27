# Service Level Agreement: YouTube Topic Scanner

**Between:** L715 Studio / Leonel Ulloa ("the Builder")
**And:** {{CLIENT_NAME}} ("the Client")
**Effective from:** {{DATE}}
**Workflow version covered:** v2.0.0

---

## What this SLA covers

This agreement describes support, response times, and responsibilities for the **YouTube Topic Scanner** workflow delivered to the Client on {{DELIVERY_DATE}}.

It does NOT cover:
- Infrastructure the workflow runs on (Client's n8n instance, database, servers)
- Third-party API providers (YouTube, Supabase, notification channel) — governed by their own terms
- Custom changes or new features beyond the delivered scope — those are separate engagements
- YouTube quota exhaustion caused by Client's other tools sharing the same Google Cloud project

---

## Support hours

| Type | Hours | Days | Timezone |
|---|---|---|---|
| **Standard support** | 9am - 6pm | Monday - Friday | Europe/Madrid |
| **Critical support** | 24/7 | Every day | — |

Holidays observed: Spanish national holidays + December 24-January 2

---

## Response time commitments

"Response" means a human acknowledgment — not necessarily a fix.

| Priority | Description | First response |
|---|---|---|
| 🔴 **Critical** | Scanner completely down for 24h+, YouTube quota burnt through unexpectedly, security incident, data loss risk | Within **4 hours** |
| 🟠 **High** | Scanner partially broken — some topics failing but others succeeding | Within **24 hours** |
| 🟡 **Medium** | Minor bug with a workaround, non-blocking | Within **2 business days** |
| 🟢 **Low** | Question, documentation clarification, feature request | Within **5 business days** |

---

## Fix time targets

"Fix" means either a working solution or a documented workaround.

| Priority | Fix target |
|---|---|
| 🔴 Critical | Within **24 hours** |
| 🟠 High | Within **3 business days** |
| 🟡 Medium | Within the next **monthly release** |
| 🟢 Low | Within the next **quarterly roadmap** |

---

## What counts as "critical"

- The scanner has not run successfully for the last **2 consecutive scheduled scans**
- Data is being written incorrectly (wrong outlier scores, duplicate rows, corrupted records)
- A security vulnerability has been disclosed
- A credential is confirmed compromised
- The kill switch is not functioning
- The Client cannot access `youtube_videos` or `topic_weekly_stats` data due to a workflow bug

---

## How to report an issue

**Critical:** {{critical_channel}}
**High/Medium/Low:** {{standard_channel}}

Every report should include:
1. **What happened** — observable symptoms, error messages
2. **What you expected** — intended behavior
3. **When it started** — date/time, or "after X change"
4. **Evidence** — screenshot, error message, execution ID from n8n
5. **Business impact** — why it matters

---

## Excluded scenarios

The Builder is not responsible for outages caused by:
- Changes made to the workflow outside this handover (Client-side edits not reviewed)
- Infrastructure failures in Client's n8n, Supabase, or hosting provider
- Outages of YouTube Data API (Google's service)
- Credentials expired or rotated without updating `.env`
- YouTube quota exhaustion because of Client's other tools sharing the same Google Cloud project
- Missing env vars after a `.env` reset

In excluded scenarios, the Builder may still provide support on a best-effort basis — but SLA times do not apply.

---

## Release cadence

| Release type | Cadence | What's included |
|---|---|---|
| **Monthly releases** | First week of each month | Bug fixes, small improvements, dependency updates |
| **Breaking updates** | As needed, 30 days notice | Major version changes, schema changes |
| **Emergency patches** | Within 48h of discovery | Critical security fixes, data-loss prevention |

---

## Pricing and term

- **Term:** {{START_DATE}} to {{END_DATE}}
- **Monthly fee:** {{MONTHLY_FEE}} (covers standard support + monthly releases)
- **One-time install:** {{INSTALL_FEE}} (if applicable)
- **Renewal:** auto-renew unless canceled with 30 days notice
- **Out-of-scope work:** {{HOURLY_RATE}}/hour with prior approval

---

## Cancellation and exit

Either party may cancel with 30 days written notice. On cancellation:

- **What the Client keeps:** Full workflow files, all documentation, audit records
- **What the Builder retains:** Nothing — no credentials, no data, no access
- **Handover:** A final 1-hour session for questions and context transfer
- **Post-cancellation support:** 30 days at standard rates, best-effort

---

## Liability

- **Maximum liability:** Limited to 3x the monthly fee
- **Not liable for:** Lost revenue, reputational damage, indirect damages, YouTube quota charges (YouTube API is free; no direct charges)
- **Professional liability insurance:** {{AMOUNT}}

---

## Signatures

**Builder:**
Name: Leonel Ulloa
Company: L715 Studio
Signature: _________________________
Date: {{DATE}}

**Client:**
Name: {{CLIENT_SIGNER}}
Role: {{SIGNER_ROLE}}
Signature: _________________________
Date: {{DATE}}
