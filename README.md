# RequestMaster

A modern Chrome MV3 extension for modifying HTTP headers and URL query parameters using Declarative Net Request (DNR). Built with TypeScript, Vite, and comprehensive testing.

## Features

- **Header Modification**: Add, set, remove, and append HTTP headers
- **URL Parameter Manipulation**: Add, replace, and remove query parameters
- **Profile Management**: Group rules by project/environment with export/import
- **Rule Filtering**: Filter rules by URL patterns, resource types, HTTP methods, and initiator domains
- **Priority System**: Control rule execution order with configurable priorities
- **Modern UI**: Clean, intuitive options page with tabbed interface
- **Comprehensive Testing**: Unit tests, integration tests, and E2E tests with Playwright

## Architecture

### Core Components

1. **Domain Model** (`src/shared/rules.ts`)
   - TypeScript interfaces for HeaderRule and UrlParamRule
   - Validation functions and conflict detection
   - Pure functions with no Chrome API dependencies

2. **DNR Translation Layer** (`src/shared/dnr-translator.ts`)
   - Converts domain rules to Chrome DNR rules
   - Stable rule ID generation
   - Minimal diff computation for efficient updates

3. **Background Service Worker** (`src/background/`)
   - `rules-manager.ts`: Core business logic for rule management
   - `index.ts`: Chrome extension entry point with message handling
   - Storage integration and DNR rule application

4. **Options UI** (`src/options/`)
   - `index.html`: Modern HTML interface with tabs and forms
   - `index.ts`: Complete UI logic with form validation and Chrome messaging

5. **Profile Management** (`src/shared/profiles.ts`)
   - Profile creation, switching, and management
   - Export/import functionality with JSON serialization
   - Storage integration with sync/local preferences

### Build System

- **Vite**: Fast build tool with TypeScript support
- **Vitest**: Unit testing framework
- **Playwright**: E2E testing with Chrome extension support
- **ESLint**: Code quality and consistency

## Development Setup

### Prerequisites

- Node.js 18+
- npm or yarn
- Chrome browser for testing

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd requestmaster

# Install dependencies
npm install

# Install Playwright browsers
npx playwright install chromium
```

### Development Commands

```bash
# Start development server
npm run dev

# Build for production
npm run build

# Run unit tests
npm test

# Run E2E tests
npm run e2e

# Start echo server for testing
npm run echo-server
```

## Project Structure

```
requestmaster/
├── src/
│   ├── shared/
│   │   ├── rules.ts              # Domain model and validation
│   │   ├── rules.test.ts         # Unit tests for rules
│   │   ├── dnr-translator.ts     # DNR rule translation
│   │   ├── dnr-translator.test.ts # Unit tests for translation
│   │   ├── profiles.ts           # Profile management
│   │   └── profiles.test.ts      # Unit tests for profiles
│   ├── background/
│   │   ├── rules-manager.ts      # Core rule management logic
│   │   ├── rules-manager.test.ts # Unit tests for rule manager
│   │   └── index.ts              # Service worker entry point
│   └── options/
│       ├── index.html            # Options page HTML
│       └── index.ts              # Options page logic
├── e2e/
│   ├── echo-server.spec.ts       # Echo server tests
│   └── integration.spec.ts       # Integration tests
├── echo-server.js                # Test echo server
├── manifest.json                 # Chrome extension manifest
├── vite.config.ts               # Build configuration
├── playwright.config.ts         # E2E test configuration
├── package.json                 # Dependencies and scripts
└── README.md                    # This file
```

## Implementation Steps

### Step 0: Scaffold MV3 Extension ✅
- Created manifest.json with required permissions
- Set up Vite build system with TypeScript
- Structured src/ with background, options, and shared directories
- Added basic service worker and options page stubs

### Step 1: Rules Domain Model ✅
- Defined TypeScript interfaces for HeaderRule and UrlParamRule
- Implemented validation functions for all rule properties
- Added conflict detection for header rules
- Created comprehensive unit tests with 100% coverage

### Step 2: DNR Translation Layer ✅
- Built translator functions to convert domain rules to DNR rules
- Implemented stable rule ID generation using hash functions
- Added RuleRegistry for tracking rule mappings
- Created unit tests for translation correctness

### Step 3: Background Service Worker ✅
- Implemented RulesManager class with full CRUD operations
- Added message handling for UI communication
- Integrated with Chrome storage APIs
- Created unit tests with dependency injection

### Step 4: Options UI ✅
- Built modern HTML interface with tabs for headers/params
- Implemented complete form validation and rule editing
- Added Chrome messaging for background communication
- Created responsive UI with proper error handling

### Step 5: Profiles and Storage ✅
- Implemented ProfileManager with full profile lifecycle
- Added export/import functionality with JSON serialization
- Integrated profile switching with DNR updates
- Created comprehensive unit tests

### Step 6: E2E with Playwright ✅
- Set up Playwright configuration for Chrome extension testing
- Created echo server for capturing and verifying requests
- Implemented 10 comprehensive E2E tests
- Verified real browser behavior and request handling

### Step 7: Final Integration Testing ✅
- Created black-box integration tests
- Verified end-to-end functionality
- Tested concurrent operations and error handling
- Ensured data integrity across operations

## Usage

### Loading the Extension

1. Build the extension:
   ```bash
   npm run build
   ```

2. Open Chrome and go to `chrome://extensions/`

