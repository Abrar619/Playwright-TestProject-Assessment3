# Open Library – Playwright UI + API Test Suite

Automated test suite covering UI search, API validation, and cross-layer
consistency for [Open Library](https://openlibrary.org).

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Installation](#installation)
3. [Environment variables](#environment-variables)
4. [Running the tests](#running-the-tests)
5. [Viewing the report](#viewing-the-report)
6. [Project structure](#project-structure)
7. [Handling optional fields & site variability](#handling-optional-fields--site-variability)

---

## Prerequisites

| Tool | Minimum version |
|---|---|
| [Node.js](https://nodejs.org) | 18 LTS |
| npm | 9 |

---

## Installation

```bash
# 1 – clone or unzip the project, then enter the folder
cd Playwright-TestProject

# 2 – install Node dependencies (includes @playwright/test)
npm install

# 3 – download browser binaries required by Playwright
npx playwright install --with-deps
```

---

## Environment variables

All variables are **optional**; sensible defaults are hard-coded so the suite
runs without any configuration.

| Variable | Default | Purpose |
|---|---|---|
| `UI_BASE_URL` | `https://openlibrary.org` | Base URL for browser tests |
| `API_BASE_URL` | `https://openlibrary.org` | Base URL for API tests |
| `SEARCH_TERM` | `The Hobbit` | Fixed search term used across all specs |
| `NONSENSE_TERM` | `xqzxqzxqzxqzxqz9999rarely_matches` | Negative-test query |

Set them in your shell before running:

```powershell
# Windows PowerShell
$env:SEARCH_TERM = "Dune"
npx playwright test
```

```bash
# macOS / Linux
SEARCH_TERM="Dune" npx playwright test
```

---

## Running the tests

### Run the full suite (all browsers)

```bash
npx playwright test
```

### Run on a single browser

```bash
npx playwright test --project=chromium
npx playwright test --project=firefox
npx playwright test --project=webkit
```

### Run a single spec file

```bash
# Task A – UI tests
npx playwright test tests/ui-search.spec.ts

# Task B – API tests
npx playwright test tests/api-search.spec.ts

# Task C – API ↔ UI consistency
npx playwright test tests/api-ui-consistency.spec.ts

# Task D – Filter / sort (API parameters)
npx playwright test tests/filter-sort.spec.ts
```

### Run with a visible browser (headed mode)

```bash
npx playwright test --headed --project=chromium
```

### Debug a failing test interactively

```bash
npx playwright test --debug tests/ui-search.spec.ts
```

---

## Viewing the report

After each run Playwright generates an HTML report in `playwright-report/`.

```bash
npx playwright show-report
```

The report opens in your default browser and shows:
- Pass / fail counts per spec and browser.
- Screenshots and traces attached to failed tests.
- Console output captured during each test.

---

## Project structure

```
├── pages/
│   ├── SearchPage.ts          # POM – Open Library home page (search form)
│   └── ResultsPage.ts         # POM – Search results page
├── helpers/
│   └── apiHelper.ts           # HTTP wrapper for /search.json
├── tests/
│   ├── ui-search.spec.ts      # Task A – UI search results validation
│   ├── api-search.spec.ts     # Task B – API response validation
│   ├── api-ui-consistency.spec.ts  # Task C – API ↔ UI cross-check
│   ├── filter-sort.spec.ts    # Task D – API query parameters
│   └── example.spec.ts        # Playwright starter (kept for reference)
├── playwright.config.ts
├── package.json
├── README.md
└── TEST_PLAN.md
```

---

## Handling optional fields & site variability

### Optional `author_name` / author display

The Open Library catalogue contains millions of records with incomplete
metadata.  Both the API (`author_name`) and the UI (`.bookauthor` element) may
be absent for a given work.

**API tests** check `author_name !== undefined` before asserting its contents,
accepting absence as valid.

**UI tests** check whether the `.bookauthor` DOM element is present before
reading its text; if it isn't, the test simply skips the author assertion for
that row.

### Search result ordering

Catalogue updates, new editions, and ranking algorithm tweaks can change the
order of results between runs.

- Assertions use **structural checks** (type, non-empty, count ≥ N) rather than
  positional matches.
- The API-to-UI consistency check uses a **substring / contains** match across
  the first 20 UI results rather than checking an exact rank.

### UI selector stability

All selectors target semantic HTML attributes or well-established class names
(`li.searchResultItem`, `h3`, `.bookauthor`) that have been stable across
multiple Open Library redesigns.  No XPaths or position-based CSS selectors are
used.

### Network reliability

The public Open Library site can be slow.  A 30 s navigation timeout and a 15 s
action timeout are configured globally.  Playwright's built-in retry-ability
means element assertions wait automatically; no `page.waitForTimeout` calls are
used.
