# Security: YouTube Topic Scanner

**Version:** 2.0.0
**Last reviewed:** 2026-04-11

---

## Credentials inventory

| Credential | Scope / Permissions | Storage | Owner | Rotation | Next rotation |
|---|---|---|---|---|---|
| `YOUTUBE_API_KEY` | YouTube Data API v3 only (restricted) | `.env` → n8n env | Platform owner | 180 days | 2026-10-11 |
| `SUPABASE_SERVICE_KEY` | Full service_role on project | `.env` → n8n env | Platform owner | 90 days | 2026-07-11 |
| `SLACK_WEBHOOK_URL` / `TELEGRAM_BOT_TOKEN` | Send messages to one channel only | `.env` → n8n env | Platform owner | On team change | — |

---

## Rotation schedule

| Credential | Cadence | Procedure |
|---|---|---|
| YouTube API key | Every 180 days | Create new key in Google Cloud → update `.env` → restart n8n → delete old key |
| Supabase service_role key | Every 90 days | Supabase → API → "Generate new secret" → update `.env` → restart n8n |
| Notification webhook | On team member departure | Recreate webhook → update `.env` → restart n8n |

**Why 90 days for Supabase but 180 for YouTube:** Supabase service_role has higher blast radius (can read/write any table). YouTube key is scoped and rate-limited by quota, so lower urgency.

---

## Least privilege documentation

### YOUTUBE_API_KEY
- **Scope:** Restricted to YouTube Data API v3 only (set in Google Cloud Console)
- **What it CAN do:** Search videos, read public video metadata, read public channel metadata
- **What it CANNOT do:** Read private videos, modify content, access Analytics API, charge money (all YouTube Data API calls are free within quota)
- **Why this scope:** The scanner only needs to read public metadata. No write access, no analytics access.

### SUPABASE_SERVICE_KEY
- **Scope:** Service role on a single Supabase project
- **What it CAN do:** Read and write `topics`, `youtube_videos`, `topic_weekly_stats`, `workflow_kill_switch`, `rate_limit_log` tables
- **What it CANNOT do:** Access any other Supabase projects (per-project keys)
- **Why this scope:** Supabase doesn't currently support per-table API keys. Service role is the minimum needed because the workflow both reads (topics) and writes (videos, stats).
- **Recommendation:** Put this workflow in a dedicated Supabase project — don't reuse a project that also has sensitive customer data.

---

## Spend caps

| Provider | Cap | Set on | Evidence |
|---|---|---|---|
| YouTube Data API v3 | FREE within quota (10,000 units/day) | N/A — free tier only | N/A |
| Supabase | FREE tier ($0/mo) or paid ($25/mo Pro) | Supabase dashboard | Screenshot in `evidence/spend-caps/supabase.png` |

**Why no hard cap on YouTube:** YouTube Data API v3 does not charge for calls — it rate-limits via quota units. If quota is exhausted, calls return 403 until the next day. No money is lost.

**Why free tier works for Supabase:** This workflow's storage needs are minimal — maybe 1000 rows per week. Free tier allows 500MB of database. Should last years.

---

## Access review

Who has access to these credentials:

| Person / Role | Has access to | Last confirmed | Notes |
|---|---|---|---|
| Platform owner | All credentials | 2026-04-11 | Primary |
| — | — | — | — |

**Offboarding procedure:** If a team member with access leaves:
1. Remove from Google Cloud Console (YouTube)
2. Remove from Supabase team
3. Rotate all credentials within 24 hours
4. Update this document's "Rotation log" section

---

## Rotation log

| Date | Credential | Rotated by | Reason | Verified working |
|---|---|---|---|---|
| 2026-04-11 | All | Leonel Ulloa | Initial productization | ✅ |

---

## Incident history

| Date | Incident | Impact | Fix | Status |
|---|---|---|---|---|
| — | No incidents | — | — | — |

---

## n8n instance security baseline

- [ ] `N8N_ENCRYPTION_KEY` is set (32+ random characters)
- [ ] n8n accessible only over HTTPS
- [ ] Admin UI protected by auth
- [ ] Database backups include credentials (encrypted)
- [ ] Execution history retention ≥ 14 days
- [ ] n8n version within last 6 months

---

## Compliance notes

- **PII handling:** None — this workflow processes public YouTube metadata only
- **Data residency:** Supabase region = whatever the Client chose during Supabase setup
- **Retention policy:** No automatic deletion — Client is responsible for deciding how long to keep `youtube_videos` records
- **Regulatory scope:** None (public data, no PII)
