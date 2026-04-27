# Tests: {{WORKFLOW_NAME}} v{{VERSION}}

**Last run:** {{LAST_TEST_DATE}}
**Last tester:** {{TESTER_NAME}}
**Test environment:** {{dev | staging | prod}}

---

## Test philosophy

This workflow is tested at 4 levels before being considered production ready:

1. **Happy path** — does it do the right thing with good input?
2. **Failure modes** — does it handle known breakage gracefully?
3. **Kill switch** — can we stop it from running on demand?
4. **Idempotency** — does running it twice cause duplicates?

Minimum bar to ship: happy path + 2 failure modes + kill switch tests all pass.

---

## 1. Happy path test

**What it proves:** The workflow does what it's supposed to when given good input.

### Test data
```json
{{HAPPY_PATH_INPUT}}
```

### Steps
1. {{step_1}}
2. {{step_2}}
3. {{step_3}}

### Expected behavior
- [ ] {{expected_1}}
- [ ] {{expected_2}}
- [ ] {{expected_3}}

### How to verify
- **Output location:** {{where_to_check}}
- **Expected latency:** {{p50_latency}} end-to-end
- **Expected cost:** {{$X.XX}} per run

### Last run result

```
Date: {{YYYY-MM-DD HH:MM}}
Tester: {{name}}
Result: ✅ PASS / ❌ FAIL
Observed latency: {{X}}s
Observed cost: ${{X.XX}}
Notes: {{any observations}}
Evidence: /evidence/test-happy-path-{{date}}.log
```

---

## 2. Failure mode tests

### 2a. Bad API credential

**What it proves:** The workflow handles an invalid credential gracefully (retries, then escalates).

**Setup:**
1. Back up the current credential: `cp .env .env.backup`
2. Replace `{{API_KEY_VAR}}` in `.env` with an invalid value like `sk-invalid-12345`
3. Restart n8n or reimport the credential
4. Trigger the workflow with happy-path input

**Expected behavior:**
- [ ] First attempt fails with 401
- [ ] Workflow retries 3 times with exponential backoff
- [ ] After 3 failures, the error workflow fires
- [ ] An alert arrives in the notification channel within 60 seconds
- [ ] The alert contains: workflow name, node name, error message, timestamp
- [ ] No partial/corrupt data is written to any destination

**Cleanup:**
1. Restore the real credential: `cp .env.backup .env`
2. Restart n8n or reimport
3. Re-run happy path to confirm recovery

**Last run result**
```
Date: {{date}}
Result: ✅ PASS / ❌ FAIL
Alert received in: {{X}}s
Notes:
```

---

### 2b. Rate limit / circuit breaker trip

**What it proves:** The workflow stops itself instead of hammering a broken API forever.

**Setup:**
1. Manually insert 5 error records into `workflow_errors` table for this workflow, timestamps within the last 5 minutes
2. Trigger the workflow

**Expected behavior:**
- [ ] Circuit breaker check runs before any API call
- [ ] Check detects 5+ recent errors → trips the breaker
- [ ] Workflow throws `CIRCUIT BREAKER OPEN` error and exits
- [ ] Breaker is logged in `circuit_breakers` table with `open_until` 10 minutes ahead
- [ ] Alert fires to notification channel

**Cleanup:**
1. Clear the test errors: `DELETE FROM workflow_errors WHERE test_data = true;`
2. Close the breaker manually: `UPDATE circuit_breakers SET open_until = NOW() WHERE workflow_id = '{{WORKFLOW_ID}}';`
3. Re-run happy path

**Last run result**
```
Date: {{date}}
Result: ✅ PASS / ❌ FAIL
Notes:
```

---

### 2c. Unexpected batch size (sanity check)

{{REMOVE_IF_NOT_BATCH_PROCESSING}}

**What it proves:** The workflow refuses to process anomalously large batches.

**Setup:**
1. Trigger the workflow with a batch of {{BATCH_CAP + 1}} items (expected max: {{BATCH_CAP}})

