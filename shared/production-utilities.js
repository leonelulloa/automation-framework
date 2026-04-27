// ===================================================================
// PRODUCTION UTILITIES — Shared code for all production-grade workflows
// ===================================================================
//
// HOW TO USE:
//   Copy the functions you need into each n8n Code node.
//   Every function reads config from $env so it's portable across workflows.
//
//   In n8n Code nodes, paste this at the top of your node:
//     const UTILS = { ...paste the functions you need... };
//
//   Or in a Function node (main process), use them directly.
//
// WHY NOT A SHARED MODULE:
//   n8n Code nodes run in isolated sandboxes (task-runners). They can't
//   import from the filesystem. So we copy-paste shared utilities into
//   each node. This is ugly but it's how n8n works in 2026.
//   The alternative is a microservice — overkill for utility functions.
//
// ===================================================================


// -------------------------------------------------------------------
// 1. KILL SWITCH — check before doing anything
// -------------------------------------------------------------------
//
// Reads from `workflow_kill_switch` table in Supabase.
// If disabled, throws immediately — workflow exits at first node.
//
// USAGE:
//   await checkKillSwitch.call(this);
//
// REQUIRES ENV:
//   WORKFLOW_ID, SUPABASE_URL, SUPABASE_SERVICE_KEY

async function checkKillSwitch() {
  const WORKFLOW_ID = $env.WORKFLOW_ID;
  const SUPABASE_URL = $env.SUPABASE_URL;
  const SUPABASE_KEY = $env.SUPABASE_SERVICE_KEY;

  if (!WORKFLOW_ID || !SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error('KILL SWITCH CONFIG MISSING: WORKFLOW_ID, SUPABASE_URL, or SUPABASE_SERVICE_KEY not set in env');
  }

  const response = await this.helpers.httpRequest({
    method: 'GET',
    url: `${SUPABASE_URL}/rest/v1/workflow_kill_switch?workflow_id=eq.${WORKFLOW_ID}&select=enabled,reason`,
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`
    },
    timeout: 10000
  });

  if (!response || !Array.isArray(response) || response.length === 0) {
    throw new Error(
      `KILL SWITCH NOT CONFIGURED: no row found for "${WORKFLOW_ID}" in workflow_kill_switch table. ` +
      `Run: INSERT INTO workflow_kill_switch (workflow_id, enabled) VALUES ('${WORKFLOW_ID}', true);`
    );
  }

  if (!response[0].enabled) {
    const reason = response[0].reason || 'no reason given';
    throw new Error(`KILL SWITCH ACTIVE: ${reason}`);
  }

  return { kill_switch_ok: true };
}


// -------------------------------------------------------------------
// 2. HTTP WITH RETRY — wraps every external API call
// -------------------------------------------------------------------
//
// Exponential backoff with jitter. Respects 429 retry-after headers.
// Does NOT retry 4xx errors (except 429) — those won't fix themselves.
//
// USAGE:
//   const data = await httpWithRetry.call(this, { method: 'GET', url: '...' });
//
// REQUIRES ENV:
//   HTTP_TIMEOUT_MS (default 30000), HTTP_MAX_RETRIES (default 3)

async function httpWithRetry(options, maxRetries) {
  const timeout = parseInt($env.HTTP_TIMEOUT_MS || '30000');
  const retries = maxRetries || parseInt($env.HTTP_MAX_RETRIES || '3');

  // Auto-detect service name from URL for better error messages
  function detectService(url) {
    if (!url) return 'unknown';
    if (url.includes('googleapis.com/youtube')) return 'YouTube API';
    if (url.includes('googleapis.com/drive')) return 'Google Drive API';
    if (url.includes('googleapis.com/upload')) return 'Google Drive Upload';
    if (url.includes('oauth2.googleapis.com')) return 'Google OAuth';
    if (url.includes('supabase.co')) return 'Supabase';
    if (url.includes('serper.dev')) return 'Serper';
    if (url.includes('anthropic.com')) return 'Anthropic';
    if (url.includes('replicate.com')) return 'Replicate';
    if (url.includes('ideogram.ai')) return 'Ideogram';
    if (url.includes('elevenlabs')) return 'ElevenLabs';
    if (url.includes('browserless') || url.includes('/screenshot') || url.includes('/pdf')) return 'Browserless';
    if (url.includes('remotion-renderer') || url.includes(':3100')) return 'Remotion Renderer';
    if (url.includes('api.telegram.org')) return 'Telegram';
    if (url.includes('sendgrid.com')) return 'SendGrid';
    if (url.includes('api.slack.com') || url.includes('hooks.slack.com')) return 'Slack';
    if (url.includes('api.pexels.com')) return 'Pexels';
    if (url.includes('pixabay.com')) return 'Pixabay';
    if (url.includes('api.stackexchange.com')) return 'Stack Exchange';
    if (url.includes('stability-ai') || url.includes('stable-audio')) return 'Stability AI';
    return url.split('/')[2] || 'unknown'; // extract domain as fallback
  }

  // Build a rich error message that tells you exactly what failed and why
  function enrichError(err, url, attempt) {
    const status = err.response?.status || err.statusCode || 0;
    const service = detectService(url);
    const method = (options.method || 'GET').toUpperCase();

    // Extract the most useful part of the URL (path without query params containing secrets)
    const urlPath = url ? url.split('?')[0] : 'unknown';

    // Get response body if available
    const responseBody = err.response?.data
      ? (typeof err.response.data === 'string' ? err.response.data : JSON.stringify(err.response.data)).substring(0, 300)
      : 'no response body';

    // Build specific fix hints based on status code + service
    let fixHint = '';
    if (status === 401) {
      fixHint = 'CHECK: is the API key valid? Has it expired? Is the auth method correct (header vs URL param vs Bearer)?';
    } else if (status === 403) {
      fixHint = 'CHECK: does the API key have the right permissions/scopes? Is the IP blocked? Is the quota exceeded?';
    } else if (status === 404) {
      fixHint = 'CHECK: is the URL path correct? Has the API endpoint changed? Is the resource ID valid?';
    } else if (status === 429) {
      fixHint = 'Rate limited — retrying with backoff';
    } else if (status === 500 || status === 502 || status === 503) {
      fixHint = 'Server-side error — the service itself is having issues. Check their status page.';
    } else if (status === 0) {
      fixHint = 'CHECK: is the service reachable? Is the container running? Is the hostname correct in $env?';
    }

    const enrichedMessage = [
      `${service} ${method} ${urlPath} → ${status || 'NETWORK ERROR'}`,
      `Original error: ${err.message}`,
      `Response: ${responseBody}`,
      fixHint ? `Fix hint: ${fixHint}` : '',
      `Attempt: ${attempt}/${retries}`
    ].filter(Boolean).join(' | ');

    const enrichedError = new Error(enrichedMessage);
    enrichedError.originalError = err;
    enrichedError.service = service;
    enrichedError.status = status;
    enrichedError.url = urlPath;
    enrichedError.response = err.response;
    return enrichedError;
  }

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await this.helpers.httpRequest({ ...options, timeout });
    } catch (err) {
      const status = err.response?.status || err.statusCode || 0;

      // Don't retry client errors (except 429 rate limit)
      if (status >= 400 && status < 500 && status !== 429) {
        throw enrichError(err, options.url, attempt);
      }

      // Last attempt — throw with rich context
      if (attempt === retries) {
        throw enrichError(err, options.url, attempt);
      }

      // 429: respect retry-after header if present
      if (status === 429) {
        const retryAfter = parseInt(
          err.response?.headers?.['retry-after'] ||
          err.response?.headers?.['Retry-After'] ||
          '60'
        );
        console.log(JSON.stringify({
          level: 'warn',
          event: 'rate_limited',
          attempt,
          retry_after_sec: retryAfter,
          url: options.url
        }));
        await new Promise(r => setTimeout(r, retryAfter * 1000));
        continue;
      }

      // Exponential backoff with jitter
      const baseDelay = Math.min(1000 * Math.pow(2, attempt - 1), 10000);
      const jitter = Math.floor(Math.random() * 300);
      const delay = baseDelay + jitter;

      console.log(JSON.stringify({
        level: 'warn',
        event: 'retry',
        attempt,
        max_retries: retries,
        delay_ms: delay,
        error: err.message,
        status,
        url: options.url
      }));

      await new Promise(r => setTimeout(r, delay));
    }
  }
}


// -------------------------------------------------------------------
// 3. RATE LIMITER — prevents runaway API calls
// -------------------------------------------------------------------
//
// Tracks calls in `rate_limit_log` table. Refuses to proceed past a cap.
//
// USAGE:
//   await checkRateLimit.call(this, 'youtube', 10, 'day');
//   // Checks: have we made > 10 'youtube' calls today? If so, throw.
//
// After a successful call, log it:
//   await logRateLimitCall.call(this, 'youtube');
//
// REQUIRES ENV:
//   WORKFLOW_ID, SUPABASE_URL, SUPABASE_SERVICE_KEY

async function checkRateLimit(apiName, maxCalls, windowType) {
  const WORKFLOW_ID = $env.WORKFLOW_ID;
  const SUPABASE_URL = $env.SUPABASE_URL;
  const SUPABASE_KEY = $env.SUPABASE_SERVICE_KEY;

  let windowStart;
  if (windowType === 'hour') {
    windowStart = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  } else if (windowType === 'day') {
    windowStart = new Date(new Date().setHours(0, 0, 0, 0)).toISOString();
  } else if (windowType === 'month') {
    const now = new Date();
    windowStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  } else {
    windowStart = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  }

  const response = await httpWithRetry.call(this, {
    method: 'GET',
    url: `${SUPABASE_URL}/rest/v1/rate_limit_log?workflow_id=eq.${WORKFLOW_ID}&api_name=eq.${apiName}&called_at=gte.${windowStart}&select=id`,
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`
    }
  });

  const count = Array.isArray(response) ? response.length : 0;

  if (count >= maxCalls) {
    throw new Error(
      `RATE LIMIT HIT: ${count}/${maxCalls} ${apiName} calls in current ${windowType}. ` +
      `Workflow paused. Investigate for runaway.`
    );
  }

  // Warn at 80%
  if (count >= maxCalls * 0.8) {
    console.log(JSON.stringify({
      level: 'warn',
      event: 'rate_limit_approaching',
      api: apiName,
      count,
      max: maxCalls,
      window: windowType,
      percent: Math.round((count / maxCalls) * 100)
    }));
  }

  return { count, max: maxCalls, remaining: maxCalls - count };
}

