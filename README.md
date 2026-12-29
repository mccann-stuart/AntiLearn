# Vacation Maximiser

A simple web application to help you find the most efficient way to use your annual leave. This tool calculates the best time to book your vacation days to get the longest possible breaks by strategically combining them with public holidays and weekends.

## Features

*   **Optimal Vacation Planning**: Automatically calculates the best combination of leave blocks to maximize your time off.
*   **Location Holidays**: Supports England & Wales, Scotland, Northern Ireland, Qatar, the UAE, Saudi Arabia, Canada, and all 50 U.S. states individually.
*   **Custom Holidays**: Add your own non-working days (company shutdowns, birthdays, local events) per location.
*   **Weekend Selection**: Choose weekend patterns (Sat/Sun or Fri/Sat) per location.
*   **Interactive Calendar**: A full-year calendar view that highlights weekends, bank holidays, and your booked leave days.
*   **Customizable Allowance**: Adjust your annual leave allowance to match your employer's policy.
*   **Year Selection**: Plan your vacations for the current year and future years.
*   **Smart Insights**: Heatmap efficiency hints, bridge-day highlights, and year-over-year comparisons.
*   **Export to Calendar**: Download an iCal (.ics) file for your booked leave blocks.
*   **Persistent Plans**: Saves your plan to `localStorage` and restores it on return visits.
*   **Share Your Plan**: Generate a unique link to share your optimized leave schedule with others.
*   **Light and Dark Themes**: Follows your system appearance by default, with a remembered manual toggle.

## Status (as of 2026-12-21)

*   Core optimizer, multi-location holiday logic, custom holidays, export, heatmap, year-over-year insights, shareable plans, and system-aware themes are implemented.
*   Frontend is static in `public/` and runs without a backend; shared date, location, U.S. federal holiday, and North American public-holiday filtering logic lives in `public/holiday_shared.js` and is reused by `lib/`, `worker.mjs`, and `scripts/update_holidays.mjs`.
*   International Support: Active for Qatar, UAE, Saudi Arabia, Canada, and all 50 U.S. states using automated data refreshes.
*   North America holiday accuracy: Canada and U.S. locations exclude non-holiday observances, religious-only observances, optional/restricted holidays, half-days, and non-national regional/public-service dates at both dataset refresh time and browser runtime, and Tallyfy shifted observed dates are applied cleanly.
*   Security hardening: Share/localStorage plan payloads now validate real calendar dates and integer allowance/year values before reaching optimizer or export paths.
*   UI hardening: Dynamic share-button copied states preserve text-only accessible names, compact allowance fields avoid clipping three-digit values, and the custom-holiday panel is constrained to the main page width.
*   Tests: `npm test` runs unit tests across application logic, worker configuration, dataset building, security headers, and XSS prevention.
*   Deployment uses `worker.mjs` to serve holiday data from KV, refresh it weekly, and add security headers and caching to its own responses. Static files in `public/` get the same security headers from `public/_headers`.

## Getting Started

### Local Development

To get a local copy up and running, open the `public/index.html` file in your web browser:

```bash
cd AntiLearn
open public/index.html
# or on Linux: xdg-open public/index.html
```

### Tests

Development requires Node.js `^22.22.2 || ^24.15.0 || >=26.0.0` for the current jsdom dependency.

```bash
npm install
npm test
```

Both npm (`package-lock.json`) and pnpm (`pnpm-lock.yaml`) lockfiles are maintained in sync.

Production dependency audit:

```bash
npm audit --omit=dev
```

### Production Deployment

This application is configured for deployment on Cloudflare Workers:

```bash
# Install Wrangler CLI (if not already installed)
pnpm add -g wrangler

# Deploy to Cloudflare
pnpm exec wrangler deploy
```

## Usage

1.  **Set Your Allowance**: Enter your total annual leave allowance in the "Allowance" input field.
2.  **Select a Year**: Choose the year you want to plan for from the dropdown menu.
3.  **Choose a Location**: Pick the country/region to load its holiday calendar.
4.  **Pick Weekend Pattern**: Select Sat/Sun or Fri/Sat as your weekend.
5.  **View Recommendations**: The "Top 3 Smartest Breaks" section shows the three breaks in your plan that give the most days off per day of leave, in date order.
6.  **Customize Your Plan**: Click on any workday in the calendar to manually book or unbook a leave day.
7.  **Reset to Optimal**: Click the "Reset Plan" button to revert to the optimal plan at any time.

## How it Works

The application uses a simple but effective algorithm to find the best leave combinations:

