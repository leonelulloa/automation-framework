# Workflow Audit: Community Signals Collector v2.0.0

**Auditor:** Leonel Ulloa
**Date:** 2026-04-11
**Workflow ID:** wf06-community-signals-collector (n8n ID: `iIdb9vgXHRh4oBA7`)
**PRODUCTION.md version:** 1.0

---

## Verdict

- [ ] ✅ PRODUCTION READY
- [x] ⚠️ CONDITIONALLY READY (docs done, code refactor pending — see REFACTOR.md)
- [ ] ❌ NOT READY

---

## Summary

| Tier | Pass | Refactor | N/A | Notes |
|---|---|---|---|---|
| 🔴 P0 | 3 / 13 | 10 | 0 | Highest Serper consumer — budget hygiene critical |
| 🟡 P1 | 11 / 14 | 3 | 0 | |
| 🟢 P2 | 1 / 3 | 1 | 1 | |

---

## 1. Security

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| S1 | Zero hardcoded secrets | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | REFACTOR.md §1 |
| S2 | Secrets via $env / credentials | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Same as S1 |
| S3 | .env.example exists | P0 | 🌐 ALWAYS | ✅ | [.env.example](./.env.example) — with platform + classification customization |
| S4 | Webhook authentication | P0 | 📌 IF webhook | ⚪ N/A | Schedule only |
| S5 | Least privilege API keys | P1 | 📌 IF scoped APIs | ⚠️ PARTIAL | Serper has no scoping |
| S6 | Secret rotation plan | P1 | 🌐 ALWAYS | ✅ | [SECURITY.md](./SECURITY.md) — with warning about this being highest-consumer |
| S7 | Encryption at rest | P1 | 🌐 ALWAYS | ✅ | Documented |

---

## 2. Reliability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| R1 | Error workflow linked | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | REFACTOR.md §4 |
| R2 | Timeouts on external calls | P0 | 📌 IF HTTP | ⏸️ REFACTOR | REFACTOR.md §3 |
| R3 | Retry configured | P0 | 📌 IF HTTP | ⏸️ REFACTOR | REFACTOR.md §3 |
| R4 | Kill switch implemented | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | REFACTOR.md §2 |
| R5 | Idempotency keys on writes | P1 | 📌 IF writes | ✅ | Unique constraint on `(topic_id, url)` |
| R6 | Dead-letter handling | P1 | 📌 IF batch | ⚠️ PARTIAL | Errors collected but no DLQ table. REFACTOR.md §5 |

---

## 2.5 Cost & Rate Safety

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| C1 | Provider spend cap | P0 | 📌 IF paid API | ⏸️ REFACTOR | Critical for WF6 — highest Serper consumer. REFACTOR.md §6 |
| C2 | Workflow rate limiter | P0 | 📌 IF paid API | ⏸️ REFACTOR | REFACTOR.md §6 |
| C3 | Batch size sanity check | P0 | 📌 IF batch | ⏸️ REFACTOR | REFACTOR.md §7 |
| C4 | Circuit breaker | P1 | 📌 IF expensive | ⏸️ REFACTOR | REFACTOR.md §8 |
| C5 | Spend alerts | P1 | 📌 IF paid API | ⏸️ REFACTOR | REFACTOR.md §6 |
| C6 | Dry-run mode | P2 | 📌 IF paid API | ⏸️ REFACTOR | REFACTOR.md §9 |

---

## 3. Observability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| O1 | Structured logs | P1 | 🌐 ALWAYS | ⏸️ REFACTOR | REFACTOR.md §10 |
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
| D3 | SETUP.md install guide | P0 | 🌐 ALWAYS | ✅ | [SETUP.md](./SETUP.md) — with budget warnings |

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
| T1 | Happy path tested | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Test plan written |
| T2 | Failure modes (min 2) | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | 5 failure modes planned (+ platform drift + classification validation) |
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
| All ⏸️ REFACTOR | Code changes | When Leo says "refactor wf06" | Next session |

---

## Known limitations

- **Twitter/X results are shrinking.** Google has been indexing fewer Twitter posts since the API paywall in 2023. Expect twitter signals to produce fewer results than reddit/quora for most topics.
- **Post classification is regex-based.** Approximate, not exact. Ambiguous posts (neutral discussions that contain the word "how") may be misclassified.
- **No post body content.** Only title + Google snippet. For full post content you'd need to scrape the platforms directly (which has ToS implications).
- **Platform drift:** Google sometimes returns off-platform results for site: queries. Domain filtering catches most but not all.
- **No engagement metrics.** Doesn't capture upvotes, reply counts, or view counts — those aren't in Google SERP data. Would need per-platform APIs for that.

---

## Roadmap items

- [ ] Reddit API integration for engagement metrics (upvotes, comment counts)
- [ ] Semantic classification via embeddings (more accurate than regex)
- [ ] Multi-platform expansion (Hacker News API, Mastodon, Bluesky)
- [ ] Sentiment analysis per post (positive / neutral / negative)
- [ ] Trend detection (posts gaining signals over time)

---

## Sign-off

- **Audited by:** Leonel Ulloa
- **Approved for production:** ⏸️ Pending refactor
- **Date:** 2026-04-11