async function logRateLimitCall(apiName, cost) {
  const WORKFLOW_ID = $env.WORKFLOW_ID;
  const SUPABASE_URL = $env.SUPABASE_URL;
  const SUPABASE_KEY = $env.SUPABASE_SERVICE_KEY;

  await httpWithRetry.call(this, {
    method: 'POST',
    url: `${SUPABASE_URL}/rest/v1/rate_limit_log`,
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      'Prefer': 'return=minimal'
    },
    body: {
      workflow_id: WORKFLOW_ID,
      api_name: apiName,
      cost: cost || 1,
      called_at: new Date().toISOString()
    }
  });
}


// -------------------------------------------------------------------
// 4. CIRCUIT BREAKER — stops hammering broken APIs
// -------------------------------------------------------------------
//
// Tracks recent errors. If 5+ errors in 5 min, refuses to run for 30 min.
//
// USAGE:
//   await checkCircuitBreaker.call(this);
//   // If breaker is open, throws. If closed, passes through.
//
//   // After an error, record it:
//   await recordCircuitError.call(this, err);
//
// REQUIRES ENV:
//   WORKFLOW_ID, SUPABASE_URL, SUPABASE_SERVICE_KEY,
//   CIRCUIT_BREAKER_THRESHOLD (default 5),
//   CIRCUIT_BREAKER_COOLDOWN_MINUTES (default 30)

