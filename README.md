# FileSure CIN & LLPIN Checker

[![Check and deploy](https://github.com/ashenfrost0/filesure-cin-llpin-checker/actions/workflows/check-and-deploy.yml/badge.svg?branch=main)](https://github.com/ashenfrost0/filesure-cin-llpin-checker/actions/workflows/check-and-deploy.yml)

[Open the live checker](https://ashenfrost0.github.io/filesure-cin-llpin-checker/)

An internship assignment demonstration for checking and decoding Indian corporate identifiers. Enter one CIN or LLPIN per line. The checker runs in your browser and works without an account, API key, or backend.

Results show the entity type, listing indicator, state, incorporation year and company classification directly. An amber **Verify codes** status flags a structurally valid CIN with unfamiliar codes. LLPINs contain a letter series and serial digits. Use the supplied assignment examples `L17110MH1973PLC019786` and `AAA-1234` to explore the format guide.

## Data flow

```mermaid
flowchart LR
  Input["Paste or local file"] --> Validator["TypeScript validator"]
  Validator --> Results["React results and code warnings"]
  Results --> Export["Full-batch CSV and JSON"]
```

## Run locally

Use Node.js 24 LTS and npm.

```sh
npm ci
npm run dev
```

Open the local address Vite prints. Load the synthetic samples or import a UTF-8 TXT or CSV file, then select **Validate**. Expand **Details** to see the original input, decoded fields, corrections and warnings. Search, filter and sort the batch. Both downloads include all checked rows.

Multi-column CSV imports require one heading named **Identifier**, **Original input**, or **Original**. A single-column file may omit the heading. The batch limit is 1,000 nonblank lines and 100,000 UTF-16 code units. The file limit is 1 MiB.

## Architecture

- `src/App.tsx` owns form state, result controls, counts, and responsive results.
- `src/components/FormatGuide.tsx` provides interactive CIN and LLPIN examples.
- `src/validation/index.ts` is a browser-independent, typed batch validator. `codes.ts` contains code mappings and historical labels.
- `src/io/index.ts` handles local file decoding, CSV parsing and safe downloads.
- `src/styles.css` provides the layout, keyboard focus styles, and mobile cards.
- `tests/` covers validation and file handling. `e2e/` exercises the production build.
- `.github/workflows/check-and-deploy.yml` checks changes and deploys successful main builds.

## Checks

```sh
npm run format:check
npm run lint
npm run coverage
npm run build
npx playwright install chromium
npm run e2e
npm audit --audit-level=high
```

Set `CHECKER_BROWSER=chrome` to use installed Chrome. Set `CHECKER_URL` to the deployed HTTPS address with a trailing slash to run the same browser tests against production.

## Deployment

Use **Settings → Pages → Source → GitHub Actions** in the public repository. Push to `main` and open the deployment environment linked from **Actions → Check and deploy**. The same static build can be hosted with Netlify or Vercel using `npm run build` and output directory `dist`. The Vite asset base is relative so GitHub Pages project URLs work.

## Research and quality

- [Desktop screenshot](docs/screenshots/desktop.png) and [mobile screenshot](docs/screenshots/mobile.png)
- [Validation rules and research](docs/validation.md)
- [Security, accessibility, and test approach](docs/quality.md)
- [Architecture](docs/architecture.md) · [Testing](docs/testing.md) · [Assignment requirements](docs/requirement-traceability.md) · [Known limitations](docs/limitations.md)

Format validation checks what the supplied identifier encodes. Verify existence, current status and changes in [MCA master data](https://www.mca.gov.in/content/mca/global/en/mca/master-data/MDS.html).
