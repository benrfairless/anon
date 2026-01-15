/**
 * VicEmergency Alert Monitor - Cloudflare Worker
 * Monitors emergency.vic.gov.au for new and updated alerts
 * Posts to X (Twitter), Mastodon, and Bluesky
 */

// Parse HTML table rows to extract alert data
function parseEmergencyAlerts(html) {
  const alerts = [];

  // Extract table rows (simplified parsing for Workers environment)
  const rowRegex = /<tr[^>]*>(.*?)<\/tr>/gs;
  const cellRegex = /<td[^>]*>(.*?)<\/td>/gs;
  const linkRegex = /<a[^>]*href=["']([^"']+)["'][^>]*>(.*?)<\/a>/i;

  const rows = html.match(rowRegex) || [];

  for (const row of rows) {
    const cells = [];
    let cellMatch;
    const cellRegexCopy = new RegExp(cellRegex.source, cellRegex.flags);

    while ((cellMatch = cellRegexCopy.exec(row)) !== null) {
      cells.push(cellMatch[1]);
    }

    if (cells.length >= 4) {
      // Extract text content and remove HTML tags
      const stripTags = (str) => str.replace(/<[^>]+>/g, '').trim();

      const typeCell = cells[0];
      const type = stripTags(typeCell);
      const severity = stripTags(cells[1]);
      const location = stripTags(cells[2]);
      const lastUpdated = stripTags(cells[3]);

      // Extract link if available
      const linkMatch = typeCell.match(linkRegex);
      let link = null;
      if (linkMatch) {
        link = linkMatch[1];
        if (!link.startsWith('http')) {
          link = 'https://emergency.vic.gov.au' + link;
        }
      }

      if (type && location) {
        const id = `${location}-${type}`.replace(/\s+/g, '-').replace(/[^a-zA-Z0-9-]/g, '');
        alerts.push({
          type,
          severity,
          location,
          lastUpdated,
          link,
          id
        });
      }
    }
  }

  return alerts;
}

// Format alert message for social media
function formatAlertMessage(alert, isUpdate = false) {
  const prefix = isUpdate ? 'UPDATE: ' : 'NEW: ';
  let message = `${prefix}${alert.type}\n`;
  message += `Location: ${alert.location}\n`;
  message += `Severity: ${alert.severity}`;
  if (alert.link) {
    message += `\nMore info: ${alert.link}`;
  }
  return message;
}

// Post to Twitter/X using OAuth 1.0a
async function postToTwitter(message, env) {
  try {
    // Twitter API v2 endpoint
    const endpoint = 'https://api.twitter.com/2/tweets';

    // For Twitter, we need OAuth 1.0a signature
    // This is a simplified version - you may want to use a library
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${env.TWITTER_BEARER_TOKEN}` // Using OAuth 2.0 App-only for simplicity
      },
      body: JSON.stringify({ text: message })
    });

    if (!response.ok) {
      throw new Error(`Twitter API error: ${response.status} ${await response.text()}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Twitter error:', error);
    throw error;
  }
}

// Post to Mastodon
async function postToMastodon(message, env) {
  try {
    const apiUrl = env.MASTODON_API_URL || 'https://mastodon.social/api/v1/';
    const endpoint = `${apiUrl}statuses`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${env.MASTODON_ACCESS_TOKEN}`
      },
      body: JSON.stringify({ status: message })
    });

    if (!response.ok) {
      throw new Error(`Mastodon API error: ${response.status} ${await response.text()}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Mastodon error:', error);
    throw error;
  }
}

