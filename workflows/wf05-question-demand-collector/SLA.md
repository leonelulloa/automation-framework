# Service Level Agreement: Question Demand Collector

**Between:** L715 Studio / Leonel Ulloa ("the Builder")
**And:** {{CLIENT_NAME}} ("the Client")
**Effective from:** {{DATE}}
**Workflow version covered:** v2.0.0

---

## What this SLA covers

Support, response times, and responsibilities for the **Question Demand Collector** workflow.

**Does NOT cover:**
- Client infrastructure
- Third-party APIs (Serper, Stack Exchange, notification channel)
- Client's chosen Stack Exchange site list and the results it returns
- Google PAA availability (outside anyone's control)
- Stack Exchange throttling from the Client's own traffic on other tools
- Custom work beyond delivered scope

---

## Support hours

| Type | Hours | Days | Timezone |
|---|---|---|---|
| Standard | 9am - 6pm | Mon - Fri | Europe/Madrid |
| Critical | 24/7 | Every day | — |

Holidays: Spanish national + Dec 24 - Jan 2

---

## Response time commitments

| Priority | Description | Response |
|---|---|---|
| 🔴 Critical | Workflow down, data loss risk, security incident, budget burnt | 4 hours |
| 🟠 High | Partial outage, some topics failing | 24 hours |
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

- Scanner missed 2 consecutive scheduled runs
- `forum_questions` corrupted or inaccessible
- Serper budget exhausted without warning
- Both circuit breakers open simultaneously
- Kill switch non-functional
- Credential confirmed compromised

---

## How to report an issue

Critical: {{critical_channel}}
Standard: {{standard_channel}}

Include: symptoms, expected behavior, timestamp, evidence (screenshot, error, execution ID), business impact.

---

## Excluded scenarios

- Plan limit hit from Client's other Serper usage
- Google removing PAA for specific keywords
- Stack Exchange site being sunset or renamed
- Client-side edits to the workflow not reviewed
- Client's custom SE site list producing errors
- Third-party outages

Support best-effort in excluded cases.

---

## Release cadence

| Type | When | What |
|---|---|---|
| Monthly | First week | Bug fixes, improvements |
| Breaking | 30 days notice | Major changes |
| Emergency | Within 48h | Security, budget-protection |

---

## Pricing

- **Term:** {{START}} to {{END}}
- **Monthly fee:** {{AMOUNT}}
- **One-time install:** {{AMOUNT}}
- **Out-of-scope work:** {{RATE}}/hour
- **Renewal:** auto-renew, 30 days cancel

---

## Cancellation

30 days notice. On cancel:
- Client keeps all files, docs, audit records
- Builder retains nothing
- Final 1-hour session
- 30 days best-effort support at standard rates

---

## Liability

- Max liability: 3x monthly fee
- Not liable for: lost revenue, indirect damages, Serper charges, third-party costs
- Professional liability insurance: {{AMOUNT}}

---

## Signatures

**Builder:** Leonel Ulloa / L715 Studio
Signature: _______________ Date: {{DATE}}

**Client:** {{SIGNER}}, {{ROLE}}
Signature: _______________ Date: {{DATE}}