1.  **Holiday Data**: It starts with a list of UK bank holidays, plus a dataset-backed holiday catalog for Qatar, the UAE, Saudi Arabia, Canada, and all 50 U.S. states.
2.  **Candidate Generation**: It iterates through every workday of the year and calculates the potential time off for various leave durations (e.g., taking 3, 4, 5 days off).
3.  **Efficiency Scoring**: Each potential leave block is scored based on its efficiency (total days off / leave days used).
4.  **Combination Finding**: The algorithm then searches for a balanced annual combination of non-overlapping leave blocks that fit within the selected year, prioritising full allowance use before maximising total time off.

The calendar heatmap rates each free workday by the days off that booking it would add to your plan: the day itself plus any neighbouring weekend or holiday that is not already part of a booked break. A day you have already booked shows the efficiency of the break it belongs to.

A plan is saved in the browser for the year it was made for. If you open the app after that year has ended, it builds a new plan for the current year with your saved allowance, location, weekend pattern, and custom holidays.

## Holiday Data Refresh

The Cloudflare Worker schedules a weekly refresh to rebuild the dataset-backed holiday catalog from Calendarific and Tallyfy. Persian Gulf countries request national and religious holidays, while Canada (`type=national`) and U.S. locations (`type=national` baseline plus `type=local` state overlays) filter out non-holiday observances, religious-only observances, optional/restricted holidays, half-days, and non-national regional/public-service entries so only actual public holidays affect leave planning. Each U.S. state combines the calculated federal-holiday baseline with filtered provider data and state-specific public holidays. The same filtering and calculated U.S. federal baseline also run in the browser, keeping cached or legacy KV datasets accurate immediately. The latest dataset is stored in KV and served directly from KV, and the browser keeps a cached copy as a fallback if the network request fails.

Calendarific requests run with bounded concurrency and retry HTTP 429 responses with backoff. Each build records request success metrics. If fewer than 90% of the expected Calendarific requests succeed, scheduled and manual publication fail without writing KV, leaving the last-good dataset in place.

For local development or manual refreshes, run:

```bash
calendarific=your_key pnpm run populate-kv
```

Deploys do not repopulate remote KV automatically. Keep holiday dataset refreshes explicit so a deploy from a machine without the Calendarific key cannot overwrite production KV with a degraded fallback dataset.

In Cloudflare, store the Calendarific key in a Secrets Store secret named `calendarific` and ensure it is bound in `wrangler.toml` via `secrets_store_secrets`.

If a refresh reports HTTP 401 or 429 failures, confirm the configured secret and inspect the Calendarific dashboard for the key's plan and remaining request quota before retrying.

For local dev, prefer adding `calendarific=...` to `.dev.vars` (and keep it out of git).

### Triggering a refresh by hand

`POST /api/refresh-holidays` starts the same full refresh as the weekly schedule. A refresh makes several hundred Calendarific requests, so the route is switched off until you give the Worker a token, and it only accepts requests that present that token:

```bash
pnpm exec wrangler secret put HOLIDAY_REFRESH_TOKEN
```

```bash
curl -X POST -H "Authorization: Bearer $HOLIDAY_REFRESH_TOKEN" https://your-domain.example/api/refresh-holidays
```

Use a long random value for the token. The route answers `202` when a refresh starts, `401` for a missing or wrong token, `429` if a refresh was started in the last ten minutes, and `503` while no token is configured. The app itself has no refresh shortcut.

## Security Notes

*   Shared plan URLs are base64url-encoded JSON. The decoder rejects oversized payloads, unsupported locations/weekend presets, non-integer allowances/years, and impossible dates such as `2025-02-29`.
*   Custom holiday names are rendered with `textContent`, not HTML, and holiday dates must be real `YYYY-MM-DD` calendar dates.
*   Every response carries CSP, frame-denial, referrer-policy, permissions-policy, and HSTS headers. Cloudflare serves the files in `public/` without running the Worker, so those headers are declared twice: in `public/_headers` for static files and in `SECURITY_HEADERS` in `worker.mjs` for the Worker's own responses. `tests/static_headers.test.js` fails if the two drift apart. Worker error responses are also sent with `Cache-Control: no-store`.
*   The manual holiday refresh route requires a bearer token held in the `HOLIDAY_REFRESH_TOKEN` Worker secret. Keep it out of the repository and out of client code.
*   Calendarific secrets must stay in Cloudflare Secrets Store or local ignored env files. Logs should not include full outbound URLs or raw secret-binding exception messages.

## Future Roadmap

We are constantly working to improve the Vacation Maximiser. Here are some of the key features we are planning to implement:

*   **Progressive Web App (PWA)**: Support for offline capability, installability, and service workers.
*   **Team Collaboration**: Functionality to overlay multiple shared plans for group coordination and finding common free time.
*   **UI Personalization**: Further theme customization.

For a detailed breakdown of our development plan, please see [roadmap.md](roadmap.md).

## License

This project is licensed under the MIT License - see the [LICENSE.md](LICENSE.md) file for details.
