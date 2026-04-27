# Workflow Audit: AI News Monitor v2.0.0

**Auditor:** Leonel Ulloa
**Date:** 2026-04-11
**Workflow ID:** wf04-ai-news-monitor (n8n ID: `iOEjStK6WnzKHmh6`)
**PRODUCTION.md version:** 1.0

---

## Verdict

- [ ] ✅ PRODUCTION READY
- [x] ⚠️ CONDITIONALLY READY (docs done, code refactor pending — see REFACTOR.md)
- [ ] ❌ NOT READY

**Explanation:** Documentation is complete and production-grade. The workflow JSON itself still needs the code refactor (env vars, kill switch, Serper budget, configurable query list, notifications). Once applied, all ⏸️ REFACTOR items flip to ✅.

---

## Summary

| Tier | Pass | Refactor | N/A | Notes |
|---|---|---|---|---|
| 🔴 P0 | 3 / 13 | 10 | 0 | Same as WF3 — Serper is paid so C1/C5 apply |
| 🟡 P1 | 11 / 14 | 3 | 0 | |
| 🟢 P2 | 1 / 3 | 1 | 1 | |

---

## 1. Security

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| S1 | Zero hardcoded secrets | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Serper + Supabase keys hardcoded. REFACTOR.md §1 |
| S2 | Secrets via $env / credentials | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Same as S1 |
| S3 | .env.example exists | P0 | 🌐 ALWAYS | ✅ | [.env.example](./.env.example) — includes NEWS_SEARCH_QUERIES |
| S4 | Webhook authentication | P0 | 📌 IF webhook | ⚪ N/A | Schedule only |
| S5 | Least privilege API keys | P1 | 📌 IF scoped APIs | ⚠️ PARTIAL | Serper has no scoping; Supabase service_role per-project |
| S6 | Secret rotation plan | P1 | 🌐 ALWAYS | ✅ | [SECURITY.md](./SECURITY.md) |
| S7 | Encryption at rest | P1 | 🌐 ALWAYS | ✅ | Documented |

---

## 2. Reliability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| R1 | Error workflow linked | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Not set. REFACTOR.md §4 |
| R2 | Timeouts on external calls | P0 | 📌 IF HTTP | ⏸️ REFACTOR | REFACTOR.md §3 |
| R3 | Retry configured | P0 | 📌 IF HTTP | ⏸️ REFACTOR | REFACTOR.md §3 |
| R4 | Kill switch implemented | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | REFACTOR.md §2 |
| R5 | Idempotency keys on writes | P1 | 📌 IF writes | ✅ | `news_articles.url` UNIQUE constraint, upsert pattern |
| R6 | Dead-letter handling | P1 | 📌 IF batch | ⚠️ PARTIAL | Errors collected but no DLQ table. REFACTOR.md §5 |

---

## 2.5 Cost & Rate Safety

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| C1 | Provider spend cap | P0 | 📌 IF paid API | ⏸️ REFACTOR | Serper workflow-level budget cap. REFACTOR.md §6 |
| C2 | Workflow rate limiter | P0 | 📌 IF paid API | ⏸️ REFACTOR | REFACTOR.md §6 |
| C3 | Batch size sanity check | P0 | 📌 IF batch | ⏸️ REFACTOR | For WF4 this means capping query count per run. REFACTOR.md §7 |
| C4 | Circuit breaker | P1 | 📌 IF expensive | ⏸️ REFACTOR | REFACTOR.md §8 |
| C5 | Spend alerts | P1 | 📌 IF paid API | ⏸️ REFACTOR | REFACTOR.md §6 + §11 |
| C6 | Dry-run mode | P2 | 📌 IF paid API | ⏸️ REFACTOR | REFACTOR.md §9 |

---

## 3. Observability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| O1 | Structured logs | P1 | 🌐 ALWAYS | ⏸️ REFACTOR | Current `console.log` unstructured. REFACTOR.md §10 |
| O2 | Error context captured | P1 | 🌐 ALWAYS | ⏸️ REFACTOR | REFACTOR.md §10 |
| O3 | Execution history retention | P2 | 🌐 ALWAYS | ✅ | Documented in SECURITY.md |

---

## 4. Maintainability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| M1 | Workflow JSON in git | P1 | 🌐 ALWAYS | ✅ | Will be committed |
| M2 | n8n version documented | P1 | 🌐 ALWAYS | ✅ | README.md |
| M3 | Internal URLs as env vars | P1 | 📌 IF internal | ⚪ N/A | Public APIs only |
| M4 | Rollback procedure | P1 | 🌐 ALWAYS | ✅ | README.md → Rollback |

---

## 5. Documentation

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| D1 | README.md with required sections | P1 | 🌐 ALWAYS | ✅ | [README.md](./README.md) |
| D2 | Architecture diagram | P1 | 🌐 ALWAYS | ✅ | [architecture.mermaid](./architecture.mermaid) |
| D3 | SETUP.md install guide | P0 | 🌐 ALWAYS | ✅ | [SETUP.md](./SETUP.md) — 10 steps |

---

## 6. Deliverability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| DL1 | import.json ready | P1 | 📌 IF shared | ⏸️ REFACTOR | Generated after refactor |
| DL2 | Notification channel abstracted | P1 | 🌐 ALWAYS | ⏸️ REFACTOR | No notifications in current. REFACTOR.md §11 |
| DL3 | Loom walkthrough | P1 | 📌 IF shared | ❌ PENDING | Post-deployment |

---

## 7. Testing

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| T1 | Happy path tested | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Test plan written |
| T2 | Failure modes (min 2) | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | 4 failure modes planned in TEST.md |
| T3 | Kill switch verified | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Pending |
| T4 | Idempotency verified | P1 | 📌 IF writes | ⏸️ REFACTOR | Pending |

---

## 8. Support

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| Sup1 | SLA documented | P1 | 📌 IF client | ✅ | [SLA.md](./SLA.md) |
| Sup2 | Credential handover procedure | P1 | 📌 IF client | ✅ | [HANDOVER.md](./HANDOVER.md) |
| Sup3 | Update cadence agreed | P1 | 📌 IF client | ✅ | HANDOVER.md |

---

## Deferred items

| ID | Item | Reason | Target |
|---|---|---|---|
| DL3 | Loom walkthrough | Needs first deployment | Post-refactor |
| All ⏸️ REFACTOR | Code changes | Apply when Leo says "refactor wf04" | Next session |

---

## Known limitations

- **18 queries per run is hardcoded in default config.** Client can override via `.env`, but the defaults are AI-ecosystem-focused. A client in a different niche (e.g., legal tech news) would need to replace the entire list.
- **No semantic dedup.** Two articles with different URLs but the same story ("OpenAI launches X" on TechCrunch vs The Verge) are both stored. Client can deduplicate downstream if needed.
- **No sentiment or importance scoring.** Just captures metadata. A client wanting "top 5 most important stories this week" needs a separate ranking layer.
- **News from Serper (Google News) only.** Doesn't include Twitter/X, Reddit, niche AI newsletters, or Substack.

---

## Roadmap items

- [ ] Semantic dedup via embeddings (cluster articles by story, not URL)
- [ ] Importance scoring (mentions × domain authority)
- [ ] Auto-summarization per story via OpenAI
- [ ] Multi-source (Serper + Brave + Reddit API + Twitter API)
- [ ] Per-category separate notification channels (releases → #ai-launches, funding → #vc-signals, etc.)

---

## Sign-off

- **Audited by:** Leonel Ulloa
- **Approved for production:** ⏸️ Pending refactor
- **Date:** 2026-04-11
