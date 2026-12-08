# Testing

Run `npm ci`, `npm run format:check`, `npm run lint`, `npm run coverage`, `npm run build`, `npx playwright install chromium` and `npm run e2e`. For a fresh public-site run, set `CHECKER_URL` to the HTTPS project directory with a trailing slash. Set `CHECKER_ENGINE=firefox` or `CHECKER_ENGINE=webkit` after installing that browser. `CHECKER_BROWSER=chrome` selects the installed Chromium channel.

Unit tests cover position-specific errors, known and unfamiliar classifications, original text preservation, Unicode, imported file bounds, reversible safe-prefix handling, and generated identifier cases. The browser suite exercises form states, guide interaction, filter/search/sort, download content, clipboard denial, failed import, oversized pastes, refresh privacy, 1–1,000 identifiers and the supported widths plus landscape. Axe scans the populated 375 and 1440 pixel views.

The browser test attaches time from starting the Validate action to the first result reaching the DOM. It includes Playwright overhead, which makes it a conservative interaction threshold rather than CPU time. The separate browser profile uses a fresh page context per run. For CI results and the public deployment, see the [workflow runs](https://github.com/ashenfrost0/filesure-cin-llpin-checker/actions/workflows/check-and-deploy.yml).
