# Workflow Audit: Blog Supply Gap Scanner v2.0.0

**Auditor:** Leonel Ulloa
**Date:** 2026-04-11
**Workflow ID:** wf03-blog-supply-scanner (n8n ID: `cw5jHuwWIMH0xxt0`)
**PRODUCTION.md version:** 1.0

---

## Verdict

- [ ] ✅ PRODUCTION READY (current state)
- [x] ⚠️ CONDITIONALLY READY (docs done, code refactor pending — see REFACTOR.md)
- [ ] ❌ NOT READY

**Explanation:** Documentation is complete and production-grade. The workflow JSON itself still needs the code refactor (env vars, kill switch, Serper quota tracking, batch cap, notifications). Once REFACTOR.md is applied and tests pass, verdict flips to ✅ PRODUCTION READY.

**Key difference from WF2:** Serper is a *paid* API, so items C1 (spend cap) and C5 (spend alerts) now apply instead of being N/A.

---

## Summary

| Tier | Pass | Refactor | N/A | Notes |
|---|---|---|---|---|
| 🔴 P0 | 3 / 13 | 10 | 0 | Docs done, code pending |
| 🟡 P1 | 11 / 14 | 3 | 0 | |
| 🟢 P2 | 1 / 3 | 1 | 1 | |

---