async function checkCircuitBreaker() {
  const WORKFLOW_ID = $env.WORKFLOW_ID;
  const SUPABASE_URL = $env.SUPABASE_URL;
  const SUPABASE_KEY = $env.SUPABASE_SERVICE_KEY;
  const sbHeaders = {
    'apikey': SUPABASE_KEY,
    'Authorization': `Bearer ${SUPABASE_KEY}`,
    'Content-Type': 'application/json'
  };

  // Check if breaker is already open
  const breakers = await httpWithRetry.call(this, {
    method: 'GET',
    url: `${SUPABASE_URL}/rest/v1/circuit_breakers?workflow_id=eq.${WORKFLOW_ID}&select=open_until,reason`,
    headers: sbHeaders
  });

  if (breakers && breakers.length > 0) {
    const openUntil = breakers[0].open_until ? new Date(breakers[0].open_until) : null;
    if (openUntil && openUntil > new Date()) {
      throw new Error(
        `CIRCUIT BREAKER OPEN until ${openUntil.toISOString()}. ` +
        `Reason: ${breakers[0].reason || 'unknown'}. ` +
        `Cooling down — will retry after the cooldown expires.`
      );
    }
  }

  // Check recent error count
  const threshold = parseInt($env.CIRCUIT_BREAKER_THRESHOLD || '5');
  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();

  const errors = await httpWithRetry.call(this, {
    method: 'GET',
    url: `${SUPABASE_URL}/rest/v1/workflow_errors?workflow_id=eq.${WORKFLOW_ID}&created_at=gte.${fiveMinAgo}&select=id`,
    headers: sbHeaders
  });

  const errorCount = Array.isArray(errors) ? errors.length : 0;

  if (errorCount >= threshold) {
    const cooldownMin = parseInt($env.CIRCUIT_BREAKER_COOLDOWN_MINUTES || '30');
    const openUntil = new Date(Date.now() + cooldownMin * 60 * 1000).toISOString();

    // Trip the breaker
    await httpWithRetry.call(this, {
      method: 'POST',
      url: `${SUPABASE_URL}/rest/v1/circuit_breakers`,
      headers: { ...sbHeaders, 'Prefer': 'resolution=merge-duplicates,return=minimal' },
      body: {
        workflow_id: WORKFLOW_ID,
        open_until: openUntil,
        reason: `${errorCount} errors in 5 minutes`,
        tripped_at: new Date().toISOString()
      }
    });

    throw new Error(
      `CIRCUIT BREAKER TRIPPED: ${errorCount} errors in 5 minutes. ` +
      `Cooling down for ${cooldownMin} minutes (until ${openUntil}).`
    );
  }

  return { circuit_ok: true, recent_errors: errorCount, threshold };
}

