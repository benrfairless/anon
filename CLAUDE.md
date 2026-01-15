# CLAUDE.md - AI Assistant Documentation

## Project Overview

**anon** is a Node.js/CoffeeScript application that monitors Wikipedia for anonymous edits made from specific IP address ranges and tweets about them. It's a fork of [@edsu/anon](https://github.com/edsu/anon) and is inspired by [@parliamentedits](https://twitter.com/parliamentedits).

**Primary Purpose**: Track and publicize anonymous Wikipedia edits originating from Australian government departments and organizations.

**Key Features**:
- Real-time Wikipedia edit monitoring via IRC
- IP range matching (supports both array ranges and CIDR notation)
- Automatic tweeting when edits from configured IP ranges are detected
- CoffeeScript-based implementation

## Repository Structure

```
/home/user/anon/
├── anon.coffee              # Main application logic
├── test.coffee              # Test suite (Mocha + Chai)
├── bin/
│   └── anon                 # Executable entry point
├── package.json             # NPM dependencies and scripts
├── config.json.template     # Configuration template
├── .travis.yml              # CI configuration
├── .gitignore               # Git ignore patterns
├── README.md                # User-facing documentation
└── LICENSE                  # CC0 public domain license
```

## File Descriptions

### anon.coffee (Main Application - Lines 1-63)

The core application file containing:

**Key Functions**:
- `ipToInt(ip)` (lines 8-12): Converts IP address string to integer for comparison
- `compareIps(ip1, ip2)` (lines 14-23): Compares two IP addresses (-1, 0, or 1)
- `isIpInRange(ip, block)` (lines 25-29): Checks if IP is in a range (supports arrays or CIDR)
- `isIpInAnyRange(ip, blocks)` (lines 31-35): Checks if IP matches any configured range
- `main()` (lines 37-53): Main application loop that listens to Wikipedia changes

**Architecture Flow**:
1. Load configuration from config.json
2. Initialize Twitter client (Twit) with OAuth credentials
3. Initialize Wikipedia changes listener (WikiChanges) with IRC nickname
4. Listen for edit events
5. For anonymous edits, check if IP matches any configured range
6. Tweet when match is found

**Exports** (lines 59-62): Functions are exported for testing purposes

### test.coffee (Test Suite - Lines 1-51)

**Test Structure**:
- Uses Mocha test framework with Chai assertions
- Tests three main functions: `compareIps`, `isIpInRange`, `isIpInAnyRange`
- Includes regression test for Issue #12 (false positive bug)

**Coverage**:
- IP comparison logic
- Range matching (both array and CIDR formats)
- Edge cases and boundary conditions

### bin/anon (Executable - Lines 1-8)

Simple executable wrapper that:
- Sets up CoffeeScript environment
- Resolves correct path to anon.coffee
- Executes main function

### config.json.template (Configuration Template)

**Required Fields**:
- `nick`: IRC nickname for Wikipedia monitoring
- `consumer_key`, `consumer_secret`: Twitter OAuth app credentials
- `access_token`, `access_token_secret`: Twitter OAuth user credentials
- `ranges`: Object mapping organization names to IP ranges

**IP Range Formats**:
1. Array format: `["start_ip", "end_ip"]`
2. Single IP: `["ip_address"]`
3. CIDR notation: Supported via Netmask library

**Current Organizations** (Australian government):
- Department of Parliamentary Services
- NSW Parliament
- Department of Immigration and Border Protection
- Australian Electoral Commission
- Australian Taxation Office
- DFAT (Department of Foreign Affairs and Trade)
- Parliament of Victoria
- Department of Social Services

## Dependencies

### Production Dependencies:
- **twit**: Twitter API client for posting tweets
- **wikichanges**: Wikipedia recent changes monitor (IRC-based)
- **coffee-script**: CoffeeScript compiler
- **minimist**: Command-line argument parser
- **netmask**: CIDR notation IP range support

### Development Dependencies:
- **mocha**: Test framework
- **chai**: Assertion library

## Development Workflow

### Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Create config.json**:
   ```bash
   cp config.json.template config.json
   # Edit config.json with Twitter credentials and IP ranges
   ```

3. **Run tests**:
   ```bash
   npm test
   ```

### Running the Application

**Normal mode** (tweets enabled):
```bash
./bin/anon
# or with custom config:
./bin/anon --config=/path/to/config.json
```

**No-op mode** (testing, no tweets):
```bash
./bin/anon --noop
```

### Testing

```bash
npm test
# Runs: mocha --colors --reporter spec --compilers coffee:coffee-script/register test.coffee
```

## Code Conventions

### CoffeeScript Style

