# Security, accessibility, and quality

## Security and privacy

Identifier data lives in React state for the current page. Production makes no requests for validation and uses self-hosted fonts. There are no libraries for analytics or cross-site tracking. React renders all input as text, and user text is isolated with bdi in results. The build emits a Content Security Policy that restricts resources to the same origin where needed and blocks connections, form submission, object embeds and base URL changes.

TXT and CSV imports are read locally after extension, MIME and size checks. Decoding requires UTF-8 and rejects binary controls and malformed CSV quoting. Each exported CSV field is quoted and embedded quotes are doubled. Spreadsheet-sensitive cell values get a visible Text prefix, and JSON exports preserve original values. Treat exported files as user data. [OWASP CSV injection](https://owasp.org/www-community/attacks/CSV_Injection) · [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180)

GitHub Pages serves over HTTPS. It controls the HTTP response headers, so embedding protection through a frame-ancestors directive would require a host supporting custom response headers. The static CSP is an additional safeguard. Ordinary hosting request logs can include page access metadata. Hosted asset requests contain no pasted identifiers.

## Accessibility and responsiveness

Native form labels, tables, disclosure controls, buttons and select menus support keyboard operation. Focus rings, error text, live announcements and reduced-motion preferences are explicit. Results use the same underlying markup for desktop table and mobile cards. Playwright tests the production build at 320, 375, 768, 1024, 1440, and 1920 CSS pixels, with axe scans at 375 and 1440 pixels. Automated checks cover part of WCAG. Assistive-technology users can encounter browser-specific table semantics when cards stack on small displays.

## Performance and tests

The validator uses a single pass over the batch with a Map for duplicates. Pagination limits the visible table to 20 rows. Search and filtering scan at most 1,000 results. The 500-row browser check verifies rendered results within three seconds, including the runner's click and assertion overhead. Results depend on hardware and browser.

The unit suite uses synthetic identifiers throughout. Browser checks cover a mixed valid and invalid batch, sorting, filters, search, details, guide, import, both downloads, the 500-row path and width checks. CI blocks deployment if formatting, lint, type checks, coverage, browser tests, or a high-or-critical dependency audit fails.
