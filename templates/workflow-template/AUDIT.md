# Workflow Audit: {{WORKFLOW_NAME}} v{{VERSION}}

**Auditor:** {{AUDITOR_NAME}}
**Date:** {{YYYY-MM-DD}}
**Workflow ID:** {{WORKFLOW_ID}}
**PRODUCTION.md version:** 1.0

---

## Verdict

- [ ] ✅ PRODUCTION READY
- [ ] ⚠️ CONDITIONALLY READY (P1 items deferred — see notes below)
- [ ] ❌ NOT READY (P0 failures — see notes below)

---

## Summary

| Tier | Pass | Fail | N/A | Deferred |
|---|---|---|---|---|
| 🔴 P0 | __/__ | __ | __ | __ |
| 🟡 P1 | __/__ | __ | __ | __ |
| 🟢 P2 | __/__ | __ | __ | __ |

---

## Status key

| Value | Meaning |
|---|---|
| ✅ | Item passes |
| ❌ | Item fails — blocks shipping if P0 |
| ⚪ N/A | Item does not apply — include one-sentence reason in Evidence |
| ⏸️ DEFERRED | Item is P1 or P2, deliberately postponed — include reason and target date |

---

## 1. Security

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| S1 | Zero hardcoded secrets | P0 | 🌐 ALWAYS | | |
| S2 | Secrets via $env or credentials | P0 | 🌐 ALWAYS | | |
| S3 | .env.example exists | P0 | 🌐 ALWAYS | | |
| S4 | Webhook authentication | P0 | 📌 IF webhook | | |
| S5 | Least privilege API keys | P1 | 📌 IF scoped APIs | | |
| S6 | Secret rotation plan | P1 | 🌐 ALWAYS | | |
| S7 | Encryption at rest | P1 | 🌐 ALWAYS | | |

---

## 2. Reliability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| R1 | Error workflow linked | P0 | 🌐 ALWAYS | | |
| R2 | Timeouts on external calls | P0 | 📌 IF HTTP | | |
| R3 | Retry configured | P0 | 📌 IF HTTP | | |
| R4 | Kill switch implemented | P0 | 🌐 ALWAYS | | |
| R5 | Idempotency keys on writes | P1 | 📌 IF writes | | |
| R6 | Dead-letter handling | P1 | 📌 IF batch | | |

---

## 2.5 Cost & Rate Safety

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| C1 | Provider spend cap set | P0 | 📌 IF paid API | | |
| C2 | Workflow rate limiter | P0 | 📌 IF paid API | | |
| C3 | Batch size sanity check | P0 | 📌 IF batch | | |
| C4 | Circuit breaker | P1 | 📌 IF expensive | | |
| C5 | Spend alerts configured | P1 | 📌 IF paid API | | |
| C6 | Dry-run mode | P2 | 📌 IF paid API | | |

---

## 3. Observability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| O1 | Structured logs | P1 | 🌐 ALWAYS | | |
| O2 | Error context captured | P1 | 🌐 ALWAYS | | |
| O3 | Execution history retention | P2 | 🌐 ALWAYS | | |

---

## 4. Maintainability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| M1 | Workflow JSON in git | P1 | 🌐 ALWAYS | | |
| M2 | n8n version documented | P1 | 🌐 ALWAYS | | |
| M3 | Internal URLs as env vars | P1 | 📌 IF internal | | |
| M4 | Rollback procedure | P1 | 🌐 ALWAYS | | |

---

## 5. Documentation

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| D1 | README.md with required sections | P1 | 🌐 ALWAYS | | |
| D2 | Architecture diagram | P1 | 🌐 ALWAYS | | |
| D3 | SETUP.md install guide | P0 | 🌐 ALWAYS | | |

---

## 6. Deliverability

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| DL1 | import.json ready | P1 | 📌 IF shared | | |
| DL2 | Notification channel abstracted | P1 | 🌐 ALWAYS | | |
| DL3 | Loom walkthrough video | P1 | 📌 IF shared | | |

---

## 7. Testing

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| T1 | Happy path tested | P0 | 🌐 ALWAYS | | |
| T2 | Failure modes tested (min 2) | P0 | 🌐 ALWAYS | | |
| T3 | Kill switch verified | P0 | 🌐 ALWAYS | | |
| T4 | Idempotency verified | P1 | 📌 IF writes | | |

---

## 8. Support

| ID | Item | Tier | Applies | Status | Evidence |
|----|------|------|---------|--------|----------|
| Sup1 | SLA documented | P1 | 📌 IF client | | |
| Sup2 | Credential handover procedure | P1 | 📌 IF client | | |
| Sup3 | Update cadence agreed | P1 | 📌 IF client | | |

---

## Deferred items

Any P1 or P2 items deliberately postponed, with reason and target date.

| ID | Item | Reason for deferral | Target date |
|---|---|---|---|
| — | — | — | — |

---

## Known limitations

Things this workflow deliberately does not handle (and why).

- {{limitation_1}}
- {{limitation_2}}

---

## Roadmap items

Improvements scheduled for future versions.

- [ ] {{roadmap_1}}
- [ ] {{roadmap_2}}

---

## Sign-off

- **Audited by:** {{NAME}}
- **Approved for production:** ⬜ Yes / ⬜ No
- **Date:** {{DATE}}
- **Notes:** {{optional_notes}}