async function recordCircuitError(error) {
  const WORKFLOW_ID = $env.WORKFLOW_ID;
  const SUPABASE_URL = $env.SUPABASE_URL;
  const SUPABASE_KEY = $env.SUPABASE_SERVICE_KEY;

  try {
    await httpWithRetry.call(this, {
      method: 'POST',
      url: `${SUPABASE_URL}/rest/v1/workflow_errors`,
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
      body: {
        workflow_id: WORKFLOW_ID,
        error_message: (error.message || String(error)).substring(0, 2000),
        error_details: {
          stack: error.stack?.substring(0, 1000),
          response_status: error.response?.status,
          response_data: JSON.stringify(error.response?.data || {}).substring(0, 1000)
        },
        created_at: new Date().toISOString()
      }
    });
  } catch (logErr) {
    // Don't throw on logging failure — the original error is more important
    console.log(JSON.stringify({
      level: 'error',
      event: 'failed_to_log_circuit_error',
      original_error: error.message,
      log_error: logErr.message
    }));
  }
}


// -------------------------------------------------------------------
// 5. NOTIFICATION — routes alerts to client's preferred channel
// -------------------------------------------------------------------
//
// Reads NOTIFICATION_CHANNEL from env and routes accordingly.
// Supported: telegram, slack, email, webhook
//
// USAGE:
//   await notify.call(this, 'error', 'WF2 Failed', 'OpenAI key expired');
//   await notify.call(this, 'warn', 'Budget 80%', 'Used 400/500 queries');
//   await notify.call(this, 'info', 'Run complete', '47 videos found');
//
// REQUIRES ENV:
//   NOTIFICATION_CHANNEL + channel-specific creds (see .env.example)

