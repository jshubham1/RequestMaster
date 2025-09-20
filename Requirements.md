### README.md
This project defines a modern Chrome MV3 request interceptor named "RequestMaster" that adds/modifies/removes HTTP headers and transforms URL query parameters using Declarative Net Request (DNR), with separate rule types, granular filters, and profile management for safe, reproducible testing and usage.[2][3]

#### Why this design
- DNR is the MV3-compliant way to modify headers and redirect/transform requests, offering rule-based performance, privacy, and stability over blocking webRequest listeners.[2]
- Feature parity targets the core of ModHeader and Requestly (header editing, URL/param rules, filters, profiles), while staying minimal and safe by default.[3][4]
- The execution plan follows Claude Code agentic best practices: small steps, aggressive iteration, rigorous tests, and continuous self-review for correctness and maintainability.[5][1]

### Ground rules for the agent
- Write code that is concise, performant, zero redundant or duplicate, and 100% functioning; prefer pure modules for logic and keep UI and storage thin.[1]
- After each change, run tests, then review and improve if needed before proceeding; never defer testing to later steps.[1]
- Use DNR dynamic/session rules for live editing and a minimal, typed rules engine abstracted from Chrome APIs for unit testability.[2]
- Produce exactly one README.md in the repo; do not generate additional readmes, guides, or docs files.[1]

### Architecture
- MV3 extension with: manifest.json, a lightweight background service worker for DNR rule updates, an options page with separate “Headers” and “Params” tabs, and optional popup for quick toggles.[2]
- Storage uses chrome.storage.sync for small, shareable profiles and chrome.storage.local for larger transient data; design within sync quotas and keep payloads minimal.[6]
- Rules split by type: HeaderRules (modifyHeaders action) and UrlParamRules (urlTransform via redirect/transform), each with independent filters, priorities, enable flags, and scopes.[2]

### External references
- DNR API and rule actions/conditions: modifyHeaders, redirect/urlTransform, conditions (urlFilter/regexFilter, resourceTypes, methods, initiatorDomains, tabIds), and priority.[2]
- Example features and UX expectations come from ModHeader and Requestly (header edits, params, filters, profiles, quick toggles).[4][3]
- Agentic workflow and iteration discipline come from Claude Code best practices and related materials.[7][1]

***

## Step 0 — Scaffold MV3
Goal: Create a minimal MV3 extension with required permissions and empty UI scaffolds.[2]

- Manifest: permissions “declarativeNetRequest”, “storage”; host_permissions kept empty by default and added narrowly during tests; register background service worker; declare options page.[2]
- Build system: Vite or esbuild with TypeScript strict mode; structure src/{background,options,shared} with shared pure modules.[1]
- Test: Load unpacked in chrome://extensions and confirm service worker starts without errors; commit a passing baseline.[2]

Example manifest.json (minimal starter) :[2]
```json
{
  "manifest_version": 3,
  "name": "Header & Param Rules",
  "version": "0.1.0",
  "permissions": ["declarativeNetRequest", "storage"],
  "declarative_net_request": { "rule_resources": [] },
  "background": { "service_worker": "background.js" },
  "options_page": "options.html",
  "action": { "default_title": "Rules Toggle" }
}
```

Testing notes: Ensure the background service worker is present; some Playwright setups rely on it to fetch extension ID reliably.[8][9]

***

## Step 1 — Rules domain model (pure)
Goal: Define TypeScript types and validation for HeaderRules and UrlParamRules, separate and minimal, with filters and priorities.[2]

- HeaderRule: id, enabled, priority, conditions (urlFilter/regexFilter, resourceTypes, methods, initiatorDomains, tab/window scope), operations (add/set/remove/append) with name/value.[2]
- UrlParamRule: id, enabled, priority, conditions, operations (add/replace/remove param) expressed as DNR-compatible urlTransform or redirect target.[2]
- Tests: Unit tests (Vitest/Jest) for schema validation, defaulting, conflict detection (e.g., duplicate headers vs append), and priority ordering; zero Chrome APIs used here.[1]

Rationale: Keeping rules pure enables fast iteration and high test coverage without browser context.[1]

***

## Step 2 — DNR translation layer
Goal: Convert domain rules → DNR dynamic/session rules via chrome.declarativeNetRequest.updateDynamicRules/updateSessionRules; batch updates atomically.[2]

- Implement translators: HeaderRule → modifyHeaders entries for requestHeaders/responseHeaders; UrlParamRule → redirect/urlTransform with query transforms.[2]
- Respect DNR priority, and avoid collisions by assigning stable ruleIds derived from domain ids; maintain a registry to diff and apply minimal updates.[2]
- Tests: Unit tests for translation correctness (inputs → DNR rule JSON) and for minimal-diff updates; use fixtures to verify stable ruleIds and priority handling.[2]

Rationale: DNR is declarative; correctness depends on accurate translation and predictable priorities.[2]

***

## Step 3 — Background service worker
Goal: Wire storage, translators, and DNR updates in background; expose a safe message API for the options UI.[2]

- On startup: read rules from storage, compute DNR rules, then updateDynamicRules in one batch; listen to storage changes and apply diffs.[6][2]
- Provide message commands: addRule, updateRule, toggleRule, deleteRule, reorderPriority, applyProfile; validate inputs using shared schemas.[6][1]
- Tests: Unit tests via dependency injection (mock storage and DNR APIs) to verify batching and idempotency; assert no duplicate rules and minimal updates.[2]

Rationale: Centralizing mutation in background keeps UI thin and prevents drift and race conditions.[1]

***

## Step 4 — Options UI (Headers/Params)
Goal: Options page with two clean tabs: Header Rules and URL/Param Rules; creation/editing forms, enable toggles, filter editors, and priority drag handles.[3][4]

