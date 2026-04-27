# Security: Question Demand Collector

**Version:** 2.0.0
**Last reviewed:** 2026-04-11

---

## Credentials inventory

| Credential | Scope | Storage | Owner | Rotation | Next |
|---|---|---|---|---|---|
| `SERPER_API_KEY` | Google search via Serper | `.env` → n8n env | Platform owner | 90 days | 2026-07-11 |
| `STACK_EXCHANGE_KEY` (optional) | Authenticated SE API access | `.env` → n8n env | Platform owner | 180 days | 2026-10-11 |
| `SUPABASE_SERVICE_KEY` | Service role on project | `.env` → n8n env | Platform owner | 90 days | 2026-07-11 |
| Notification channel creds | Send to one channel | `.env` → n8n env | Platform owner | On team change | — |

---

## Rotation schedule

Same as WF3 (Serper, Supabase). Stack Exchange key (if used) rotates every 180 days.

**Stack Exchange without a key:** The workflow works unauthenticated for typical usage (20 topics × 3 sites × 5 questions = 300 SE requests per run, well under 10K/day). Adding a key only matters if you scale beyond this.

---

## Least privilege documentation

### SERPER_API_KEY
Same as WF3/WF4. Workflow-level budget cap (`SERPER_MONTHLY_BUDGET_QUERIES`) is the protection.

### STACK_EXCHANGE_KEY (if used)
- **Scope:** Read-only access to public Stack Exchange questions
- **What it CAN do:** Increase rate limits from 30/sec unauth to higher
- **What it CANNOT do:** Write or modify content
- **Why optional:** Our usage stays within unauth limits

### SUPABASE_SERVICE_KEY
Service role is minimum — writes to `forum_questions` and `topic_weekly_stats`.

---

## Spend caps

| Provider | Cap | How enforced |
|---|---|---|
| Serper | Plan tier + workflow-level budget | `SERPER_MONTHLY_BUDGET_QUERIES=2500` |
| Stack Exchange | Free (30 req/sec unauth) | `SE_RATE_LIMIT_PER_SEC=5` throttle in workflow |
| Supabase | Free tier | Dashboard |

**Workflow-level protection:**
- Serper: monthly budget tracker (same as WF3)
- Stack Exchange: per-second rate limiter (client-side delay between calls)

---

## Stack Exchange throttling handling

If the workflow receives a 503 or 429 from SE:
1. Log the throttle event
2. Wait `backoff_seconds` (SE returns this in the response header; default 60s if not present)
3. Retry the same request
4. If throttled twice in a row, trip the circuit breaker and alert

This is implemented in the refactored `httpWithRetry` helper — see REFACTOR.md §3.

---

## Access review

| Person | Has access | Last confirmed |
|---|---|---|
| Platform owner | All credentials | 2026-04-11 |

---

## Rotation log

| Date | Credential | Rotated by | Reason | Verified |
|---|---|---|---|---|
| 2026-04-11 | All | Leonel Ulloa | Initial productization | ✅ |

---

## Incident history

| Date | Incident | Impact | Fix | Status |
|---|---|---|---|---|
| — | None | — | — | — |

---

## Compliance notes

- **PII:** None — processes public forum questions only
- **Data residency:** Supabase region chosen by Client
- **Retention:** Client-controlled
- **Regulatory:** None (public data)
