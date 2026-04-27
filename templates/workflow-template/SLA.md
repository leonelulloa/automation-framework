# Service Level Agreement: {{WORKFLOW_NAME}}

**Between:** {{YOUR_NAME / YOUR_COMPANY}} ("the Builder")
**And:** {{CLIENT_NAME}} ("the Client")
**Effective from:** {{DATE}}
**Workflow version covered:** v{{VERSION}}

---

## What this SLA covers

This agreement describes the support, response times, and responsibilities for the workflow named **{{WORKFLOW_NAME}}**, delivered to the Client on {{DELIVERY_DATE}}. It does NOT cover:

- Infrastructure the workflow runs on (the Client's n8n instance, servers, databases)
- Third-party API providers (OpenAI, Slack, Airtable, etc.) — those are governed by each provider's own terms
- Custom changes or extensions beyond the delivered scope — those are separate engagements

---

## Support hours

| Type | Hours | Days | Timezone |
|---|---|---|---|
| **Standard support** | 9am - 6pm | Monday - Friday | {{TIMEZONE}} |
| **Critical support** | 24/7 | Every day | — |

Holidays observed: {{HOLIDAY_LIST}}

---

## Response time commitments

How fast the Builder will respond to a reported issue. "Response" means a human acknowledgment, not necessarily a fix.

| Priority | Description | First response |
|---|---|---|
| 🔴 **Critical** | Workflow completely down, data loss risk, security incident, or spend runaway | Within **4 hours** |
| 🟠 **High** | Workflow partially broken, some runs failing but others succeeding | Within **24 hours** |
| 🟡 **Medium** | Minor bug, non-blocking, has a workaround | Within **2 business days** |
| 🟢 **Low** | Question, documentation issue, feature request | Within **5 business days** |

---

## Fix time targets

How fast the Builder will deliver a fix after responding. "Fix" means either a working solution or a documented workaround.

| Priority | Fix target |
|---|---|
| 🔴 Critical | Within **24 hours** |
| 🟠 High | Within **3 business days** |
| 🟡 Medium | Within the next **weekly release** |
| 🟢 Low | Within the next **monthly release** |

---

## What counts as "critical"

To avoid ambiguity, the following are always critical:

- The workflow has not run successfully for the last {{threshold}} executions
- The workflow is making calls that cost more than {{spend_threshold}} per hour
- A security vulnerability has been disclosed
- A credential has been confirmed compromised
- The kill switch mechanism is not functioning
- Data is being written incorrectly or to the wrong destination

Anything else is not critical by default. The Client may escalate a non-critical issue to critical with written justification.

---

## How to report an issue

**Critical:** {{critical_channel}}
**High/Medium/Low:** {{standard_channel}}

Every report should include:
1. **What happened** — observable symptoms
2. **What you expected** — intended behavior
3. **When it started** — date/time, or "after X change"
4. **Evidence** — screenshot, error message, execution ID
5. **Business impact** — why it matters

---

## Excluded scenarios

The Builder is not responsible for outages caused by:

- Changes made to the workflow outside this handover (Client-side edits that weren't reviewed)
- Infrastructure failures in the Client's n8n instance, database, or hosting provider
- Outages of upstream third-party APIs (OpenAI, Slack, etc.)
- Credentials expired or rotated without updating n8n
- Rate limits or quotas hit due to Client volume exceeding original estimates
- Missing environment variables after a `.env` reset

In all excluded scenarios, the Builder may still provide support on a best-effort basis — but SLA response/fix times do not apply.

---

## Release cadence

| Release type | Cadence | What's included |
|---|---|---|
| **Weekly patches** | Every {{DAY}} | Bug fixes (medium priority), small improvements |
| **Monthly releases** | First week of each month | Feature additions, dependency updates |
| **Breaking updates** | As needed with 30 days notice | Major version changes |
| **Emergency patches** | Within 48h of discovery | Critical security fixes, data-loss prevention |

---

## Pricing and term

- **Term:** {{START_DATE}} to {{END_DATE}}
- **Monthly fee:** {{MONTHLY_FEE}} (covers standard support + regular updates)
- **Renewal:** auto-renew unless canceled with 30 days notice
- **Out-of-scope work:** charged separately at {{HOURLY_RATE}}/hour with prior approval

---

## Cancellation and exit

Either party may cancel this agreement with 30 days written notice. On cancellation:

- **What the Client keeps:** full workflow files, documentation, credentials inventory, access to all delivered artifacts
- **What the Builder retains:** no Client data, no credentials, no access
- **Handover:** a final 1-hour session to answer any outstanding questions and transfer any remaining context
- **Post-cancellation support:** for 30 days at standard rates, best-effort

---

## Liability

- **Maximum liability:** limited to {{3x | 6x}} the monthly fee
- **Not liable for:** lost revenue, reputational damage, indirect damages
- **Builder carries:** professional liability insurance up to {{AMOUNT}}

---

## Signatures

**Builder:**
Name: {{YOUR_NAME}}
Signature: _________________________
Date: {{DATE}}

**Client:**
Name: {{CLIENT_SIGNER}}
Role: {{SIGNER_ROLE}}
Signature: _________________________
Date: {{DATE}}