- Keep UI minimal; validate on the client using shared schemas; on save, message background for atomic updates; reflect effective priority in the list.[1]
- Provide separate filters per rule type: URL filters/regex, resource types (xhr/fetch/script/image), HTTP methods, initiator scope; avoid host_permissions until user supplies targets.[2]
- Tests: Component tests for form validation and state; integration tests that mock background messaging to assert correct payloads on user actions.[1]

Rationale: Separation prevents accidental cross-type complexity and improves discoverability and safety.[2]

***

## Step 5 — Profiles and storage
Goal: Profiles to group rules by project/environment with export/import and safe sync defaults.[3][6]

- Store profiles metadata and activeProfileId in chrome.storage.sync; large rule payloads can remain in local with profile pointers if necessary.[6]
- Export/import as a single JSON with versioned schema; validate on import; never auto-enable rules for unknown hosts on import.[1]
- Tests: Unit tests for serialization and migration; e2e tests toggling profiles and verifying DNR updates atomically.[6][2]

Rationale: Profiles mirror common workflows seen in ModHeader/Requestly while remaining compact and safe.[4][3]

***

## Step 6 — E2E with Playwright
Goal: Verify real browser behavior: headers/params are modified for matching requests and untouched otherwise.[9][10]

- Launch Chromium with extension via Playwright persistent context or extension fixture; pass --disable-extensions-except and --load-extension flags as needed.[9]
- Spin up a local echo server (Node/Express) to capture request headers and query; navigate to URLs that match rules and assert server received expected headers/params.[10]
- Tests should cover: enable/disable rules, priority conflicts, resource type filters, methods, initiator scoping, and profile switches.[10][9]

Rationale: Only full-browser tests catch DNR conditions and scoping behaviors precisely.[9]

Playwright reference for Chrome extensions and fixtures :[8][9]
```ts
// playwright.config.ts (sketch)
projects: [{
  name: 'chromium',
  use: { channel: 'chrome' }
}];
```

***

## Step 7 — Final integration testing
Goal: Black-box test from UI to background to DNR to network against the echo server with multiple profiles.[10][9]

- Scenario 1: Add request header via HeaderRule; assert it appears only on matched URL/resourceType/method and not on others.[9][2]
- Scenario 2: Add/replace/remove query params via UrlParamRule; assert effective URL seen by server reflects transforms and that non-matching requests are unchanged.[10][2]
- Scenario 3: Conflicting rules with different priorities; assert higher priority wins deterministically; toggle to confirm dynamic updates are applied.[9][2]
- Scenario 4: Profile switch; assert old DNR rules removed and new set applied in one batch without leaks to other hosts.[6][2]

Rationale: End-to-end proves correctness, safety, and user-facing guarantees under realistic conditions.[9]

***

## Code quality and performance
- Prefer DNR over blocking webRequest; batch add/remove rules via updateDynamicRules or updateSessionRules; avoid frequent thrashing; debounce storage changes.[2]
- Keep logic in shared pure modules; UI and background should be thin glue; this maximizes testability and iteration speed under agentic workflows.[1]
- Store only metadata in sync, respect quotas, and avoid syncing large rule arrays; keep host permissions narrow and user-controlled.[6]

***

## Deliverables policy
- Output exactly one file named README.md at repo root that includes architecture, steps, and commands; do not generate additional README variants or duplicates anywhere.[1]
- The agent must self-review each iteration, improve code as needed, and run tests before advancing to the next step; do not skip or compress steps.[1]

***

## Appendix — Minimal DNR examples
- Header modify rule (requestHeaders): translate to action.type=“modifyHeaders” with requestHeaders add/set/remove/append entries.[2]
- URL param transform: use redirect with urlTransform.queryTransform to add/replace/remove params while preserving path and other parts.[2]

For broader inspiration on UX and rule organization, reference ModHeader and Requestly feature sets while preserving the lean scope here.[4][3]

[1](https://www.anthropic.com/engineering/claude-code-best-practices)
[2](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest)
[3](https://chromewebstore.google.com/detail/modheader-modify-http-hea/idgpnmonknjnojddfkpgkljpfnnfcklj?hl=en)
[4](https://docs.requestly.com/general/http-interceptor/browser-extension)
[5](https://github.com/anthropics/claude-code)
[6](https://developer.chrome.com/docs/extensions/reference/api/storage)
[7](https://www.anthropic.com/news/claude-3-7-sonnet)
[8](https://github.com/kelseyaubrecht/playwright-chrome-extension-testing-template)
[9](https://playwright.dev/docs/chrome-extensions)
[10](https://railsware.com/blog/test-chrome-extensions/)
[11](https://claude.com/solutions/agents)
[12](https://claude.ai)
[13](https://www.anthropic.com/engineering/writing-tools-for-agents)
[14](https://www.youtube.com/watch?v=nItsfXwujjg)
[15](https://www.linkedin.com/pulse/data-synchronization-chrome-extensions-serhii-kokhan-pdf3f)
[16](https://www.reddit.com/r/ClaudeAI/comments/1k5slll/anthropics_guide_to_claude_code_best_practices/)
[17](https://www.browserstack.com/docs/automate/playwright/chrome-extension-testing)
[18](https://stackoverflow.com/questions/29062657/synchronizing-sync-and-local-chrome-storage)
[19](https://developer.chrome.com/docs/extensions/mv2/reference/storage)
[20](https://docs.claude.com/s/claude-code)
[21](https://playwright.dev/python/docs/chrome-extensions)
[22](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/storage/sync)
[23](https://www.deeplearning.ai/short-courses/claude-code-a-highly-agentic-coding-assistant/)