**Expected behavior:**
- [ ] Batch size check runs early
- [ ] Check detects oversized batch → refuses to proceed
- [ ] No expensive API calls are made
- [ ] Alert fires: "Batch of X items exceeded threshold Y"
- [ ] Workflow exits cleanly

**Last run result**
```
Date: {{date}}
Result: ✅ PASS / ❌ FAIL
Notes:
```

---

## 3. Kill switch test

**What it proves:** You can stop this workflow from your phone by flipping one database flag.

**Setup:**
1. In the database, disable the kill switch:
   ```sql
   UPDATE workflow_kill_switch
   SET enabled = false, reason = 'Kill switch test'
   WHERE workflow_id = '{{WORKFLOW_ID}}';
   ```
2. Trigger the workflow with happy-path input

**Expected behavior:**
- [ ] Workflow exits at the very first node
- [ ] Error message: `KILL SWITCH ACTIVE: Kill switch test`
- [ ] No downstream nodes execute
- [ ] No expensive API calls are made
- [ ] An alert fires (kill switch trips are always notified)

**Cleanup:**
1. Re-enable:
   ```sql
   UPDATE workflow_kill_switch
   SET enabled = true, reason = NULL
   WHERE workflow_id = '{{WORKFLOW_ID}}';
   ```
2. Re-run happy path to confirm recovery

**Last run result**
```
Date: {{date}}
Result: ✅ PASS / ❌ FAIL
Time to trip: {{X}}ms
Notes:
```

---

## 4. Idempotency test

{{REMOVE_IF_NOT_WRITING_DATA}}

**What it proves:** Running the workflow twice with the same input does not create duplicate records.

**Setup:**
1. Note current record count in {{WRITE_DESTINATION}}: `{{N_before}}`
2. Trigger the workflow with a known input
3. Wait for completion, note new count: `{{N_after_first}}`
4. Trigger the workflow with the EXACT SAME input
5. Wait for completion, note count again: `{{N_after_second}}`

**Expected behavior:**
- [ ] `N_after_first - N_before == 1` (exactly one new record)
- [ ] `N_after_second - N_after_first == 0` (no new records — deduped)
- [ ] The second run completes without errors (doesn't crash, just skips)

**Last run result**
```
Date: {{date}}
N_before: {{X}}
N_after_first: {{X+1}}
N_after_second: {{X+1}}  ← should match N_after_first
Result: ✅ PASS / ❌ FAIL
Notes:
```

---

## 5. Load test (optional, for P2 audits)

{{REMOVE_IF_NOT_LOAD_TESTING}}

**What it proves:** The workflow handles expected production volume.

**Setup:**
1. Generate {{N}} realistic test inputs
2. Fire them at the workflow over a {{T}}-minute window
3. Measure: success rate, p50/p95 latency, total cost

**Acceptance criteria:**
- [ ] Success rate ≥ 99%
- [ ] p95 latency ≤ {{target}}s
- [ ] Total cost ≤ {{estimated}} (no cost runaways)
- [ ] Circuit breaker does NOT trip during normal load

**Last run result**
```
Date: {{date}}
Runs attempted: {{N}}
Successes: {{X}}
Failures: {{Y}}
p50: {{X}}s
p95: {{X}}s
Total cost: ${{X.XX}}
Result: ✅ PASS / ❌ FAIL
```

---

## Running all tests at once

Checklist — when you run a full test pass:

- [ ] 1. Happy path — ✅/❌
- [ ] 2a. Bad credential — ✅/❌
- [ ] 2b. Circuit breaker trip — ✅/❌
- [ ] 2c. Batch size check (if applicable) — ✅/❌
- [ ] 3. Kill switch — ✅/❌
- [ ] 4. Idempotency (if applicable) — ✅/❌
- [ ] 5. Load test (optional) — ✅/❌

**Minimum to ship:** 1 + 2a + 2b + 3 all pass.

---

## Test evidence folder

All test run logs, screenshots, and captured responses live in:
```
./evidence/test-runs/{{date}}-{{test-name}}/
```

Keep these around for at least 30 days — they're useful for audit defense and debugging regressions.
