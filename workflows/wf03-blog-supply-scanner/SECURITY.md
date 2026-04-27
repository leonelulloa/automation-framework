# Security: Blog Supply Gap Scanner

**Version:** 2.0.0
**Last reviewed:** 2026-04-11

---

## Credentials inventory

| Credential | Scope | Storage | Owner | Rotation | Next rotation |
|---|---|---|---|---|---|
| `SERPER_API_KEY` | Search queries only | `.env` → n8n env | Platform owner | 90 days | 2026-07-11 |
| `SUPABASE_SERVICE_KEY` | Full service_role on project | `.env` → n8n env | Platform owner | 90 days | 2026-07-11 |
| `SLACK_WEBHOOK_URL` / equivalents | Send messages to one channel | `.env` → n8n env | Platform owner | On team change | — |

---

## Rotation schedule

| Credential | Cadence | Procedure |
|---|---|---|
| Serper API key | Every 90 days | Serper dashboard → Settings → Regenerate key → update `.env` → restart n8n |
| Supabase service_role | Every 90 days | Supabase dashboard → Settings → API → Generate new secret → update `.env` → restart n8n |

**Why 90 days for Serper:** Serper's key controls access to paid queries. Shorter rotation cadence limits blast radius if the key leaks.

---

## Least privilege documentation

### SERPER_API_KEY
- **Scope:** Search queries on the Serper account (only action supported by key)
- **What it CAN do:** Execute Google searches via Serper API, consume credits from your plan
- **What it CANNOT do:** Change billing, access account settings, cancel the plan
- **Why this scope:** Serper issues only one type of key. It's the narrowest Serper supports.
- **Extra protection:** Set the SERPER_MONTHLY_BUDGET_QUERIES env var so the workflow refuses to proceed past a documented monthly limit — cheaper than relying on plan caps alone.

### SUPABASE_SERVICE_KEY
Same as WF2 — service role is minimum because the workflow reads `topics` and writes `blog_articles` + `topic_weekly_stats`.

---

## Spend caps

| Provider | Hard cap | How enforced | Evidence |
|---|---|---|---|
| Serper API | 2,500 queries/month (free tier) OR plan tier | Plan-level (Serper does not support per-key caps) | Screenshot in `evidence/spend-caps/serper.png` |
| Supabase | Free tier ($0/mo) | Supabase dashboard | Screenshot in `evidence/spend-caps/supabase.png` |

**Workflow-level protection (additional layer):**
- `MAX_QUERIES_PER_RUN=50` — workflow refuses to exceed this in a single run
- `SERPER_MONTHLY_BUDGET_QUERIES=2500` — workflow tracks cumulative queries via `rate_limit_log` table and refuses past this monthly total

This means even if someone triggers the workflow manually 100 times in an hour, it cannot exceed the monthly budget. The safety net is in your workflow code, not just Serper's dashboard.

---

## Access review

| Person / Role | Has access to | Last confirmed |
|---|---|---|
| Platform owner | All credentials | 2026-04-11 |

**Offboarding procedure:**
1. Remove from Serper account team (if applicable)
2. Remove from Supabase team
3. Rotate all credentials within 24h
4. Update this document's Rotation log

---

## Rotation log

| Date | Credential | Rotated by | Reason | Verified working |
|---|---|---|---|---|
| 2026-04-11 | All | Leonel Ulloa | Initial productization | ✅ |

---

## Incident history

| Date | Incident | Impact | Fix | Status |
|---|---|---|---|---|
| — | None | — | — | — |

---

## Compliance notes

- **PII handling:** None — scanner processes only public search results (URLs, titles, snippets)
- **Data residency:** Supabase region chosen by Client
- **Retention policy:** No automatic deletion — Client decides how long to keep `blog_articles` records
- **Regulatory scope:** None (public data)