1. **Indentation**: 2 spaces
2. **Function definitions**: Use arrow syntax `->` and `=>`
3. **Conditionals**: Write without parentheses (CoffeeScript style)
4. **Variable naming**: camelCase
5. **Comprehensions**: Use CoffeeScript list comprehensions where appropriate

### Key Patterns

**IP Comparison Math** (anon.coffee:11):
```coffeescript
result += n*Math.pow(255,i) for n,i in octets.reverse()
```
This converts IP octets to comparable integers.

**Polymorphic Range Checking** (anon.coffee:25-29):
Supports both array-based ranges and CIDR notation through type checking.

**Event-Driven Architecture**:
Uses WikiChanges listener callback pattern (anon.coffee:41).

## Common AI Assistant Tasks

### Adding New IP Ranges

1. **Location**: Edit `config.json` (or template)
2. **Format**: Add to `ranges` object:
   ```json
   "Organization Name": [
     ["start_ip", "end_ip"],
     ["another_start", "another_end"]
   ]
   ```
3. **CIDR Support**: Can also use `"192.168.1.0/24"` format
4. **Validation**: Run tests to ensure IP comparison logic works

### Modifying Tweet Format

**Location**: anon.coffee:47
```coffeescript
status = edit.page + ' Wikipedia article edited anonymously by ' + name + ' ' + edit.url
```

**Available Variables**:
- `edit.page`: Wikipedia page title
- `edit.url`: URL to the edit
- `name`: Organization name from config
- `edit.user`: IP address of editor

### Debugging IP Range Issues

1. **Check IP comparison**: Use `compareIps` function (exported for testing)
2. **Verify range format**: Arrays vs CIDR notation
3. **Test with known IPs**: Add test cases to test.coffee
4. **Edge cases**: Be aware of issue #12 - false positives in range checking

### Adding Tests

**Location**: test.coffee
**Pattern**:
```coffeescript
describe 'feature name', ->
  it 'test description', ->
    assert.isTrue/isFalse/equal expectedValue, actualValue
```

## Git Workflow

### Branch Strategy
- **Development Branch**: `claude/add-claude-documentation-OhPT7`
- **Main Branch**: (inherited from upstream fork)
- All changes should be committed to the development branch

### Commit Guidelines
1. Use descriptive commit messages
2. Reference issue numbers if applicable
3. Keep commits focused and atomic

### Push Requirements
- Use: `git push -u origin claude/add-claude-documentation-OhPT7`
- Branch must start with `claude/` and match session ID
- Retry on network failures (exponential backoff: 2s, 4s, 8s, 16s)

## Configuration Notes

### Twitter API Setup

Requires Twitter Developer account with:
1. Consumer API keys (app-level)
2. Access tokens (user-level)
3. OAuth 1.0a authentication

### Wikipedia Monitoring

- Uses IRC to monitor recent changes
- Connects to Wikimedia IRC servers
- Requires unique nickname (set in config)
- Only processes anonymous edits (IP-based)

## Security Considerations

1. **config.json**: MUST be gitignored (contains secrets)
2. **IP ranges**: Public information, safe to commit
3. **Twitter credentials**: Never commit to repository
4. **Rate limits**: Twitter API has rate limits, application handles errors

## Troubleshooting

### Common Issues

1. **Twitter API errors**: Check credentials and rate limits
2. **IRC connection issues**: Check network/firewall settings
3. **False positives**: Review IP comparison logic (see issue #12)
4. **CoffeeScript compilation**: Ensure coffee-script dependency is installed

### Debug Mode

Run with `--noop` flag to:
- Disable actual tweeting
- See console output of matched edits
- Test configuration without side effects

## Testing Before Changes

**Always run tests before committing**:
```bash
npm test
```

Expected output: All tests passing (green)

## License

CC0-1.0 (public domain dedication) - Code can be freely used, modified, and redistributed without attribution requirements.

## External References

- Original project: https://github.com/edsu/anon
- Inspiration: [@parliamentedits](https://twitter.com/parliamentedits)
- Production use: [@congressedits](https://twitter.com/congressedits)
- IP data source: https://www.robtex.com/as/as45442.html

## Important Notes for AI Assistants

1. **Read before modifying**: Always read existing code before suggesting changes
2. **Test coverage**: Add tests for new functionality
3. **CoffeeScript syntax**: Respect CoffeeScript conventions
4. **Configuration**: Never hardcode credentials, use config.json
5. **Backwards compatibility**: Maintain existing API for exported functions
6. **IP range format**: Support both array and CIDR notation
7. **Error handling**: Twitter API calls include error callbacks
8. **No over-engineering**: Keep solutions simple and focused
9. **Documentation**: Update this file when making structural changes
10. **Security**: Never commit secrets or credentials