// Post to Bluesky
async function postToBluesky(message, env) {
  try {
    // First, create a session
    const loginResponse = await fetch('https://bsky.social/xrpc/com.atproto.server.createSession', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: env.BLUESKY_IDENTIFIER,
        password: env.BLUESKY_PASSWORD
      })
    });

    if (!loginResponse.ok) {
      throw new Error(`Bluesky login error: ${loginResponse.status}`);
    }

    const session = await loginResponse.json();

    // Create post
    const postResponse = await fetch('https://bsky.social/xrpc/com.atproto.repo.createRecord', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.accessJwt}`
      },
      body: JSON.stringify({
        repo: session.did,
        collection: 'app.bsky.feed.post',
        record: {
          text: message,
          createdAt: new Date().toISOString(),
          $type: 'app.bsky.feed.post'
        }
      })
    });

    if (!postResponse.ok) {
      throw new Error(`Bluesky post error: ${postResponse.status} ${await postResponse.text()}`);
    }

    return await postResponse.json();
  } catch (error) {
    console.error('Bluesky error:', error);
    throw error;
  }
}

// Post update to all enabled platforms
async function postUpdate(message, env) {
  const enabledPlatforms = (env.ENABLED_PLATFORMS || '').split(',').map(p => p.trim());
  const results = [];

  if (enabledPlatforms.includes('twitter') && env.TWITTER_BEARER_TOKEN) {
    try {
      await postToTwitter(message, env);
      console.log('Posted to Twitter/X');
      results.push({ platform: 'twitter', success: true });
    } catch (error) {
      console.error('Failed to post to Twitter:', error.message);
      results.push({ platform: 'twitter', success: false, error: error.message });
    }
  }

  if (enabledPlatforms.includes('mastodon') && env.MASTODON_ACCESS_TOKEN) {
    try {
      await postToMastodon(message, env);
      console.log('Posted to Mastodon');
      results.push({ platform: 'mastodon', success: true });
    } catch (error) {
      console.error('Failed to post to Mastodon:', error.message);
      results.push({ platform: 'mastodon', success: false, error: error.message });
    }
  }

  if (enabledPlatforms.includes('bluesky') && env.BLUESKY_IDENTIFIER && env.BLUESKY_PASSWORD) {
    try {
      await postToBluesky(message, env);
      console.log('Posted to Bluesky');
      results.push({ platform: 'bluesky', success: true });
    } catch (error) {
      console.error('Failed to post to Bluesky:', error.message);
      results.push({ platform: 'bluesky', success: false, error: error.message });
    }
  }

  return results;
}

// Main function to check for updates
async function checkForUpdates(env, ctx) {
  console.log(`Checking for emergency alerts at ${new Date().toISOString()}...`);

  try {
    // Fetch emergency alerts page
    const response = await fetch(env.EMERGENCY_URL, {
      headers: {
        'User-Agent': 'VicEmergency-Alert-Monitor/1.0'
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch alerts: ${response.status}`);
    }

    const html = await response.text();
    const alerts = parseEmergencyAlerts(html);

    console.log(`Found ${alerts.length} alerts`);

    // Get severity filters
    const severityFilters = (env.SEVERITY_FILTERS || 'Extreme,Moderate,Minor').split(',').map(s => s.trim());

    const updates = [];

    for (const alert of alerts) {
      // Filter by severity
      if (!severityFilters.includes(alert.severity)) {
        continue;
      }

      // Get cached alert from KV
      const cachedAlertJson = await env.EVENT_CACHE.get(alert.id);
      const cachedAlert = cachedAlertJson ? JSON.parse(cachedAlertJson) : null;

      if (!cachedAlert) {
        // New alert
        console.log(`New alert detected: ${alert.type} at ${alert.location}`);
        const message = formatAlertMessage(alert, false);
        const postResults = await postUpdate(message, env);

        updates.push({
          type: 'new',
          alert,
          postResults
        });

        // Store in KV (TTL: 7 days)
        await env.EVENT_CACHE.put(alert.id, JSON.stringify(alert), {
          expirationTtl: 60 * 60 * 24 * 7
        });
      } else if (cachedAlert.lastUpdated !== alert.lastUpdated) {
        // Updated alert
        console.log(`Updated alert: ${alert.type} at ${alert.location}`);
        const message = formatAlertMessage(alert, true);
        const postResults = await postUpdate(message, env);

        updates.push({
          type: 'update',
          alert,
          postResults
        });

        // Update in KV
        await env.EVENT_CACHE.put(alert.id, JSON.stringify(alert), {
          expirationTtl: 60 * 60 * 24 * 7
        });
      }
    }

    return {
      success: true,
      alertsFound: alerts.length,
      updates: updates.length,
      details: updates
    };
  } catch (error) {
    console.error('Error checking for updates:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// Worker event handlers
export default {
  // Scheduled event (cron trigger)
  async scheduled(event, env, ctx) {
    console.log('Cron trigger fired');
    const result = await checkForUpdates(env, ctx);
    console.log('Check completed:', result);
  },

  // HTTP request handler (for manual triggers and testing)
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/check') {
      // Manual trigger
      const result = await checkForUpdates(env, ctx);
      return new Response(JSON.stringify(result, null, 2), {
        headers: { 'Content-Type': 'application/json' }
      });
    }

    if (url.pathname === '/health') {
      return new Response(JSON.stringify({ status: 'ok', timestamp: new Date().toISOString() }), {
        headers: { 'Content-Type': 'application/json' }
      });
    }

    return new Response('VicEmergency Alert Monitor\n\nEndpoints:\n- /check - Manually trigger alert check\n- /health - Health check', {
      headers: { 'Content-Type': 'text/plain' }
    });
  }
};
