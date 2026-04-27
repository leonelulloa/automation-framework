# Cost Estimate: {{WORKFLOW_NAME}}

**Version:** {{VERSION}}
**Last updated:** {{DATE}}
**Estimated by:** {{YOUR_NAME}}

---

## Volume assumptions

| Metric | Value | Source |
|---|---|---|
| Items processed per day | {{N}} | Client stated / estimated |
| Items processed per month | {{N × 30}} | Calculated |
| Peak day estimate | {{PEAK}} | Client stated / 2x average |
| Growth rate | {{X%/month}} | Client estimate |

---

## Cost per execution breakdown

### n8n execution cost

| Plan | Included/month | Overage | Monthly cost at {{VOLUME}} |
|---|---|---|---|
| Self-hosted Community | Unlimited | $0 | **$0** |
| Cloud Starter (€20/mo) | 2,500 | €0.008/exec | **€{{CALC}}** |
| Cloud Pro (€50/mo) | 10,000 | €0.005/exec | **€{{CALC}}** |

### AI model cost (if applicable)

| Model | Input tokens/item | Output tokens/item | Cost/item | Monthly cost |
|---|---|---|---|---|
| {{MODEL_1}} | {{N}} | {{N}} | **${{X.XXXX}}** | **${{X.XX}}** |
| {{MODEL_2}} | {{N}} | {{N}} | **${{X.XXXX}}** | **${{X.XX}}** |

**Recommended model:** {{MODEL}} — because {{REASON}}

### External service costs

| Service | What it does | Free tier limit | Plan needed | Monthly cost |
|---|---|---|---|---|
| {{SERVICE_1}} | {{purpose}} | {{limit}} | {{plan}} | **${{X}}** |
| {{SERVICE_2}} | {{purpose}} | {{limit}} | {{plan}} | **${{X}}** |
| {{SERVICE_3}} | {{purpose}} | {{limit}} | {{plan}} | **${{X}}** |

---

## Total monthly cost — scenarios

### Scenario A: Budget (self-hosted + cheapest options)

| Item | Monthly cost | Per item cost |
|---|---|---|
| n8n | $0 | $0 |
| {{SERVICE_1}} | ${{X}} | ${{X/volume}} |
| {{SERVICE_2}} | ${{X}} | ${{X/volume}} |
| {{AI_MODEL}} | ${{X}} | ${{X/volume}} |
| **TOTAL** | **${{TOTAL}}** | **${{PER_ITEM}}** |

### Scenario B: Standard (n8n Cloud + recommended options)

| Item | Monthly cost | Per item cost |
|---|---|---|
| n8n Cloud Pro | ${{X}} | ${{X/volume}} |
| {{SERVICE_1}} | ${{X}} | ${{X/volume}} |
| {{SERVICE_2}} | ${{X}} | ${{X/volume}} |
| {{AI_MODEL}} | ${{X}} | ${{X/volume}} |
| **TOTAL** | **${{TOTAL}}** | **${{PER_ITEM}}** |

---

## Comparison: current manual process

| Metric | Manual | Automated | Savings |
|---|---|---|---|
| Time per item | {{X}} minutes | {{Y}} seconds | {{Z}}% faster |
| Hours per month | {{H}} hours | {{M}} minutes | {{H - M/60}} hours saved |
| Labor cost/month | ${{LABOR}} | $0 (automated) | ${{LABOR}} saved |
| Error rate | {{X}}% | {{Y}}% | {{X-Y}}% reduction |
| Response time | {{X}} hours | {{Y}} minutes | {{Z}}x faster |

### Monthly savings

```
Manual cost:           ${{MANUAL_TOTAL}}
Automation cost:       ${{AUTO_TOTAL}}
Net savings:           ${{SAVINGS}}/month ({{PERCENT}}% reduction)
Annual savings:        ${{SAVINGS × 12}}
ROI payback:           {{PAYBACK}} months
```

---

## Cost scaling — what happens as volume grows

| Volume | AI cost | Services | n8n | **Total/month** | **Per item** |
|---|---|---|---|---|---|
| 500/month | ${{X}} | ${{X}} | ${{X}} | **${{T}}** | **${{P}}** |
| 1,000/month | ${{X}} | ${{X}} | ${{X}} | **${{T}}** | **${{P}}** |
| 3,000/month | ${{X}} | ${{X}} | ${{X}} | **${{T}}** | **${{P}}** |
| 10,000/month | ${{X}} | ${{X}} | ${{X}} | **${{T}}** | **${{P}}** |
| 50,000/month | ${{X}} | ${{X}} | ${{X}} | **${{T}}** | **${{P}}** |

**At what volume does the next plan tier kick in?**
- n8n Cloud Starter → Pro: at {{N}} executions/month
- {{SERVICE}}: at {{N}} items/month
- AI model budget alert: at ${{X}}/month

---

## Cost safety measures built into the workflow

| Protection | What it prevents | Monthly cap |
|---|---|---|
| Provider spend cap | API bill runaway | ${{X}}/month hard limit |
| Workflow rate limiter | Execution burst | {{N}} calls per {{window}} |
| Circuit breaker | Wasted calls on broken API | Stops after {{N}} errors |
| Batch size sanity | Processing anomaly | Max {{N}} items per run |

---

## What's NOT included in this estimate

- Client's own infrastructure costs (servers, domains, SSL)
- One-time setup fee (see proposal for build cost)
- Custom modifications after delivery
- Support beyond the SLA (see SLA.md)
- Third-party price increases after estimate date

---

## Price sources (verify before presenting to client)

| Service | Pricing page | Last verified |
|---|---|---|
| n8n Cloud | https://n8n.io/pricing | {{DATE}} |
| OpenAI | https://openai.com/api/pricing | {{DATE}} |
| Anthropic | https://www.anthropic.com/pricing | {{DATE}} |
| {{SERVICE}} | {{URL}} | {{DATE}} |

**Always re-check pricing before presenting to a new client.** API prices change frequently. This estimate is valid as of {{DATE}}.