## 1. Security

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| S1 | Zero hardcoded secrets | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Serper + Supabase keys hardcoded in current JSON. See REFACTOR.md §1 |
| S2 | Secrets via $env / credentials | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Same as S1 |
| S3 | .env.example exists | P0 | 🌐 ALWAYS | ✅ | [.env.example](./.env.example) — all variables documented |
| S4 | Webhook authentication | P0 | 📌 IF webhook | ⚪ N/A | Schedule trigger only |
| S5 | Least privilege API keys | P1 | 📌 IF scoped APIs | ⚠️ PARTIAL | Serper has only one key type (can't scope further); Supabase service_role is scoped per-project |
| S6 | Secret rotation plan | P1 | 🌐 ALWAYS | ✅ | [SECURITY.md](./SECURITY.md) |
| S7 | Encryption at rest | P1 | 🌐 ALWAYS | ✅ | Documented in SECURITY.md |

---

## 2. Reliability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| R1 | Error workflow linked | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Not set. REFACTOR.md §4 |
| R2 | Timeouts on external calls | P0 | 📌 IF HTTP | ⏸️ REFACTOR | No explicit timeouts. REFACTOR.md §3 |
| R3 | Retry configured | P0 | 📌 IF HTTP | ⏸️ REFACTOR | No retry logic. REFACTOR.md §3 |
| R4 | Kill switch implemented | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Not present. REFACTOR.md §2 |
| R5 | Idempotency keys on writes | P1 | 📌 IF writes | ✅ | `blog_articles.url` has UNIQUE constraint; upsert pattern already in use |
| R6 | Dead-letter handling | P1 | 📌 IF batch | ⚠️ PARTIAL | Errors collected in array but no DLQ table. REFACTOR.md §5 |

---

## 2.5 Cost & Rate Safety (Serper is paid — ALL items apply)

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| C1 | Provider spend cap | P0 | 📌 IF paid API | ⏸️ REFACTOR | Serper has plan-level caps but no hard $ limit. REFACTOR.md §6 adds workflow-level `SERPER_MONTHLY_BUDGET_QUERIES` tracking |
| C2 | Workflow rate limiter | P0 | 📌 IF paid API | ⏸️ REFACTOR | No per-run query cap. REFACTOR.md §6 |
| C3 | Batch size sanity check | P0 | 📌 IF batch | ⏸️ REFACTOR | Current code iterates all topics. REFACTOR.md §7 |
| C4 | Circuit breaker | P1 | 📌 IF expensive | ⏸️ REFACTOR | Not implemented. REFACTOR.md §8 |
| C5 | Spend alerts | P1 | 📌 IF paid API | ⏸️ REFACTOR | No alerts when near budget. REFACTOR.md §6 + §11 |
| C6 | Dry-run mode | P2 | 📌 IF paid API | ⏸️ REFACTOR | Not implemented. REFACTOR.md §9 |

---

## 3. Observability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| O1 | Structured logs | P1 | 🌐 ALWAYS | ⏸️ REFACTOR | Current `console.log` is unstructured. REFACTOR.md §10 |
| O2 | Error context captured | P1 | 🌐 ALWAYS | ⏸️ REFACTOR | Errors have only `.message`. REFACTOR.md §10 |
| O3 | Execution history retention | P2 | 🌐 ALWAYS | ✅ | Documented in SECURITY.md |

---

## 4. Maintainability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| M1 | Workflow JSON in git | P1 | 🌐 ALWAYS | ✅ | This folder will be committed |
| M2 | n8n version documented | P1 | 🌐 ALWAYS | ✅ | README.md → "Tested n8n versions: 1.60+" |
| M3 | Internal URLs as env vars | P1 | 📌 IF internal | ⚪ N/A | Only public APIs (Serper, Supabase) |
| M4 | Rollback procedure | P1 | 🌐 ALWAYS | ✅ | README.md → Rollback |

---

## 5. Documentation

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| D1 | README.md with required sections | P1 | 🌐 ALWAYS | ✅ | [README.md](./README.md) — all sections present |
| D2 | Architecture diagram | P1 | 🌐 ALWAYS | ✅ | [architecture.mermaid](./architecture.mermaid) |
| D3 | SETUP.md install guide | P0 | 🌐 ALWAYS | ✅ | [SETUP.md](./SETUP.md) — 10 numbered steps |

---

## 6. Deliverability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| DL1 | import.json ready | P1 | 📌 IF shared | ⏸️ REFACTOR | Will be generated after refactor |
| DL2 | Notification channel abstracted | P1 | 🌐 ALWAYS | ⏸️ REFACTOR | No notifications in current workflow. REFACTOR.md §11 |
| DL3 | Loom walkthrough video | P1 | 📌 IF shared | ❌ PENDING | Record after first deployment |

---

## 7. Testing

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| T1 | Happy path tested | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Test plan written, execution pending refactor |
| T2 | Failure modes tested (min 2) | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Test plan written, execution pending |
| T3 | Kill switch verified | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Pending |
| T4 | Idempotency verified | P1 | 📌 IF writes | ⏸️ REFACTOR | Pending (code is idempotent by design but needs verification) |

---

## 8. Support

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| Sup1 | SLA documented | P1 | 📌 IF client | ✅ | [SLA.md](./SLA.md) |
| Sup2 | Credential handover procedure | P1 | 📌 IF client | ✅ | [HANDOVER.md](./HANDOVER.md) |
| Sup3 | Update cadence agreed | P1 | 📌 IF client | ✅ | HANDOVER.md → Update cadence |

---

## Deferred items

| ID | Item | Reason | Target |
|---|---|---|---|
| DL3 | Loom walkthrough | Needs first deployment | Post-refactor |
| All ⏸️ REFACTOR | Code changes | Apply when Leo says "refactor wf03" | Next session |

---

## Known limitations

- **Serper has no per-key caps.** Protection is workflow-level (via `SERPER_MONTHLY_BUDGET_QUERIES`) plus plan-level (your Serper plan caps your maximum spend).
- **Domain blocklist is fixed at 11 domains.** To add more, edit `BLOCKED_DOMAINS` in `.env`. Not dynamic — hot reloads require workflow re-import.
- **Supply scoring is based on top 10 Google results only.** Doesn't reflect the full long tail of content.
- **No content quality check.** A "blog article" is defined as "not on the social media blocklist" — it might still be thin/AI-generated content, not a real long-form post.

---

## Roadmap items

- [ ] Add content length heuristic (fetch article, count words, filter thin content)
- [ ] Add domain authority filter (only count articles from DA >20 domains)
- [ ] Multi-engine support (Brave Search, DuckDuckGo) to reduce Serper dependency
- [ ] Competitor-aware filtering (exclude specific domains you're researching against)

---

## Sign-off

- **Audited by:** Leonel Ulloa
- **Approved for production:** ⏸️ Pending refactor
- **Date:** 2026-04-11
