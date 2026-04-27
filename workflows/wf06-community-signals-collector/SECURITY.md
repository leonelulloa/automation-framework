# Security: Community Signals Collector

**Version:** 2.0.0
**Last reviewed:** 2026-04-11

---

## Credentials inventory

| Credential | Scope | Storage | Owner | Rotation | Next |
|---|---|---|---|---|---|
| `SERPER_API_KEY` | Google search via Serper (shared across L1 collectors) | `.env` → n8n env | Platform owner | 90 days | 2026-07-11 |
| `SUPABASE_SERVICE_KEY` | Service role on project | `.env` → n8n env | Platform owner | 90 days | 2026-07-11 |
| Notification creds | Send to one channel | `.env` → n8n env | Platform owner | On team change | — |

---

## Rotation schedule

Same as WF3/WF4/WF5.

**Important:** This workflow consumes more Serper queries than any other L1 collector (3 per topic). If the Serper key leaks and an attacker uses it, this is the fastest path to draining your plan budget. Prioritize key rotation.

---

## Least privilege documentation

Same as WF3/WF4/WF5 — Serper has only one key type. Workflow-level budget cap (`SERPER_MONTHLY_BUDGET_QUERIES`) is the primary protection.

---

## Spend caps

| Provider | Cap | How enforced |
|---|---|---|
| Serper | Plan tier + workflow-level budget | Shared `SERPER_MONTHLY_BUDGET_QUERIES` across all L1 collectors |
| Supabase | Free tier | Dashboard |

**Workflow-level protection:**
- `MAX_QUERIES_PER_RUN=150` — refuses runs that would exceed this (3 platforms × 50 topics default)
- `SERPER_MONTHLY_BUDGET_QUERIES=2500` — monthly cap tracked in `rate_limit_log`
- Alert fires at 80% of budget

**Why this workflow matters most:** It has the highest per-run query count of all L1 collectors:

| Workflow | Queries/run |
|---|---|
| WF2 YouTube Scanner | 0 Serper (uses YouTube API instead) |
| WF3 Blog Supply | N topics × 1 |
| WF4 AI News Monitor | 18 (fixed) |
| WF5 Question Demand | N topics × 1 |
| **WF6 Community Signals** | **N topics × 3** ⚠️ |

Track total Serper consumption across all these workflows to avoid surprise billing.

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

- **PII:** None — processes public Reddit/Twitter/Quora post metadata only
- **Data residency:** Supabase region chosen by Client
- **Retention:** Client-controlled
- **Regulatory:** None (public data)

**Platform ToS notes:**
- Reading public posts via Google search index is within all three platforms' public data policies (they allow Google to index)
- This workflow does NOT scrape the platforms directly — it reads Google SERP results only
- Storing URLs, titles, and snippets is fact-based and does not violate their ToS
- If you build analytics on top of the data, some platforms (e.g., Twitter/X) have stricter redistribution terms — consult their current ToS if you publish derivative works
