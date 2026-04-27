# Security: AI News Monitor

**Version:** 2.0.0
**Last reviewed:** 2026-04-11

---

## Credentials inventory

| Credential | Scope | Storage | Owner | Rotation | Next |
|---|---|---|---|---|---|
| `SERPER_API_KEY` | Google search via Serper (shared with WF3) | `.env` → n8n env | Platform owner | 90 days | 2026-07-11 |
| `SUPABASE_SERVICE_KEY` | Service role on project | `.env` → n8n env | Platform owner | 90 days | 2026-07-11 |
| Notification channel creds | Send to one channel | `.env` → n8n env | Platform owner | On team change | — |

---

## Rotation schedule

Same as WF3:
- Serper: 90 days → regenerate in Serper dashboard, update `.env`, restart n8n
- Supabase: 90 days → generate new secret in Supabase, update `.env`, restart

**Important:** If you share the same Serper key between WF3 and WF4, rotating in one place updates both. That's fine — just make sure `.env` in both workflow folders has the new value.

---

## Least privilege documentation

### SERPER_API_KEY
Same as WF3 — Serper has only one key type. Cannot be scoped further. Protection is via workflow-level budget caps (`SERPER_MONTHLY_BUDGET_QUERIES`).

### SUPABASE_SERVICE_KEY
Service role is minimum — workflow writes to `news_articles` table. Read-only would not suffice.

---

## Spend caps

| Provider | Cap | How enforced |
|---|---|---|
| Serper | Plan tier (2,500 free, then $50/mo Starter) | Workflow-level via `SERPER_MONTHLY_BUDGET_QUERIES=500` |
| Supabase | Free tier ($0/mo) | Supabase dashboard |

**Workflow-level protection:**
- `MAX_QUERIES_PER_RUN=25` — refuses single run over 25 queries (safety above 18 default queries)
- `SERPER_MONTHLY_BUDGET_QUERIES=500` — refuses cumulative runs past 500/month

At default 3 runs/week × 18 queries = 216/month, the 500 cap gives 2.3x headroom.

---

## Access review

| Person | Has access to | Last confirmed |
|---|---|---|
| Platform owner | All credentials | 2026-04-11 |

**Offboarding:** Same as WF3 — remove from Serper, Supabase, rotate credentials, update this document.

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

- **PII:** None — this workflow processes public news article metadata only
- **Data residency:** Supabase region chosen by Client
- **Retention:** Client-controlled — no automatic deletion of `news_articles`
- **Regulatory:** None (public news data)
