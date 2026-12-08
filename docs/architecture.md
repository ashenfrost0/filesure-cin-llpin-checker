# Architecture

```mermaid
flowchart LR
  Input["Text, clipboard or local file"] --> App["React form and batch state"]
  App --> Engine["TypeScript shape validator"]
  Codes["Sourced state and company codes"] --> Engine
  Engine --> Rows["Typed rows and batch totals"]
  Rows --> View["Search, sort, pagination and results"]
  Rows --> Reports["CSV and JSON downloads"]
```

React holds the editor, checked batch, search and pagination in memory. A generation counter prevents an earlier file or clipboard operation from replacing a more recent user action. The input, result table and interactive format guide use separate components. Both layouts share the result markup and display labels and text next to status icons.

The validator divides each CIN candidate into the six fields by fixed offsets. It uses anchored regular expressions for segment shape, looks up known codes in constant-time maps, and keeps the first physical line for each normalised value in a Map. For input with N code units and R nonblank rows, batch processing takes O(N) time and O(N + R) space. Filtering scans the searchable fields of R rows. Identifier sorting takes O(R log R) comparisons. Twenty rows are rendered per page.

The importer reads a size-bounded UTF-8 file. The CSV parser scans quotes and delimiters once and rejects ambiguous headers or a multiline identifier. The exporter serialises the full batch. JSON preserves original values. CSV is spreadsheet-oriented and visibly prefixes potentially interpreted text.

GitHub Actions checks pushes to main and pull requests. The deployment job publishes the static Vite output only after the check job succeeds. The production site has no backend.
