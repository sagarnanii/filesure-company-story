# FileSure company story

A responsive report for the fictional Tarangini Packaging Private Limited. All company data comes from [the original filings](public/filings.json). The application uses React, TypeScript, Vite and Tailwind CSS. It needs no backend or API key.

## Run locally

Use Node.js 22.13 or later on a supported LTS release and npm. The production output is a static site.

```sh
npm ci
npm run dev
```

Run `npm run build` for type checking and the production build in `dist/`, then `npm run preview` to serve it locally.

## Test the report

Use a machine with Google Chrome installed. Install the Playwright WebKit browser once, then run the complete suite.

```sh
npx playwright install webkit
npm run check
npm run format:check
```

- `npm test` runs the Node data checks without a browser.
- `npm run test:e2e` starts a local preview of the existing build on port 4178. Set `REPORT_URL` to test an already deployed site instead.
- The browser suite covers desktop Chrome and a mobile WebKit viewport, touch and keyboard selection, source evidence, table values, disclosures, responsive widths from 320 to 1440 px, reduced motion, empty and invalid input, retry and pagination. It uses axe for automated WCAG checks. Synthetic test records are intercepted in the test browser and never sent to the site.

## Reading the report

- Hover, tap or use the arrow keys on either chart to inspect the same year in both panels. Select Table for exact rupees and margins.
- Open the warning, the year entries and Data notes for the reasoning behind the figures. Each year has a filing list. The header opens the complete register.
- The dark layout uses the system font, bundled Inter fallback, Lucide line icons and original SVG parcel artwork. The only blurred material is the sticky header. The page respects reduced motion.

## Handling the source

[report.ts](src/report.ts) validates records and groups them by the stated financial year. Events without a year use the April–March period containing their filing date. Amounts are normalised to rupees before calculating margins. The original JSON stays unchanged.

- Both S1081 entries match after date conversion and count once. A conflicting ID is excluded and flagged.
- S1171 revises S1166 for FY 2021–22. Both records remain available.
- The FY 2020–21 gap represents missing accounts. Board events remain in the timeline.
- S1239 reports ₹8.91 lakh and ₹77,000. The report preserves them. The warning marks revenue below one tenth of each neighbouring year's revenue as a possible unit discrepancy.
- The repayment in S1190 predates the registration in S1102. Lender and amount match, but no shared loan identifier establishes a balance.

The summary and timeline text in [story.ts](src/story.ts) are curated for this exact sample. A content checksum prevents stale narrative when data changes. A different dataset gets neutral filing-based headings until its editorial copy and version are reviewed. The checks in [report.test.ts](tests/report.test.ts) cover amounts, revisions, duplicates, incomplete input and long lists.

For static hosting, use the Vite preset, `npm run build` and output directory `dist`. No environment variables are required.
