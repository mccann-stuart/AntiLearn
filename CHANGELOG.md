# Changelog

## Unreleased

### Highlights

- Static files now ship with the security headers: added `public/_headers`, because Cloudflare serves files in `public/` without running the Worker, so the Worker's CSP, HSTS, and frame-denial headers were not reaching the page, scripts, or styles. A test keeps `public/_headers` and the Worker's `SECURITY_HEADERS` identical.
- Fixed saved plans going stale: changing the year, location, weekend pattern, or allowance, adding or removing a custom holiday, and pressing Reset Plan all saved the old bookings before the new plan had been computed, so a reload restored the previous plan.
- Fixed the new-year rollover: a plan saved for an earlier year is replaced by a plan for the current year instead of being counted as "Days Used" on a calendar that could not show it, and bookings from any other year are dropped from a restored plan.
- "Top 3 Smartest Breaks" now shows the three most efficient breaks in the plan (days off per day of leave) instead of the three earliest.
- Reworked the heatmap rating: a free workday is rated by the days off that booking it would add, so days next to an existing break are no longer over-rated, and a booked day shows the efficiency of its break. `getDayInsight().efficiency` changes meaning accordingly; `totalDaysOff` and `bridge` are unchanged.
- `POST /api/refresh-holidays` now requires a bearer token from the new `HOLIDAY_REFRESH_TOKEN` Worker secret and is disabled until that secret is set. The previous check relied on request headers that any client can send. Removed the Ctrl+D refresh shortcut from the app, which also overrode the browser's bookmark shortcut on Windows and Linux.
- Fixed Canadian and American non-holiday public dates (religious observances, civic/local observances, optional/restricted holidays, half-days, and non-national Canadian regional/public-service entries) impacting leave planning, both during Calendarific/Tallyfy dataset builds and at browser runtime for cached datasets.
- Applied Tallyfy `observed_date` shifts accurately for observed weekday holidays and kept cross-year observances out of mismatched year buckets.
- Deduplicated shared date validation, location definitions, U.S. federal holiday calculation, and public-holiday filtering into `public/holiday_shared.js`, deduplicated internal helpers in `public/app.js`, consolidated `CALENDARIFIC_ENV_KEYS`, and extracted shared Worker Fetch API test polyfills.
- Accepted and updated development dependencies (`jsdom` 31.3.0, `wrangler` 4.176.2), removed the obsolete `undici` downgrade override, removed the empty `process.env` file, and removed the unused Maven entry from `.github/dependabot.yml`.
- Added a system-aware light and dark theme with an accessible, remembered manual toggle.
- Hardened shared plan and localStorage ingestion by requiring real `YYYY-MM-DD` calendar dates plus integer allowance/year values before state is applied.
- Preserved accessible share-button icon markup when the button temporarily changes to the copied state.
- Tightened UI layout by constraining the custom holiday panel to the main content width and preventing compact allowance clipping.
- Aligned package metadata with the MIT license declared in `LICENSE.md`.

### Key PRs