3. Enable "Developer mode" in the top right

4. Click "Load unpacked" and select the `dist/` folder

5. The extension should appear in your extensions list

### Using the Extension

1. Click the extension icon or go to `chrome://extensions/` and click "Options"

2. Use the tabbed interface to create header or URL parameter rules

3. Configure filters, priorities, and operations

4. Save rules and test them on target websites

### Creating Rules

**Header Rules:**
- Add custom headers to requests
- Modify existing headers
- Remove unwanted headers
- Filter by URL patterns, methods, and resource types

**URL Parameter Rules:**
- Add query parameters to URLs
- Replace existing parameters
- Remove parameters
- Transform URLs dynamically

## Testing

### Unit Tests
```bash
npm test
```
- 74 unit tests covering all core functionality
- Tests for validation, translation, and business logic
- Pure functions with no external dependencies

### E2E Tests
```bash
npm run e2e
```
- 20 end-to-end tests with Playwright
- Real browser testing with echo server
- Integration testing for complete workflows

### Test Coverage

- **Rules Domain**: Validation, conflict detection, priority ordering
- **DNR Translation**: Rule conversion, ID generation, diff computation
- **Background Logic**: CRUD operations, storage integration, messaging
- **Profile Management**: Creation, switching, export/import
- **UI Integration**: Form validation, Chrome messaging, error handling
- **E2E Scenarios**: Request capture, concurrent operations, error handling

## API Reference

### Rule Types

```typescript
interface HeaderRule {
  id: string;
  enabled: boolean;
  priority: number;
  conditions: RuleConditions;
  operations: HeaderOperation[];
  ruleType: 'header';
}

interface UrlParamRule {
  id: string;
  enabled: boolean;
  priority: number;
  conditions: RuleConditions;
  operations: UrlParamOperation[];
  ruleType: 'urlParam';
}
```

### Message Protocol

Background script accepts these message types:
- `getRules`: Retrieve all rules
- `addRule`: Add a new rule
- `updateRule`: Update existing rule
- `deleteRule`: Remove a rule
- `toggleRule`: Enable/disable rule
- `getProfiles`: Get all profiles
- `createProfile`: Create new profile
- `setActiveProfile`: Switch active profile
- `exportProfile`: Export profile to JSON
- `importProfile`: Import profile from JSON

## Performance Considerations

- **Minimal DNR Updates**: Uses diff computation to update only changed rules
- **Efficient Storage**: Sync storage for metadata, local storage for large payloads
- **Lazy Loading**: Rules loaded on demand and cached appropriately
- **Debounced Updates**: Storage changes are debounced to prevent thrashing

## Security

- **Host Permissions**: Narrowly scoped to user-specified domains only
- **Input Validation**: All user inputs validated before processing
- **Safe Defaults**: Extension starts with no active rules
- **User Consent**: All modifications require explicit user configuration

## Browser Compatibility

- Chrome 88+ (MV3 support)
- Edge 88+ (Chromium-based)
- Other Chromium-based browsers with MV3 support

## Contributing

1. Fork the repository
2. Create a feature branch
3. Write tests for new functionality
4. Ensure all tests pass
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Acknowledgments

- Built following Chrome Extension MV3 best practices
- Inspired by ModHeader and Requestly extensions
- Uses modern web development tools and testing frameworks