# VicEmergency Alert Monitor

A Cloudflare Worker that monitors [VicEmergency](https://emergency.vic.gov.au) for new and updated emergency alerts, posting them to social media platforms including X (Twitter), Mastodon, and Bluesky.

## Features

- ☁️ **Serverless**: Runs on Cloudflare Workers (no infrastructure to manage)
- ⏰ **Scheduled**: Automatic cron triggers every 5 minutes
- 🆕 **Real-time**: Detects new emergency events
- 📝 **Updates**: Monitors changes to existing events
- 🌐 **Multi-platform**:
  - X (formerly Twitter)
  - Mastodon
  - Bluesky
- 🎚️ **Configurable**: Severity filters and platform toggles
- 💾 **Persistent**: Uses Cloudflare KV for event caching
- 🆓 **Free tier**: Works within Cloudflare's generous free tier

## Prerequisites

- [Node.js](https://nodejs.org/) v18 or later
- A [Cloudflare account](https://dash.cloudflare.com/sign-up) (free tier works!)
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/) (installed via npm)

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Login to Cloudflare

```bash
npx wrangler login
```

### 3. Create KV Namespace

Create a KV namespace for storing event cache:

```bash
npx wrangler kv:namespace create EVENT_CACHE
```

This will output an ID like `{ binding = "EVENT_CACHE", id = "abc123..." }`. Copy the `id` value.

For preview (development):

```bash
npx wrangler kv:namespace create EVENT_CACHE --preview
```

Copy both IDs into `wrangler.toml`:

```toml
[[kv_namespaces]]
binding = "EVENT_CACHE"
id = "your_production_kv_id_here"
preview_id = "your_preview_kv_id_here"
```

### 4. Configure Environment Variables

#### For Local Development

Copy the example file:

```bash
cp .dev.vars.example .dev.vars
```

Edit `.dev.vars` with your credentials (see Platform Setup below).

#### For Production

Set secrets using Wrangler:

```bash
# Enable platforms (comma-separated)
npx wrangler secret put ENABLED_PLATFORMS
# Enter: mastodon,bluesky (or twitter,mastodon,bluesky)

# Severity filters (comma-separated)
npx wrangler secret put SEVERITY_FILTERS
# Enter: Extreme,Moderate (or Extreme,Moderate,Minor)

# Twitter/X (if enabled)
npx wrangler secret put TWITTER_BEARER_TOKEN

# Mastodon (if enabled)
npx wrangler secret put MASTODON_ACCESS_TOKEN
npx wrangler secret put MASTODON_API_URL

# Bluesky (if enabled)
npx wrangler secret put BLUESKY_IDENTIFIER
npx wrangler secret put BLUESKY_PASSWORD
```

### 5. Deploy

```bash
npm run deploy
```

That's it! Your worker will now run every 5 minutes automatically.

## Platform Setup

### X (Twitter)

1. Go to [Twitter Developer Portal](https://developer.twitter.com/en/portal/dashboard)
2. Create a new App (or use existing)
3. Go to "Keys and Tokens"
4. Generate a **Bearer Token** (OAuth 2.0 App-Only)
5. Add to secrets:
   ```bash
   npx wrangler secret put TWITTER_BEARER_TOKEN
   ```

**Note**: For OAuth 1.0a authentication (posting as a specific user), you'll need to implement OAuth signature generation. The current implementation uses Bearer tokens.

### Mastodon

1. Log into your Mastodon instance (e.g., mastodon.social)
2. Go to **Settings** → **Development** → **New Application**
3. Name it "VicEmergency Alerts"
4. Select scopes: `write:statuses`
5. Click **Submit**
6. Copy the **Access Token**
7. Add to secrets:
   ```bash
   npx wrangler secret put MASTODON_ACCESS_TOKEN
   # Paste your token

   npx wrangler secret put MASTODON_API_URL
   # Enter: https://mastodon.social/api/v1/
   # (or your instance URL)
   ```

### Bluesky

1. Create a Bluesky account at [bsky.app](https://bsky.app)
2. Go to **Settings** → **Advanced** → **App Passwords**
3. Click **Add App Password**
4. Name it "VicEmergency Alerts"
5. Copy the generated password
6. Add to secrets:
   ```bash
   npx wrangler secret put BLUESKY_IDENTIFIER
   # Enter: yourhandle.bsky.social

   npx wrangler secret put BLUESKY_PASSWORD
   # Paste your app password
   ```

## Local Development

Run the worker locally:

```bash
npm run dev
```

This starts a local server at `http://localhost:8787`

### Test Endpoints

- `http://localhost:8787/` - Info page
- `http://localhost:8787/health` - Health check
- `http://localhost:8787/check` - Manually trigger alert check (without posting)

## Deployment

Deploy to Cloudflare:

```bash
npm run deploy
```

View logs:

```bash
npm run tail
```

## Cron Schedule

The worker is configured to run every 5 minutes via cron trigger:

```toml
[triggers]
crons = ["*/5 * * * *"]
```

To change the schedule, edit `wrangler.toml`. Examples:

- Every 10 minutes: `*/10 * * * *`
- Every hour: `0 * * * *`
- Every 30 minutes: `*/30 * * * *`

After changing, redeploy with `npm run deploy`.

## How It Works

1. **Cron Trigger**: Cloudflare automatically invokes the worker every 5 minutes
2. **Fetch Alerts**: Worker fetches the VicEmergency text-only page
3. **Parse HTML**: Extracts alert details (type, severity, location, timestamp)
4. **Check Cache**: Compares against previously seen events in Cloudflare KV
5. **Detect Changes**:
   - New alerts (not in cache)
   - Updated alerts (timestamp changed)
6. **Post Updates**: Sends formatted messages to enabled platforms
7. **Update Cache**: Stores new/updated events in KV (7-day TTL)

## Alert Format

Posts follow this format:

```
NEW: Emergency Warning - Bushfire
Location: Wye River, Kennett River
Severity: Extreme
More info: https://emergency.vic.gov.au/respond/...
```

Updates are prefixed with "UPDATE:" instead of "NEW:"

## Configuration Reference

### Environment Variables

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `EMERGENCY_URL` | No | VicEmergency URL | `https://emergency.vic.gov.au/public/textonly.html` |
| `ENABLED_PLATFORMS` | Yes | Platforms to post to | `mastodon,bluesky` |
| `SEVERITY_FILTERS` | Yes | Severity levels to monitor | `Extreme,Moderate` |
| `TWITTER_BEARER_TOKEN` | If Twitter enabled | Twitter OAuth 2.0 token | `AAAAAAAAAAAAAAAAAAAAAMLheAAAAAAA0%2BuS...` |
| `MASTODON_ACCESS_TOKEN` | If Mastodon enabled | Mastodon API token | `ZA-Xdkhfs...` |
| `MASTODON_API_URL` | If Mastodon enabled | Mastodon instance API URL | `https://mastodon.social/api/v1/` |
| `BLUESKY_IDENTIFIER` | If Bluesky enabled | Bluesky handle | `yourname.bsky.social` |
| `BLUESKY_PASSWORD` | If Bluesky enabled | Bluesky app password | `xxxx-xxxx-xxxx-xxxx` |

### Severity Levels

Available severity levels to filter:
- `Extreme` - Highest priority emergency warnings
- `Moderate` - Moderate severity incidents
- `Minor` - Minor incidents and advisories

## Costs

Cloudflare Workers free tier includes:
- ✅ 100,000 requests per day
- ✅ 1GB KV storage
- ✅ 1,000 KV reads per day
- ✅ 1,000 KV writes per day

Running every 5 minutes = **~288 executions/day**, well within free tier.

For higher frequency or more platforms, consider the [Workers Paid plan](https://developers.cloudflare.com/workers/platform/pricing/) ($5/month).

## Troubleshooting

### Check Worker Logs

```bash
npm run tail
```

### Manual Test

Visit your worker URL + `/check`:
```
https://vic-emergency-alerts.YOUR_SUBDOMAIN.workers.dev/check
```

### View KV Data

```bash
npx wrangler kv:key list --binding EVENT_CACHE
npx wrangler kv:key get --binding EVENT_CACHE "event-id-here"
```

### Clear Cache

```bash
npx wrangler kv:key delete --binding EVENT_CACHE "event-id-here"
```

## Architecture Notes

This implementation uses:
- **Cloudflare Workers**: Serverless execution environment
- **Cloudflare KV**: Distributed key-value storage for event cache
- **Cron Triggers**: Scheduled execution (no external scheduler needed)
- **Native Fetch API**: No external HTTP libraries needed
- **Lightweight HTML Parsing**: Regex-based (no DOM parser needed)

The code is optimized for the Workers environment:
- No Node.js-specific APIs
- Minimal dependencies
- Efficient KV usage
- Fast cold starts

## Migration from Node.js Version

If migrating from the previous Node.js version:
1. Event cache is now in Cloudflare KV (persistent, distributed)
2. Configuration is via environment variables (not config.json)
3. Scheduling is handled by Cloudflare Cron Triggers
4. No need to keep a process running - completely serverless!

## Contributing

Issues and pull requests welcome!

## Credits

This code was forked from [edsu/anon](https://github.com/edsu/anon) (originally for monitoring Wikipedia edits). All credit for the original architecture goes to the original developers.

## License

[CC0](LICENSE) - Public Domain Dedication