- [#368](https://github.com/mccann-stuart/AntiLearn/pull/368) `Bump jsdom from 30.1.3 to 31.3.0`

## Week ending 2026-04-19

### Highlights

- No new commits or pull request merges landed this week.

### Key PRs

- None.

## Week ending 2026-04-12

### Highlights

- No new commits or pull request merges landed this week.

### Key PRs

- None.

## Week ending 2026-04-05

### Highlights

- No new commits or pull request merges landed this week.

### Key PRs

- None.

## Week ending 2026-03-29

### Highlights

- Hardened the app by fixing a DOM-based XSS path tied to `innerHTML` usage and stopping API keys from leaking into error logs.
- Reduced calendar computation overhead by optimizing date parsing, dynamic-programming allocation and loop structure, and top-candidate selection.
- Improved accessibility and UI clarity with better feedback for dynamic interactions and loading states, clearer disabled-export guidance, and hiding decorative button emojis from screen readers.

### Key PRs

- [#153](https://github.com/mccann-stuart/AntiLearn/pull/153) `🔒 Sentinel: Fix DOM-based XSS via innerHTML`
- [#159](https://github.com/mccann-stuart/AntiLearn/pull/159) `🎨 Palette: Add accessible feedback for dynamic interactions`
- [#160](https://github.com/mccann-stuart/AntiLearn/pull/160) `⚡ Bolt: Optimize date string parsing`
- [#161](https://github.com/mccann-stuart/AntiLearn/pull/161) `🛡️ Sentinel: [CRITICAL] Fix API Key Leakage in Error Logs`
- [#162](https://github.com/mccann-stuart/AntiLearn/pull/162) `🎨 Palette: Add accessible loading states to spinner`
- [#164](https://github.com/mccann-stuart/AntiLearn/pull/164) `🎨 Palette: Add tooltip explaining disabled export button`
- [#165](https://github.com/mccann-stuart/AntiLearn/pull/165) `⚡ Bolt: Optimize DP array allocation and loop hoisting in findBestCombination`
- [#169](https://github.com/mccann-stuart/AntiLearn/pull/169) `🎨 Palette: [Accessibility] Hide button emojis from screen readers`
- [#170](https://github.com/mccann-stuart/AntiLearn/pull/170) `⚡ Bolt: [Optimize selectTopCandidates performance via pre-allocated arrays and manual shifts]`

## Week ending 2026-03-22

### Highlights

- Hardened client-side rendering and caching by replacing `innerHTML` assignments with native DOM methods and fixing CDN cache poisoning on error responses.
- Reduced calendar generation and rendering overhead by hoisting dynamic-programming loop conditions, minimizing DOM reflows, tightening candidate selection, and using a `Set` for holiday merging.
- Improved mobile and accessibility polish with iOS safe-area and PWA metadata, better calendar alignment, broader ARIA labeling and tooltip coverage, clearer share and copy feedback, and added `showToast` DOM update tests.

### Key PRs

- [#138](https://github.com/mccann-stuart/AntiLearn/pull/138) `🛡️ Sentinel: Refactor innerHTML assignments to native DOM methods`
- [#143](https://github.com/mccann-stuart/AntiLearn/pull/143) `🛡️ Sentinel: [HIGH] Fix CDN Cache Poisoning on Error Responses`
- [#140](https://github.com/mccann-stuart/AntiLearn/pull/140) `feat(ux): add iOS safe area padding and PWA meta tags`
- [#142](https://github.com/mccann-stuart/AntiLearn/pull/142) `perf(ui): minimize DOM reflows in calendar rendering`
- [#146](https://github.com/mccann-stuart/AntiLearn/pull/146) `⚡ Bolt: Optimize selectTopCandidates with bounded binary insertion`
- [#150](https://github.com/mccann-stuart/AntiLearn/pull/150) `⚡ Bolt: optimize holiday merging using Set-based lookup`
- [#152](https://github.com/mccann-stuart/AntiLearn/pull/152) `🎨 Palette: [UX improvement] Add ARIA label to Copied state and tooltips to icon-only buttons`

## Week ending 2026-03-13

### Highlights

- Hardened plan parsing and persistence by fixing DoS paths in unsanitized local storage handling and `decodePlanString`, then adding missing `Cache-Control` headers on 405 error responses.
- Reduced calendar hot-path work by inlining candidate deduplication, optimizing `selectTopCandidates` sorting allocations, and simplifying the "Today" date check in the render loop.
- Polished calendar interactions on touch devices with tap feedback, sticky-hover fixes, grid micro-interactions, and clearer hover and focus states for custom holiday controls.

### Key PRs

- [#121](https://github.com/mccann-stuart/AntiLearn/pull/121) `⚡ Bolt: Inline Candidate Deduplication`
- [#122](https://github.com/mccann-stuart/AntiLearn/pull/122) `🛡️ Sentinel: [MEDIUM] Fix DoS vulnerability in decodePlanString`
- [#125](https://github.com/mccann-stuart/AntiLearn/pull/125) `🛡️ Sentinel: [HIGH] Fix Persistent DoS via Unsanitized Local Storage`
- [#126](https://github.com/mccann-stuart/AntiLearn/pull/126) `🎨 Palette: Mobile touch interaction polish (sticky hover fix + tap feedback)`
- [#127](https://github.com/mccann-stuart/AntiLearn/pull/127) `perf: optimize \`selectTopCandidates\` sorting allocations`
- [#128](https://github.com/mccann-stuart/AntiLearn/pull/128) `🛡️ Sentinel: [MEDIUM] Fix missing Cache-Control on 405 error responses`
