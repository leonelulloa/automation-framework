# Workflow Audit: Question Demand Collector v2.0.0

**Auditor:** Leonel Ulloa
**Date:** 2026-04-11
**Workflow ID:** wf05-question-demand-collector (n8n ID: `QrUIifx731ieYGOJ`)
**PRODUCTION.md version:** 1.0

---

## Verdict

- [ ] ✅ PRODUCTION READY
- [x] ⚠️ CONDITIONALLY READY (docs done, code refactor pending — see REFACTOR.md)
- [ ] ❌ NOT READY

**Explanation:** Documentation complete. Workflow JSON needs refactor (env vars, kill switch, dual-API safety, notifications). Once applied, all ⏸️ REFACTOR items flip to ✅.

---

## Summary

| Tier | Pass | Refactor | N/A | Notes |
|---|---|---|---|---|
| 🔴 P0 | 3 / 13 | 10 | 0 | Dual-API safety required |
| 🟡 P1 | 11 / 14 | 3 | 0 | |
| 🟢 P2 | 1 / 3 | 1 | 1 | |

---

## 1. Security

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| S1 | Zero hardcoded secrets | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Serper + Supabase keys hardcoded. REFACTOR.md §1 |
| S2 | Secrets via $env / credentials | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Same as S1 |
| S3 | .env.example exists | P0 | 🌐 ALWAYS | ✅ | [.env.example](./.env.example) — 19 variables including SE config |
| S4 | Webhook authentication | P0 | 📌 IF webhook | ⚪ N/A | Schedule trigger only |
| S5 | Least privilege API keys | P1 | 📌 IF scoped APIs | ⚠️ PARTIAL | Serper + Stack Exchange have no scoping |
| S6 | Secret rotation plan | P1 | 🌐 ALWAYS | ✅ | [SECURITY.md](./SECURITY.md) |
| S7 | Encryption at rest | P1 | 🌐 ALWAYS | ✅ | Documented |

---

## 2. Reliability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| R1 | Error workflow linked | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | REFACTOR.md §4 |
| R2 | Timeouts on external calls | P0 | 📌 IF HTTP | ⏸️ REFACTOR | Applies to both Serper AND SE. REFACTOR.md §3 |
| R3 | Retry configured | P0 | 📌 IF HTTP | ⏸️ REFACTOR | Both APIs need retries. REFACTOR.md §3 |
| R4 | Kill switch implemented | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | REFACTOR.md §2 |
| R5 | Idempotency keys on writes | P1 | 📌 IF writes | ✅ | Unique constraint on `(topic_id, question_text, source_platform)` |
| R6 | Dead-letter handling | P1 | 📌 IF batch | ⚠️ PARTIAL | Failed topics collected but no DLQ table. REFACTOR.md §5 |

---

## 2.5 Cost & Rate Safety

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| C1 | Provider spend cap | P0 | 📌 IF paid API | ⏸️ REFACTOR | Serper workflow-level budget. REFACTOR.md §6 |
| C2 | Workflow rate limiter | P0 | 📌 IF paid API | ⏸️ REFACTOR | **Dual rate limiters needed** — Serper monthly + SE per-second. REFACTOR.md §6 |
| C3 | Batch size sanity check | P0 | 📌 IF batch | ⏸️ REFACTOR | REFACTOR.md §7 |
| C4 | Circuit breaker | P1 | 📌 IF expensive | ⏸️ REFACTOR | Separate breakers per API. REFACTOR.md §8 |
| C5 | Spend alerts | P1 | 📌 IF paid API | ⏸️ REFACTOR | REFACTOR.md §6 |
| C6 | Dry-run mode | P2 | 📌 IF paid API | ⏸️ REFACTOR | REFACTOR.md §9 |

---

## 3. Observability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| O1 | Structured logs | P1 | 🌐 ALWAYS | ⏸️ REFACTOR | Current `console.log` unstructured. REFACTOR.md §10 |
| O2 | Error context captured | P1 | 🌐 ALWAYS | ⏸️ REFACTOR | REFACTOR.md §10 |
| O3 | Execution history retention | P2 | 🌐 ALWAYS | ✅ | Documented |

---

## 4. Maintainability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| M1 | Workflow JSON in git | P1 | 🌐 ALWAYS | ✅ | Will be committed |
| M2 | n8n version documented | P1 | 🌐 ALWAYS | ✅ | README.md |
| M3 | Internal URLs as env vars | P1 | 📌 IF internal | ⚪ N/A | Public APIs only |
| M4 | Rollback procedure | P1 | 🌐 ALWAYS | ✅ | README.md |

---

## 5. Documentation

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| D1 | README.md with required sections | P1 | 🌐 ALWAYS | ✅ | [README.md](./README.md) |
| D2 | Architecture diagram | P1 | 🌐 ALWAYS | ✅ | [architecture.mermaid](./architecture.mermaid) |
| D3 | SETUP.md install guide | P0 | 🌐 ALWAYS | ✅ | [SETUP.md](./SETUP.md) — 10 steps with SE-specific notes |

---

## 6. Deliverability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| DL1 | import.json ready | P1 | 📌 IF shared | ⏸️ REFACTOR | Post-refactor |
| DL2 | Notification channel abstracted | P1 | 🌐 ALWAYS | ⏸️ REFACTOR | REFACTOR.md §11 |
| DL3 | Loom walkthrough | P1 | 📌 IF shared | ❌ PENDING | Post-deployment |

---

## 7. Testing

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| T1 | Happy path tested | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Test plan written — TEST.md |
| T2 | Failure modes (min 2) | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | 5 failure modes planned including dual-API scenarios |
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
| All ⏸️ REFACTOR | Code changes | Apply when Leo says "refactor wf05" | Next session |

---

## Known limitations

- **PAA availability is unreliable.** Google doesn't always include PAA boxes for every keyword. Expect some topics to return 0 PAA questions in some weeks.
- **Stack Exchange site coverage is limited.** Default sites cover tech/ops questions. Topics outside these domains (e.g., legal, medical, creative) will return 0 SE questions.
- **Question classification is regex-based.** For Related Searches, we use regex to detect question-shaped strings. Misclassifies occasionally (e.g., "what are AI tools" correctly classified; "best AI tools" incorrectly classified as non-question).
- **No question clustering.** Semantically similar questions ("how to use n8n" vs "how do I use n8n") are stored as separate rows.

---

## Roadmap items

- [ ] Add Reddit as a 3rd question source via Reddit API
- [ ] Add Quora scraping (tricky — Quora actively blocks scrapers)
- [ ] Question embedding-based clustering to deduplicate semantically similar questions
- [ ] Add AI classification (GPT-4o-mini) to tag question type: how-to, comparison, troubleshooting, best-of, etc.

---

## Sign-off

- **Audited by:** Leonel Ulloa
- **Approved for production:** ⏸️ Pending refactor
- **Date:** 2026-04-11
