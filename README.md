# VicEmergency Alert Monitor

[![Build Status](https://secure.travis-ci.org/edsu/anon.png)](http://travis-ci.org/edsu/anon)

A Node.js application that monitors [VicEmergency](https://emergency.vic.gov.au) for new and updated emergency alerts, posting them to social media platforms including X (Twitter), Mastodon, and Bluesky.

## Features

- 🔄 Polls VicEmergency alerts page every 5 minutes (configurable)
- 🆕 Detects new emergency events
- 📝 Monitors updates to existing events
- 🌐 Multi-platform support:
  - X (formerly Twitter)
  - Mastodon
  - Bluesky
- 🎚️ Configurable severity filters
- 💾 Event caching to prevent duplicate posts

## Installation

```bash
npm install
```

## Configuration

1. Copy the configuration template:
   ```bash
   cp config.json.template config.json
   ```

2. Edit `config.json` with your credentials and preferences:

```json
{
  "pollInterval": 300000,
  "emergencyUrl": "https://emergency.vic.gov.au/public/textonly.html",
  "platforms": {
    "twitter": {
      "enabled": true,
      "consumer_key": "YOUR_CONSUMER_KEY",
      "consumer_secret": "YOUR_CONSUMER_SECRET",
      "access_token": "YOUR_ACCESS_TOKEN",
      "access_token_secret": "YOUR_ACCESS_TOKEN_SECRET"
    },
    "mastodon": {
      "enabled": true,
      "access_token": "YOUR_MASTODON_TOKEN",
      "api_url": "https://mastodon.social/api/v1/"
    },
    "bluesky": {
      "enabled": true,
      "identifier": "YOUR_HANDLE.bsky.social",
      "password": "YOUR_APP_PASSWORD"
    }
  },
  "filters": {
    "severityLevels": ["Extreme", "Moderate", "Minor"],
    "eventTypes": ["all"]
  }
}
```

### Platform Setup

#### X (Twitter)
1. Create a Twitter Developer account at https://developer.twitter.com
2. Create a new app and generate API keys
3. Add the keys to your config.json

#### Mastodon
1. Log into your Mastodon instance
2. Go to Preferences > Development > New Application
3. Generate an access token with write permissions
4. Add the token and your instance API URL to config.json

#### Bluesky
1. Create a Bluesky account at https://bsky.app
2. Generate an app password in Settings > Advanced > App Passwords
3. Add your handle and app password to config.json

## Usage

Start the monitor:

```bash
npm start
```

Or use the binary directly:

```bash
./bin/anon
```

Test mode (doesn't post to social media):

```bash
./bin/anon --noop
```

Custom config file:

```bash
./bin/anon --config /path/to/config.json
```

## How It Works

1. The application fetches the VicEmergency text-only alerts page
2. Parses the HTML to extract emergency event details
3. Compares against cached events to detect:
   - New emergencies
   - Updates to existing emergencies (based on "Last Updated" timestamp)
4. Posts formatted updates to enabled social media platforms
5. Repeats every 5 minutes (or configured interval)

## Alert Format

Posts follow this format:

```
NEW: Emergency Warning - Bushfire
Location: Wye River, Kennett River
Severity: Extreme
More info: https://emergency.vic.gov.au/respond/...
```

Updates are prefixed with "UPDATE:" instead of "NEW:"

## Notes

This code was forked from https://github.com/edsu/anon (originally for monitoring Wikipedia edits). All credit for the original architecture goes to the original developers.

## License

* [CC0](LICENSE) public domain dedication
