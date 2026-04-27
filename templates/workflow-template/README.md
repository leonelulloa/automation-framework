# {{WORKFLOW_NAME}}

**Version:** {{VERSION}}
**Owner:** {{OWNER}}
**Last audit:** {{AUDIT_DATE}} ([AUDIT.md](./AUDIT.md))
**Status:** {{STATUS_EMOJI}} {{STATUS_LABEL}}
**Tested n8n versions:** {{N8N_VERSIONS}}

---

## Purpose

{{ONE_PARAGRAPH_PURPOSE}}

**Who this workflow is for:** {{TARGET_USER}}

**What problem it solves:** {{PROBLEM_STATEMENT}}

**What success looks like:** {{SUCCESS_METRIC}}

---

## Walkthrough video

🎥 {{LOOM_URL}} — {{VIDEO_DURATION}} walkthrough covering: what it does, how to install, how to verify, where to get support.

---

## Trigger

**How this workflow starts:** {{TRIGGER_TYPE}}

- Trigger type: `{{webhook | schedule | manual | database_change}}`
- Trigger details: {{TRIGGER_DETAILS}}
- Trigger secret / auth: {{AUTH_METHOD}}

---

## Inputs

| Field | Type | Required | Description |
|---|---|---|---|
| {{input_1}} | {{type}} | ✅ | {{description}} |
| {{input_2}} | {{type}} | ✅ | {{description}} |
| {{input_3}} | {{type}} | ⚪ | {{description}} |

---

## Outputs

| Output | Where it goes | Format |
|---|---|---|
| {{output_1}} | {{destination}} | {{format}} |
| {{output_2}} | {{destination}} | {{format}} |

---

## External services used

| Service | Purpose | Paid? | Cost per run (est.) |
|---|---|---|---|
| {{service_1}} | {{purpose}} | {{yes/no}} | {{$0.00}} |
| {{service_2}} | {{purpose}} | {{yes/no}} | {{$0.00}} |

**Total estimated cost per run:** {{COST_PER_RUN}}
**Expected runs per month:** {{RUNS_PER_MONTH}}
**Estimated monthly cost:** {{MONTHLY_COST}}

---

## How to run this workflow

### Automatic (normal operation)
{{AUTOMATIC_DESCRIPTION}}

### Manual trigger (ad hoc runs)
1. Go to n8n → Workflows → **{{WORKFLOW_NAME}}**
2. Click **Execute Workflow**
3. {{ANY_MANUAL_STEPS}}
4. Watch the execution in the sidebar
5. Verify output at {{VERIFICATION_LOCATION}}

### Trigger from outside (API/webhook)
```bash
curl -X POST {{WEBHOOK_URL}} \
  -H "X-Webhook-Secret: $WEBHOOK_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"example": "payload"}'
```

---

## How to debug

### If the workflow fails
1. Check the error notification (Slack/Telegram/email — see `NOTIFICATION_CHANNEL` in `.env`)
2. Open n8n → Executions → find the failed run → click into it
3. Look at the node with the red indicator — the error object contains:
   - Node where it failed
   - Input that caused the failure
   - Full API response (if applicable)
4. Check `SECURITY.md` → rotation schedule (are credentials expired?)
5. Check provider dashboards (are spend caps / rate limits hit?)
6. Check the kill switch: is this workflow's row in `workflow_kill_switch` set to `enabled=true`?

### Common error types and fixes
| Error | Likely cause | Fix |
|---|---|---|
| `401 Unauthorized` | API key expired or rotated | Rotate key, update `.env`, restart workflow |
| `429 Too Many Requests` | Rate limit hit | Wait for cooldown, or raise rate limiter threshold |
| `KILL SWITCH ACTIVE` | Kill switch flipped to disabled | Flip back to enabled in database |
| `RATE LIMIT HIT` | Workflow's own rate limiter tripped | Investigate for upstream bug causing runaway |
| `CIRCUIT BREAKER OPEN` | 5+ errors in 5 minutes | Wait for cooldown, investigate underlying API |

---

## Rollback

If a new version breaks production:

1. **Pause the workflow** in n8n (toggle "Active" off)
2. **Flip the kill switch** in the database:
   ```sql
   UPDATE workflow_kill_switch
   SET enabled = false, reason = 'Rollback in progress', disabled_at = NOW()
   WHERE workflow_id = '{{WORKFLOW_ID}}';
   ```
3. **Re-import the previous version** from git:
   ```bash
   git log workflow.json                    # find the last known good commit
   git checkout <commit-hash> -- workflow.json
   ```
4. **Import into n8n** → Workflows → Import from File → select `workflow.json`
5. **Smoke test** with a single known-good input
6. **Re-enable the kill switch**:
   ```sql
   UPDATE workflow_kill_switch SET enabled = true WHERE workflow_id = '{{WORKFLOW_ID}}';
   ```
7. **Re-activate** the workflow in n8n
8. **Post-mortem:** document what went wrong in `/evidence/incidents/{{date}}.md`

---

## SLA

See [SLA.md](./SLA.md) for the full service level agreement if this workflow is delivered to a client.

Default internal SLA:
- **Critical bug (workflow down):** response within 4h, fix within 24h
- **Non-critical bug:** response within 24h, fix within weekly release cycle
- **Feature request:** reviewed monthly

---

## Architecture

See [architecture.mermaid](./architecture.mermaid) for the system diagram.

---

## Security

See [SECURITY.md](./SECURITY.md) for:
- Full credentials inventory
- Key rotation schedule
- Least-privilege scope documentation
- Webhook authentication details

---

## Testing

See [TEST.md](./TEST.md) for:
- Happy path test
- Failure mode tests (minimum 2)
- Kill switch test
- Idempotency test (if applicable)

---

## Handover (for client delivery)

See [HANDOVER.md](./HANDOVER.md) for:
- Credential handover procedure
- Update cadence
- Support escalation path
- Exit clause

---

## Change log

| Version | Date | Changes |
|---|---|---|
| 1.0 | {{DATE}} | Initial version |

---

## Upgrading from v1.x to v2.0

{{REMOVE_SECTION_IF_NO_BREAKING_CHANGES}}

Breaking changes in v2.0:
- {{breaking_change_1}}
- {{breaking_change_2}}

Migration steps:
1. {{migration_step_1}}
2. {{migration_step_2}}