async function notify(severity, title, body) {
  const channel = ($env.NOTIFICATION_CHANNEL || 'slack').toLowerCase();
  const WORKFLOW_ID = $env.WORKFLOW_ID || 'unknown';

  const icon = { error: '❌', warn: '⚠️', info: '✅' }[severity] || 'ℹ️';
  const timestamp = new Date().toISOString();

  try {
    switch (channel) {
      case 'telegram': {
        const token = $env.TELEGRAM_BOT_TOKEN;
        const chatId = $env.TELEGRAM_CHAT_ID;
        if (!token || !chatId) return; // silently skip if not configured

        const text = `${icon} *${title}*\n\nWorkflow: \`${WORKFLOW_ID}\`\nSeverity: ${severity}\n\n${body}\n\n_${timestamp}_`;
        await httpWithRetry.call(this, {
          method: 'POST',
          url: `https://api.telegram.org/bot${token}/sendMessage`,
          headers: { 'Content-Type': 'application/json' },
          body: {
            chat_id: chatId,
            text,
            parse_mode: 'Markdown',
            disable_web_page_preview: true
          }
        });
        break;
      }

      case 'slack': {
        const webhookUrl = $env.SLACK_WEBHOOK_URL;
        if (!webhookUrl) return;

        await httpWithRetry.call(this, {
          method: 'POST',
          url: webhookUrl,
          headers: { 'Content-Type': 'application/json' },
          body: {
            text: `${icon} *${title}*`,
            attachments: [{
              color: { error: '#cc0000', warn: '#cc9900', info: '#00cc66' }[severity] || '#666666',
              fields: [
                { title: 'Workflow', value: WORKFLOW_ID, short: true },
                { title: 'Severity', value: severity, short: true },
                { title: 'Details', value: body }
              ],
              footer: timestamp
            }]
          }
        });
        break;
      }

      case 'email': {
        const apiKey = $env.SENDGRID_API_KEY;
        const to = $env.NOTIFY_EMAIL;
        const from = $env.SENDGRID_FROM_EMAIL || 'alerts@automation.local';
        if (!apiKey || !to) return;

        await httpWithRetry.call(this, {
          method: 'POST',
          url: 'https://api.sendgrid.com/v3/mail/send',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          body: {
            personalizations: [{ to: [{ email: to }] }],
            from: { email: from },
            subject: `[${severity.toUpperCase()}] ${title} — ${WORKFLOW_ID}`,
            content: [{
              type: 'text/plain',
              value: `${icon} ${title}\n\nWorkflow: ${WORKFLOW_ID}\nSeverity: ${severity}\nTime: ${timestamp}\n\n${body}`
            }]
          }
        });
        break;
      }

      case 'webhook': {
        const url = $env.NOTIFY_WEBHOOK_URL;
        if (!url) return;

        await httpWithRetry.call(this, {
          method: 'POST',
          url,
          headers: {
            'Content-Type': 'application/json',
            'X-Webhook-Secret': $env.NOTIFY_WEBHOOK_SECRET || ''
          },
          body: {
            severity,
            title,
            body,
            workflow_id: WORKFLOW_ID,
            timestamp
          }
        });
        break;
      }

      default:
        console.log(JSON.stringify({
          level: 'warn',
          event: 'unknown_notification_channel',
          channel,
          title,
          body
        }));
    }
  } catch (notifyErr) {
    // Never throw on notification failure — the workflow should continue
    console.log(JSON.stringify({
      level: 'error',
      event: 'notification_failed',
      channel,
      error: notifyErr.message,
      original_title: title
    }));
  }
}


// -------------------------------------------------------------------
// 6. BATCH SANITY CHECK — rejects anomalous input sizes
// -------------------------------------------------------------------
//
// USAGE:
//   const items = await validateBatchSize(topics, 'topics');
//   // Returns the items (possibly capped) or throws if wildly oversized
//
// REQUIRES ENV:
//   MAX_TOPICS_PER_RUN (or equivalent — name it in the call)

