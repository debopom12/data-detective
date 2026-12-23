# Data Detective

Data Detective profiles a CSV and shows missing values, duplicate rows, outliers and relationships between numeric columns. This AI-assisted project uses deterministic statistics. The Next.js and offline dashboards analyze files in the browser. A separate Python server provides a local alternative.

## Turso edition · start here

This edition adapts the [Vercel Turso Per User Starter](https://vercel.com/templates/next.js/turso-per-user-starter) ([notrab's source](https://github.com/notrab/turso-per-user-starter/tree/590144a5891cf5817373098034189b750f4d9047)) for CSV investigations. The centered start page, aquamarine and rich black palette, Clerk routes and per-user database pattern come from the starter. Its to-do example is replaced with reviewed analysis summaries. The dashboard now has matching dark and light themes. Guest mode requires no accounts or keys.

### Run the web app

Use Node.js 22 or 24 with npm. In the extracted folder run:

```sh
cd web
npm ci
npm run dev
```

Open http://127.0.0.1:3000 and select **Open dashboard** (**Continue as guest** when Clerk is configured). The direct guest entry point for the latest UI is [http://127.0.0.1:3000/dashboard](http://127.0.0.1:3000/dashboard). Use this route for the history and save controls. The standalone HTML and Python modes only include the analyzer.

Choose a CSV, click **Save summary**, review the counts, then select **Save for this session**. Reopen **History** to review or delete summaries. Guest history is held in memory and clears on reload or navigation. Theme preferences persist in the browser. For a local production check, stop the development server and run `npm run build` followed by `npm start`.

### Enable accounts and private history

1. Copy `web/.env.example` to `web/.env.local`. Keep secrets out of source control and client code.
2. Create a Clerk application. Fill in NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY from the same instance. Set up the app origin and allow the desired sign-in methods in Clerk. Sign in before analyzing a file to keep your session.
3. Use a dedicated Turso group. Set TURSO_ORG to the organization slug, TURSO_API_TOKEN to a platform token, TURSO_GROUP to the group name and TURSO_GROUP_AUTH_TOKEN to a token for that group. Both Clerk keys enable authentication. Without storage credentials the dashboard stays in session-only mode.
4. Restart the app after configuration. Rebuild if using production mode. Sign up, save a summary, reload and review History. Verify a second account starts with an empty history. Database provisioning on the first confirmed save uses your Turso plan. No seed database or webhook is required. Schema creation is automatic.
5. CSV analysis runs in the browser. The app saves only row, column, missing cell, duplicate row and outlier counts plus the server timestamp and record ID. History shows the latest 100 records. Delete removes a record. Deleting a Clerk account does not remove its Turso database. Before public deployment, plan cleanup, rate limits and signup restrictions to control provisioning costs. This project has not been deployed.

### Web development

- `web/app` contains the landing page, dashboard shell, account pages and authenticated summaries API. `web/lib` handles validation, server-side database selection from the Clerk identity and Drizzle queries.
- Update the root HTML, CSS and JavaScript, then run `python build_standalone.py` from the project root. This refreshes both embedded HTML files. The web analyzer defaults to dark mode. The original local launchers default to light mode.
- In `web`, run `npm test` for local storage and isolation checks. Run `node tests/browser.cjs` after a production build without Clerk keys, with Playwright and Chromium available. Set CHROMIUM_PATH if needed. Real Clerk and Turso services require a separate configured smoke test.

## Credits and verification scope

The Turso starter linked above informed the design and account architecture. Its referenced revision contains no license file. The upstream checkout and demo assets are excluded. The [Studio Admin MIT notice](STUDIO-ADMIN-LICENSE.txt) applies to that upstream project only.

Automated account tests use simulated provisioning and separate in-memory databases. Live Clerk sign-in, production Turso provisioning and cross-account isolation on the hosted services require independent verification with configured accounts.

## Original local app

The v2 interface adapts the layout and neutral styling of the [Studio Admin template on Vercel](https://vercel.com/templates/next.js/next-js-and-shadcn-ui-admin-dashboard) ([source project](https://github.com/arhamkhnz/next-shadcn-admin-dashboard), MIT). The sidebar, tabs, metric cards, chart panels, responsive layouts and light/dark switches were reimplemented in plain HTML, CSS and JavaScript to keep the Python app dependency-free. The Python and standalone modes work independently of the optional Next.js app. Nothing is deployed on Vercel.

## Open instantly (no installation)

Double-click `Data-Detective.html` in the extracted folder, or download the standalone HTML by itself and open it in Chrome or Edge. Its CSS, JavaScript, icons, sample data and offline analytics engine are embedded in the same file. The demo uses a JavaScript implementation of the profiling rules; CSVs never leave the browser.

## Run the Python version (Windows or any computer with Python 3.10+)

On Windows, double-click `Start-Data-Detective.bat` to start Python and automatically open the dashboard. For a manual launch:

1. Download or clone the source and open a terminal in the project folder.
2. Run `python app.py` (or `py app.py` on Windows).
3. Open <http://127.0.0.1:8000> in your browser. A synthetic sample loads automatically. Stop with Ctrl+C.

The Python mode requires no pip packages, database, internet access or API keys. If port 8000 is occupied, run `python app.py --port 8001`.

## Features

- CSV upload or drag-and-drop; synthetic retail sample
- Missing values, exact duplicate rows, numeric outlier flags
- Column explorer: numeric histogram, mean, median, quartiles, ranges; text category counts
- Pearson correlations for numeric pairs with at least three overlapping observations
- First 12 records with search and clear controls, and downloadable JSON report (column profiles, categories, correlations; no raw preview)
- Responsive dashboard with light/dark theme, collapsible sidebar, column-type and missing-value filters, signed correlation bars and empty/error states

## Method

- Python's CSV reader handles quoted commas, escaped quotes and UTF-8 BOMs. A header row with unique nonblank column names is required. Ragged rows are rejected.
- Only blank/whitespace cells count as missing. Zero is an observed value. Literal labels such as NA are preserved.
- A column is numeric when every nonblank cell parses as a finite number within the supported magnitude range. Numeric IDs can therefore count as numeric; interpret them with care.
- Duplicate count means extra copies of identical rows; nothing is removed automatically.
- A numeric value outside Q1 − 1.5 × IQR or Q3 + 1.5 × IQR is flagged when at least four observations exist. Quartiles are linearly interpolated. These flags are not proof of errors.
- Pearson correlation uses pairwise complete observations, skips constant columns, and evaluates at most the first 20 numeric columns. Top eight by absolute correlation are shown; association does not establish causation.
- Input limits: 4 MiB, 25,000 data rows, 100 columns. Local development server binds to loopback; it is not intended as a public production server. Analysis occurs in memory; the app does not persist uploaded CSV files. The JSON report may still contain sensitive category labels and summaries, so review it before sharing.

## Test

Run from the repository root. Use Python 3.10+ on PATH as `python`. For browser tests, install Playwright locally with `npm install --no-save --package-lock=false playwright` and run `npx playwright install chromium`. The dashboard itself has no Playwright dependency.

- `node test_offline.cjs` checks analytics parity and invalid input.
- `OFFLINE=1 node test_controls.cjs` runs the controls against the browser engine on POSIX shells.

- `python -m unittest -v`: eight Python analytics/API checks.
- `node test_controls.cjs`: 12 interface control checks using a simulated DOM and the actual Python HTTP endpoints. Requires Node.js only for the tests; the application itself requires Python only.
- Optional real-browser integration suite: install Playwright in a developer environment and its Chromium browser, then run `node test_ui.cjs`. Set `CHROMIUM_PATH` to an installed Chromium executable if needed. This automated suite requires a locally installed browser; the standalone version received a separate real-Chrome manual check.

Run `python build_standalone.py` after changing UI source to regenerate both dashboard files.

## Source map

- `analyze.py`: CSV parsing and analytics
- `app.py`: local HTTP server and JSON API
- `index.html`, `style.css`, `ui.js`: dashboard and visualization
- `sample.csv`: fictional retail records with a blank, duplicate and anomaly
- `test_analyze.py`: deterministic checks and endpoint smoke tests
- `test_controls.cjs`: real-API simulated UI checks
- `test_ui.cjs`: optional real-browser checks
- `offline.js`: standalone offline analytics implementation
- `build_standalone.py`: embeds all assets and scripts in one HTML file
- `test_offline.cjs`: engine parity checks
- `Data-Detective.html`: independent single-file dashboard
- `Start-Data-Detective.bat`: Windows launcher

## Demo

Load the fictional sample, explain why the repeated Pen record is only a candidate for deduplication, inspect the revenue histogram, and show the relationship between units and revenue. Then upload a new CSV and export the investigation report.

This is a statistical data-profiling prototype, not an ML model or a guarantee of data validity.
