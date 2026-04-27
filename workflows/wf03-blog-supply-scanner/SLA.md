# Service Level Agreement: Blog Supply Gap Scanner

**Between:** L715 Studio / Leonel Ulloa ("the Builder")
**And:** {{CLIENT_NAME}} ("the Client")
**Effective from:** {{DATE}}
**Workflow version covered:** v2.0.0

---

## What this SLA covers

Support, response times, and responsibilities for the **Blog Supply Gap Scanner** workflow.

**Does NOT cover:**
- Client's infrastructure (n8n, Supabase, servers)
- Third-party API providers (Serper, Google Search, notification channel) — each has its own terms
- Custom changes beyond the delivered scope — separate engagements
- Serper budget exhaustion from Client's other tools using the same API key
- Serper plan downgrade/upgrade decisions

---

## Support hours

| Type | Hours | Days | Timezone |
|---|---|---|---|
| Standard | 9am - 6pm | Monday - Friday | Europe/Madrid |
| Critical | 24/7 | Every day | — |

Holidays: Spanish national + Dec 24 - Jan 2

---

## Response time commitments

| Priority | Description | First response |
|---|---|---|
| 🔴 Critical | Scanner down 24h+, budget burnt unexpectedly, data loss, security incident | 4 hours |
| 🟠 High | Partial outage, some topics failing | 24 hours |
| 🟡 Medium | Minor bug with workaround | 2 business days |
| 🟢 Low | Question, doc request, feature idea | 5 business days |

---

## Fix time targets

| Priority | Fix target |
|---|---|
| 🔴 Critical | 24 hours |
| 🟠 High | 3 business days |
| 🟡 Medium | Next monthly release |
| 🟢 Low | Next quarterly roadmap |

---

## Critical definition

- Scanner has not run successfully for 2 consecutive scheduled scans
- Serper budget exceeded without warning
- Data corruption in `blog_articles` or `topic_weekly_stats`
- Kill switch not functioning
- Credential confirmed compromised

---

## How to report an issue

Critical: {{critical_channel}}
Standard: {{standard_channel}}

Include: symptoms, expected behavior, when it started, evidence (screenshot, error message, execution ID), business impact.

---

## Excluded scenarios

The Builder is not responsible for:
- Serper plan limit hit due to Client's other tools sharing the same key
- Serper pricing changes (their terms, not ours)
- Google Search result changes (outside anyone's control)
- Client-side edits to the workflow outside this handover
- Third-party API outages
- Credentials expired without updating `.env`

In excluded cases, support provided best-effort without SLA times applying.

---

## Release cadence

| Type | Cadence | What's included |
|---|---|---|
| Monthly | First week of month | Bug fixes, dependency updates, small improvements |
| Breaking | 30 days notice | Major version changes |
| Emergency | Within 48h of discovery | Security fixes, budget-protection fixes |

---

## Pricing

- **Term:** {{START}} to {{END}}
- **Monthly fee:** {{AMOUNT}} (covers standard support + monthly releases)
- **One-time install:** {{AMOUNT}} (if applicable)
- **Out-of-scope work:** {{RATE}}/hour with prior approval
- **Renewal:** auto-renew, 30 days cancel notice

---

## Cancellation

Either party, 30 days notice. On cancel:
- Client keeps all files, documentation, audit records
- Builder retains nothing
- Final 1-hour handover session
- 30 days best-effort support at standard rates

---

## Liability

- Max liability: 3x monthly fee
- Not liable for: lost revenue, indirect damages, Serper charges, third-party API costs
- Professional liability insurance: {{AMOUNT}}

---

## Signatures

**Builder:** Leonel Ulloa / L715 Studio
Signature: _______________ Date: {{DATE}}

**Client:** {{SIGNER_NAME}}, {{ROLE}}
Signature: _______________ Date: {{DATE}}