function validateBatchSize(items, itemName) {
  const max = parseInt($env[`MAX_${itemName.toUpperCase()}_PER_RUN`] || $env.MAX_TOPICS_PER_RUN || '50');

  if (!items || items.length === 0) {
    console.log(JSON.stringify({
      level: 'info',
      event: 'empty_batch',
      item_type: itemName,
      message: `No ${itemName} to process — exiting cleanly`
    }));
    return [];
  }

  // Hard anomaly: more than 2x the cap
  if (items.length > max * 2) {
    throw new Error(
      `BATCH SIZE ANOMALY: ${items.length} ${itemName} found (cap is ${max}, anomaly threshold is ${max * 2}). ` +
      `Investigate for bulk insert bug. Workflow halted to prevent runaway.`
    );
  }

  // Soft cap: process up to max, defer the rest
  if (items.length > max) {
    const deferred = items.length - max;
    console.log(JSON.stringify({
      level: 'warn',
      event: 'batch_capped',
      item_type: itemName,
      total: items.length,
      processing: max,
      deferred,
      message: `Processing ${max}/${items.length} ${itemName}. ${deferred} deferred to next run.`
    }));
    return items.slice(0, max);
  }

  return items;
}


// -------------------------------------------------------------------
// 7. STRUCTURED LOG — consistent JSON logging
// -------------------------------------------------------------------
//
// USAGE:
//   log('info', 'fetch_topics', { count: 20 });
//   log('error', 'youtube_search', { topic: 'ai tools', error: err.message });

function log(level, stage, data) {
  console.log(JSON.stringify({
    workflow: $env.WORKFLOW_ID || 'unknown',
    execution_id: typeof $execution !== 'undefined' ? $execution.id : 'unknown',
    level,
    stage,
    timestamp: new Date().toISOString(),
    ...data
  }));
}


// -------------------------------------------------------------------
// 8. DEAD LETTER QUEUE — store failed items for investigation
// -------------------------------------------------------------------
//
// USAGE:
//   await logDeadLetter.call(this, 'topic:42', err, { keyword: 'ai tools' });
//
// REQUIRES ENV:
//   WORKFLOW_ID, SUPABASE_URL, SUPABASE_SERVICE_KEY

async function logDeadLetter(itemRef, error, details) {
  const WORKFLOW_ID = $env.WORKFLOW_ID;
  const SUPABASE_URL = $env.SUPABASE_URL;
  const SUPABASE_KEY = $env.SUPABASE_SERVICE_KEY;

  try {
    await httpWithRetry.call(this, {
      method: 'POST',
      url: `${SUPABASE_URL}/rest/v1/workflow_dead_letter_queue`,
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
      body: {
        workflow_id: WORKFLOW_ID,
        item_reference: itemRef,
        error_message: (error.message || String(error)).substring(0, 2000),
        error_details: {
          ...details,
          response_status: error.response?.status,
          response_body: JSON.stringify(error.response?.data || {}).substring(0, 1000)
        },
        first_failed_at: new Date().toISOString(),
        last_failed_at: new Date().toISOString(),
        fail_count: 1
      }
    });
  } catch (dlqErr) {
    // Never throw on DLQ failure — log and move on
    log('error', 'dlq_write_failed', {
      item: itemRef,
      original_error: error.message,
      dlq_error: dlqErr.message
    });
  }
}


// -------------------------------------------------------------------
// 9. DRY RUN CHECK — skip expensive API calls during testing
// -------------------------------------------------------------------
//
// USAGE:
//   if (isDryRun()) {
//     return mockData;
//   }

function isDryRun() {
  return $env.DRY_RUN === 'true';
}


// -------------------------------------------------------------------
// EXPORT REFERENCE
// -------------------------------------------------------------------
// In n8n Code nodes, paste the functions you need at the top.
// There's no module system — just copy the function definitions.
//
// Minimum set for ANY production workflow:
//   - checkKillSwitch
//   - httpWithRetry
//   - notify
//   - log
//
// Add if the workflow has paid APIs:
//   - checkRateLimit + logRateLimitCall
//   - checkCircuitBreaker + recordCircuitError
//   - validateBatchSize
//
// Add if the workflow processes batches:
//   - logDeadLetter
//   - validateBatchSize
//
// Add for testing:
//   - isDryRun
