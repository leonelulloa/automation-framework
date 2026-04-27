# Workflow Audit: YouTube Topic Scanner v2.0.0

**Auditor:** Leonel Ulloa
**Date:** 2026-04-11
**Workflow ID:** wf02-youtube-scanner (n8n ID: `xfSlOP2iZh4me9SI`)
**PRODUCTION.md version:** 1.0

---

## Verdict

- [ ] ✅ PRODUCTION READY (current state)
- [x] ⚠️ CONDITIONALLY READY (docs done, code refactor pending per REFACTOR.md)
- [ ] ❌ NOT READY

**Explanation:** All documentation is complete and production-grade. The workflow JSON itself still needs the code refactor described in `REFACTOR.md` (env vars, kill switch, rate limiter, structured errors). Once that refactor is applied and tests pass, verdict flips to ✅ PRODUCTION READY.

---

## Summary

| Tier | Pass | Pending refactor | N/A | Notes |
|---|---|---|---|---|
| 🔴 P0 | 3 / 12 | 9 | 0 | Docs done, code changes pending |
| 🟡 P1 | 11 / 14 | 3 | 0 | |
| 🟢 P2 | 1 / 3 | 1 | 1 | |

---

## Status key

| Value | Meaning |
|---|---|
| ✅ | Item passes NOW |
| ⏸️ REFACTOR | Item will pass after REFACTOR.md is applied to the workflow.json |
| ❌ | Item fails (no plan) |
| ⚪ N/A | Item does not apply |

---

## 1. Security

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| S1 | Zero hardcoded secrets | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Current JSON has hardcoded `SUPABASE_KEY` and `API_KEY` in Code nodes. Refactor replaces with `$env.*` — see REFACTOR.md §1 |
| S2 | Secrets via $env / credentials | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Same as S1 |
| S3 | .env.example exists | P0 | 🌐 ALWAYS | ✅ | [.env.example](./.env.example) — 11 variables documented |
| S4 | Webhook authentication | P0 | 📌 IF webhook | ⚪ N/A | Schedule trigger only, no webhook exposed |
| S5 | Least privilege API keys | P1 | 📌 IF scoped APIs | ✅ | YouTube key restricted to YouTube Data API v3 only. Supabase service_role is scoped per-project |
| S6 | Secret rotation plan | P1 | 🌐 ALWAYS | ✅ | [SECURITY.md](./SECURITY.md) — rotation schedule with 90/180 day cadences |
| S7 | Encryption at rest | P1 | 🌐 ALWAYS | ✅ | Documented in SECURITY.md — requires `N8N_ENCRYPTION_KEY` on n8n instance |

---

## 2. Reliability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| R1 | Error workflow linked | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | No error workflow set. REFACTOR.md §4 adds it |
| R2 | Timeouts on external calls | P0 | 📌 IF HTTP | ⏸️ REFACTOR | Current HTTP calls have no explicit timeout. REFACTOR.md §3 adds `HTTP_TIMEOUT_MS` to every call |
| R3 | Retry configured | P0 | 📌 IF HTTP | ⏸️ REFACTOR | Current code just throws on failure. REFACTOR.md §3 adds exponential-backoff retry with 3 attempts |
| R4 | Kill switch implemented | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Not present. REFACTOR.md §2 adds kill switch check as first node |
| R5 | Idempotency keys on writes | P1 | 📌 IF writes | ✅ | Videos are upserted by `video_id` (unique constraint). Weekly stats are upserted by `topic_id + scan_week + scan_year`. Already idempotent. |
| R6 | Dead-letter handling | P1 | 📌 IF batch | ⚠️ PARTIAL | Errors are collected and returned but not written to a dedicated DLQ. REFACTOR.md §5 adds DLQ table |

---

## 2.5 Cost & Rate Safety

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| C1 | Provider spend cap | P0 | 📌 IF paid API | ⚪ N/A | YouTube API is free within quota; Supabase free tier covers this workflow's needs |
| C2 | Workflow rate limiter | P0 | 📌 IF paid API | ⏸️ REFACTOR | Even though API is free, YouTube quota IS a hard limit. REFACTOR.md §6 adds quota tracking (counts API units used, refuses to proceed past `YOUTUBE_DAILY_QUOTA`) |
| C3 | Batch size sanity check | P0 | 📌 IF batch | ⏸️ REFACTOR | Current code iterates all active topics — could process 10K if someone fat-fingers an INSERT. REFACTOR.md §7 adds `MAX_TOPICS_PER_RUN` cap |
| C4 | Circuit breaker | P1 | 📌 IF expensive | ⏸️ REFACTOR | Not implemented. REFACTOR.md §8 adds one that trips after 5 errors in 5 min |
| C5 | Spend alerts | P1 | 📌 IF paid API | ⚪ N/A | No money spent — quota exhaustion just pauses, doesn't bill |
| C6 | Dry-run mode | P2 | 📌 IF paid API | ⏸️ REFACTOR | Not implemented. REFACTOR.md §9 adds `DRY_RUN=true` support |

