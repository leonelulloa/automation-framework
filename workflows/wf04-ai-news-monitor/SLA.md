# Service Level Agreement: AI News Monitor

**Between:** L715 Studio / Leonel Ulloa ("the Builder")
**And:** {{CLIENT_NAME}} ("the Client")
**Effective from:** {{DATE}}
**Workflow version covered:** v2.0.0

---

## What this SLA covers

Support, response times, and responsibilities for the **AI News Monitor** workflow.

**Does NOT cover:**
- Client infrastructure (n8n, Supabase, hosting)
- Third-party API providers (Serper, Google News)
- Client's custom query list choices and the cost impact thereof
- Custom queries or categories beyond the delivered defaults — separate engagement
- Google News result quality or availability

---

## Support hours

| Type | Hours | Days | Timezone |
|---|---|---|---|
| Standard | 9am - 6pm | Mon - Fri | Europe/Madrid |
| Critical | 24/7 | Every day | — |

Holidays: Spanish national + Dec 24 - Jan 2

---

## Response time commitments

| Priority | Description | First response |
|---|---|---|
| 🔴 Critical | Workflow down 24h+, budget burnt unexpectedly, data loss, security incident | 4 hours |
| 🟠 High | Partial outage, some queries failing | 24 hours |
| 🟡 Medium | Minor bug with workaround | 2 business days |
| 🟢 Low | Question, feature request | 5 business days |

---

## Fix time targets

| Priority | Fix |
|---|---|
| 🔴 Critical | 24 hours |
| 🟠 High | 3 business days |
| 🟡 Medium | Next monthly release |
| 🟢 Low | Next quarterly roadmap |

---

## Critical definition

- Scanner has missed 2 consecutive scheduled runs
- Serper budget exceeded without the warning alert firing
- `news_articles` table corrupted or inaccessible due to workflow bug
- Kill switch non-functional
- Credential confirmed compromised

---

## How to report an issue

Critical: {{critical_channel}}
Standard: {{standard_channel}}

Include: symptoms, expected behavior, timestamp of first occurrence, evidence (screenshot, error message, execution ID), business impact.

---

## Excluded scenarios

- Plan limit hit from Client's other Serper usage sharing the same key
- Client-modified query list that hits budget limits
- Google News result changes (outside provider control)
- Client-side edits to the workflow not reviewed
- Third-party API outages (Serper, Supabase, notification channel)
- Credentials expired without `.env` update

Support best-effort in excluded cases, no SLA guarantees.

---

## Release cadence

| Type | When | What's included |
|---|---|---|
| Monthly | First week of month | Bug fixes, small improvements |
| Breaking | 30 days notice | Major version changes |
| Emergency | Within 48h of discovery | Security, budget-protection fixes |

---

## Pricing

- **Term:** {{START}} to {{END}}
- **Monthly fee:** {{AMOUNT}} (covers standard support + monthly releases)
- **One-time install:** {{AMOUNT}}
- **Out-of-scope work:** {{RATE}}/hour with prior approval
- **Renewal:** auto-renew, 30 days cancel notice

---

## Cancellation

30 days notice. On cancel:
- Client keeps all files, docs, audit records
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

**Client:** {{SIGNER}}, {{ROLE}}
Signature: _______________ Date: {{DATE}}
