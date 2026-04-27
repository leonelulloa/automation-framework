# Service Level Agreement: Community Signals Collector

**Between:** L715 Studio / Leonel Ulloa ("the Builder")
**And:** {{CLIENT_NAME}} ("the Client")
**Effective from:** {{DATE}}
**Workflow version covered:** v2.0.0

---

## What this SLA covers

Support, response times, and responsibilities for the **Community Signals Collector** workflow.

**Does NOT cover:**
- Client infrastructure
- Third-party APIs (Serper, Google, notification channel)
- Platform policy changes (Reddit/Twitter/Quora changing what Google can index)
- Client's chosen platform list
- Client's custom classification patterns
- Client's budget choices regarding topic count and platform count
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

| Priority | Description | First response |
|---|---|---|
| 🔴 Critical | Workflow down 24h+, data loss, security incident, budget runaway | 4 hours |
| 🟠 High | Partial outage, some topics failing, one platform systematically failing | 24 hours |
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

- Workflow missed 2 consecutive scheduled runs
- `community_signals` corrupted or inaccessible
- Serper budget exhausted without pre-check warning firing
- Kill switch non-functional
- Credential compromised

---

## How to report

Critical: {{critical_channel}}
Standard: {{standard_channel}}

Include: symptoms, expected behavior, timestamp, evidence (screenshot, error, execution ID), business impact.

---

## Excluded scenarios

- Platform (Reddit/Twitter/Quora) changing their Google indexing policy
- Google SERP structure changes
- Client adding too many platforms without raising budget cap
- Plan limit from Client's other Serper usage
- Client-side workflow edits not reviewed
- Third-party outages
- Credentials expired without updating `.env`

Best-effort support in excluded cases.

---

## Release cadence

| Type | When | What |
|---|---|---|
| Monthly | First week | Bug fixes, small improvements, new platform support |
| Breaking | 30 days notice | Major version changes |
| Emergency | Within 48h | Security, budget protection |

---

## Pricing

- **Term:** {{START}} to {{END}}
- **Monthly fee:** {{AMOUNT}}
- **One-time install:** {{AMOUNT}}
- **Out-of-scope work:** {{RATE}}/hour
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
- Not liable for: lost revenue, indirect damages, Serper charges, third-party costs, budget overruns from client-chosen topic/platform scaling
- Professional liability insurance: {{AMOUNT}}

---

## Signatures

**Builder:** Leonel Ulloa / L715 Studio
Signature: _______________ Date: {{DATE}}

**Client:** {{SIGNER}}, {{ROLE}}
Signature: _______________ Date: {{DATE}}
