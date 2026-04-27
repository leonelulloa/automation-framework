# Security: {{WORKFLOW_NAME}}

**Version:** {{VERSION}}
**Last reviewed:** {{REVIEW_DATE}}

---

## Credentials inventory

Every secret this workflow uses, where it's stored, what it can do, and who owns rotation.

| Credential | Scope / Permissions | Storage | Owner | Rotation cadence | Next rotation |
|---|---|---|---|---|---|
| `{{CRED_1}}` | {{minimum_scope_needed}} | n8n Credentials | {{owner}} | {{cadence}} | {{next_date}} |
| `{{CRED_2}}` | {{minimum_scope_needed}} | n8n Credentials | {{owner}} | {{cadence}} | {{next_date}} |
| `{{CRED_3}}` | {{minimum_scope_needed}} | `.env` → n8n env | {{owner}} | {{cadence}} | {{next_date}} |

---

## Webhook authentication

{{REMOVE_SECTION_IF_NO_WEBHOOK}}

**This workflow exposes a webhook at:** `{{WEBHOOK_PATH}}`

**Authentication method:** {{HMAC | shared_secret | oauth}}

### How it works

The first node after the webhook trigger validates authenticity:
- {{VALIDATION_METHOD_DESCRIPTION}}
- Requests without valid auth are rejected with 401
- Rejection is logged but does NOT trigger an alert (to avoid alert spam from bots)

### How to rotate the webhook secret
1. Generate a new secret: `openssl rand -hex 16`
2. Update `.env` → `{{WEBHOOK_SECRET_VAR}}`
3. Update the upstream system ({{UPSTREAM_SYSTEM}}) with the new secret
4. Test with a manual request
5. Record the rotation in the "Rotation log" section below

---

## Rotation schedule

Default cadence by credential type:
- **High-privilege API keys (admin, full access):** every 90 days
- **Scoped API keys (read-only, single resource):** every 180 days
- **Webhook secrets:** every 180 days or on team turnover
- **Refresh tokens (OAuth):** as required by provider, typically handled automatically
- **Encryption keys (`N8N_ENCRYPTION_KEY`):** every 365 days with re-encryption procedure

---

## Rotation log

| Date | Credential | Rotated by | Reason | Verified working |
|---|---|---|---|---|
| {{date}} | {{credential}} | {{person}} | {{scheduled|incident|departure}} | ✅ |

---

## Least privilege documentation

For each credential, why this scope was chosen:

### {{CRED_1}}
**Scope:** {{scope}}
**Why this minimum:** {{rationale}}
**What this cannot do:** {{explicit_denials}}

### {{CRED_2}}
**Scope:** {{scope}}
**Why this minimum:** {{rationale}}
**What this cannot do:** {{explicit_denials}}

---

## Spend caps

For every paid API, the hard monthly cap configured in the provider's own dashboard.

| Provider | Hard cap | Set on | Evidence |
|---|---|---|---|
| {{provider_1}} | `${{amount}}/mo` | {{date}} | [screenshot](./evidence/spend-cap-{{provider}}.png) |
| {{provider_2}} | `${{amount}}/mo` | {{date}} | [screenshot](./evidence/spend-cap-{{provider}}.png) |

**Why these amounts:** {{RATIONALE}}

---

## Access review

Who has access to this workflow's credentials:

| Person / Role | Has access to | Last confirmed | Notes |
|---|---|---|---|
| {{person_1}} | All credentials | {{date}} | Primary owner |
| {{person_2}} | Read-only audit access | {{date}} | Backup |

**Offboarding procedure:** when someone leaves the team, remove their access from:
1. n8n user list
2. The secret vault (1Password, Bitwarden, etc.)
3. Provider dashboards where they had console access
4. This document

---

## Incident history

| Date | Incident | Impact | Root cause | Fix | Status |
|---|---|---|---|---|---|
| — | No incidents yet | — | — | — | — |

---

## n8n instance security baseline

- [ ] `N8N_ENCRYPTION_KEY` is set (32+ random characters)
- [ ] n8n is accessible only over HTTPS
- [ ] Admin UI is protected by basic auth or OAuth
- [ ] n8n is running behind a reverse proxy (Traefik, nginx, Caddy)
- [ ] Database backups include credentials (encrypted)
- [ ] Execution history retention is set to ≥ 14 days
- [ ] n8n version is within the last 6 months of releases

---

## Compliance notes

{{REMOVE_IF_NOT_APPLICABLE}}

- **PII handling:** {{how_pii_is_processed}}
- **Data residency:** {{where_data_is_stored}}
- **Retention policy:** {{how_long_data_is_kept}}
- **Regulatory scope:** {{GDPR | HIPAA | SOC2 | none}}