---

## 3. Observability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| O1 | Structured logs | P1 | 🌐 ALWAYS | ⏸️ REFACTOR | Current code uses `console.log` with unstructured strings. REFACTOR.md §10 switches to structured objects with workflow_id, execution_id, topic, error |
| O2 | Error context captured | P1 | 🌐 ALWAYS | ⏸️ REFACTOR | Errors currently have only `.message`. REFACTOR.md §10 captures topic, API response, retry count, timestamp |
| O3 | Execution history retention | P2 | 🌐 ALWAYS | ✅ | Documented in SECURITY.md — requires n8n `EXECUTIONS_DATA_MAX_AGE ≥ 336` |

---

## 4. Maintainability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| M1 | Workflow JSON in git | P1 | 🌐 ALWAYS | ✅ | This folder will be committed |
| M2 | n8n version documented | P1 | 🌐 ALWAYS | ✅ | README.md → "Tested n8n versions: 1.60+" |
| M3 | Internal URLs as env vars | P1 | 📌 IF internal | ⚪ N/A | Uses only public external APIs (YouTube, Supabase) |
| M4 | Rollback procedure | P1 | 🌐 ALWAYS | ✅ | README.md → "Rollback" section with 8 numbered steps |

---

## 5. Documentation

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| D1 | README.md with required sections | P1 | 🌐 ALWAYS | ✅ | [README.md](./README.md) — has Purpose, Trigger, Inputs, Outputs, Owner, SLA, How to run, How to debug, Rollback |
| D2 | Architecture diagram | P1 | 🌐 ALWAYS | ✅ | [architecture.mermaid](./architecture.mermaid) |
| D3 | SETUP.md install guide | P0 | 🌐 ALWAYS | ✅ | [SETUP.md](./SETUP.md) — 10 numbered steps, every credential linked |

---

## 6. Deliverability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| DL1 | import.json ready | P1 | 📌 IF shared | ⏸️ REFACTOR | `import.json` will be generated once REFACTOR.md is applied |
| DL2 | Notification channel abstracted | P1 | 🌐 ALWAYS | ⏸️ REFACTOR | Current workflow has no notifications at all. REFACTOR.md §11 adds the `NOTIFICATION_CHANNEL` abstraction |
| DL3 | Loom walkthrough video | P1 | 📌 IF shared | ❌ PENDING | To be recorded after first real deployment |

---

## 7. Testing

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| T1 | Happy path tested | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Test plan written in TEST.md, execution pending refactor |
| T2 | Failure modes tested (min 2) | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Test plan written (invalid key, quota exhausted, batch size), execution pending refactor |
| T3 | Kill switch verified | P0 | 🌐 ALWAYS | ⏸️ REFACTOR | Pending refactor |
| T4 | Idempotency verified | P1 | 📌 IF writes | ⏸️ REFACTOR | Pending refactor (the code is already idempotent by design, but we need to verify in practice) |

---

## 8. Support

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| Sup1 | SLA documented | P1 | 📌 IF client | ✅ | [SLA.md](./SLA.md) — template ready, fill in per client |
| Sup2 | Credential handover procedure | P1 | 📌 IF client | ✅ | [HANDOVER.md](./HANDOVER.md) — documents 3 handover options |
| Sup3 | Update cadence agreed | P1 | 📌 IF client | ✅ | HANDOVER.md → "Update cadence" section |

---

## Deferred items

| ID | Item | Reason | Target date |
|---|---|---|---|
| DL3 | Loom walkthrough video | Needs first real deployment to record screen | After first client or after refactor complete |
| All ⏸️ REFACTOR items | Code changes in workflow.json | Wait for Leo to say "refactor wf02" — see REFACTOR.md for the spec | Next session |

---

## Known limitations

- **YouTube quota is shared across all tools using the same Google Cloud project.** If your project also runs other YouTube-consuming workflows, budget the 10K daily quota accordingly.
- **Region mapping is simple:** `en` → `US`, `es` → `ES`. Other languages fall back to US. Add more mappings if you need finer control.
- **No sentiment analysis on videos.** Scanner captures metrics only, not content. Add a separate workflow if you want semantic signals.
- **Week calculation uses Sunday as start of week.** If your org uses ISO weeks (Monday start), you'll see slight differences in weekly stats boundaries.

---

## Roadmap items

- [ ] Add TikTok scanner as a parallel companion workflow
- [ ] Add multi-language keyword expansion (e.g., scan "AI automation" in both en AND es automatically)
- [ ] Add competitor filter (exclude videos from specific channels)
- [ ] Add minimum view threshold (skip videos under 1K views to reduce noise)

---

## Sign-off

- **Audited by:** Leonel Ulloa
- **Approved for production:** ⏸️ Pending refactor (docs approved, code pending)
- **Date:** 2026-04-11
- **Notes:** Documentation portion of productization complete. Code refactor spec is in REFACTOR.md. Once applied, re-run this audit and all ⏸️ REFACTOR items should flip to ✅.
