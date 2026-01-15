axios       = require 'axios'
cheerio     = require 'cheerio'
Twit        = require 'twit'
Mastodon    = require 'mastodon-api'
AtprotoAPI  = require('@atproto/api')
minimist    = require 'minimist'
schedule    = require 'node-schedule'

BskyAgent = AtprotoAPI.BskyAgent
argv = minimist process.argv.slice(2), default: config: './config.json'

# Store previously seen events to detect changes
eventCache = {}

# Parse the emergency alerts page
parseEmergencyAlerts = (html) ->
  $ = cheerio.load(html)
  alerts = []

  # Find all alert rows in the table
  $('tr').each (i, row) ->
    cells = $(row).find('td')
    if cells.length >= 4
      type = $(cells[0]).text().trim()
      severity = $(cells[1]).text().trim()
      location = $(cells[2]).text().trim()
      lastUpdated = $(cells[3]).text().trim()

      # Extract link if available
      link = $(cells[0]).find('a').attr('href')
      if link and not link.startsWith('http')
        link = 'https://emergency.vic.gov.au' + link

      if type and location
        alerts.push
          type: type
          severity: severity
          location: location
          lastUpdated: lastUpdated
          link: link
          id: "#{location}-#{type}".replace(/\s+/g, '-')

  return alerts

# Fetch emergency alerts from the website
fetchEmergencyAlerts = (url) ->
  try
    response = await axios.get(url, timeout: 30000)
    return parseEmergencyAlerts(response.data)
  catch error
    console.error 'Error fetching emergency alerts:', error.message
    return []

# Format alert message for social media
formatAlertMessage = (alert, isUpdate = false) ->
  prefix = if isUpdate then 'UPDATE: ' else 'NEW: '
  message = "#{prefix}#{alert.type}\n"
  message += "Location: #{alert.location}\n"
  message += "Severity: #{alert.severity}\n"
  if alert.link
    message += "More info: #{alert.link}"
  return message

# Post to Twitter/X
postToTwitter = (twitter, message) ->
  return new Promise (resolve, reject) ->
    twitter.post 'statuses/update', status: message, (err, data, response) ->
      if err
        reject(err)
      else
        resolve(data)

# Post to Mastodon
postToMastodon = (mastodon, message) ->
  return new Promise (resolve, reject) ->
    mastodon.post 'statuses', status: message, (err, data) ->
      if err
        reject(err)
      else
        resolve(data)

# Post to Bluesky
postToBluesky = (agent, message) ->
  try
    await agent.post
      text: message
      createdAt: new Date().toISOString()
    return true
  catch error
    throw error

# Post update to all enabled platforms
postUpdate = (platforms, message) ->
  promises = []

  if platforms.twitter?.enabled and platforms.twitter.client
    promises.push postToTwitter(platforms.twitter.client, message)
      .then -> console.log 'Posted to Twitter/X'
      .catch (err) -> console.error 'Twitter/X error:', err.message

  if platforms.mastodon?.enabled and platforms.mastodon.client
    promises.push postToMastodon(platforms.mastodon.client, message)
      .then -> console.log 'Posted to Mastodon'
      .catch (err) -> console.error 'Mastodon error:', err.message

  if platforms.bluesky?.enabled and platforms.bluesky.client
    promises.push postToBluesky(platforms.bluesky.client, message)
      .then -> console.log 'Posted to Bluesky'
      .catch (err) -> console.error 'Bluesky error:', err.message

  await Promise.allSettled(promises)

# Check for new or updated alerts
checkForUpdates = (config, platforms) ->
  console.log "Checking for emergency alerts at #{new Date().toISOString()}..."

  alerts = await fetchEmergencyAlerts(config.emergencyUrl)

  for alert in alerts
    # Filter by severity if configured
    if config.filters?.severityLevels
      continue unless alert.severity in config.filters.severityLevels

    cachedAlert = eventCache[alert.id]

    if not cachedAlert
      # New alert
      console.log "New alert detected: #{alert.type} at #{alert.location}"
      message = formatAlertMessage(alert, false)
      await postUpdate(platforms, message) unless argv.noop
      eventCache[alert.id] = alert
    else if cachedAlert.lastUpdated != alert.lastUpdated
      # Updated alert
      console.log "Updated alert: #{alert.type} at #{alert.location}"
      message = formatAlertMessage(alert, true)
      await postUpdate(platforms, message) unless argv.noop
      eventCache[alert.id] = alert

# Initialize social media clients
initializePlatforms = (config) ->
  platforms = {}

  # Twitter/X
  if config.platforms?.twitter?.enabled
    try
      platforms.twitter =
        enabled: true
        client: new Twit
          consumer_key: config.platforms.twitter.consumer_key
          consumer_secret: config.platforms.twitter.consumer_secret
          access_token: config.platforms.twitter.access_token
          access_token_secret: config.platforms.twitter.access_token_secret
      console.log 'Twitter/X client initialized'
    catch error
      console.error 'Failed to initialize Twitter/X:', error.message

  # Mastodon
  if config.platforms?.mastodon?.enabled
    try
      platforms.mastodon =
        enabled: true
        client: new Mastodon
          access_token: config.platforms.mastodon.access_token
          api_url: config.platforms.mastodon.api_url
      console.log 'Mastodon client initialized'
    catch error
      console.error 'Failed to initialize Mastodon:', error.message

  # Bluesky
  if config.platforms?.bluesky?.enabled
    try
      agent = new BskyAgent(service: 'https://bsky.social')
      await agent.login
        identifier: config.platforms.bluesky.identifier
        password: config.platforms.bluesky.password
      platforms.bluesky =
        enabled: true
        client: agent
      console.log 'Bluesky client initialized'
    catch error
      console.error 'Failed to initialize Bluesky:', error.message

  return platforms

main = ->
  config = require(argv.config)

  # Initialize platforms
  platforms = await initializePlatforms(config)

  # Set polling interval (default 5 minutes)
  pollInterval = config.pollInterval or 300000

  console.log "Starting VicEmergency alert monitor..."
  console.log "Polling interval: #{pollInterval/1000} seconds"
  console.log "Monitoring: #{config.emergencyUrl}"

  # Initial check
  await checkForUpdates(config, platforms)

  # Schedule recurring checks
  setInterval ->
    checkForUpdates(config, platforms).catch (error) ->
      console.error 'Error during update check:', error.message
  , pollInterval

if require.main == module
  main().catch (error) ->
    console.error 'Fatal error:', error
    process.exit(1)

exports.parseEmergencyAlerts = parseEmergencyAlerts
exports.formatAlertMessage = formatAlertMessage
exports.run = main
