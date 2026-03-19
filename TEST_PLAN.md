# Test Plan – Open Library Playwright Assessment

**Project:** Open Library UI + API Automated Tests  
**Version:** 1.0  
**Date:** March 2026  
**Author:** Abrar Ul Haq

---

## 1. Scope

This plan covers automated tests for the Open Library public site
(https://openlibrary.org) and its Search API (`/search.json`).

| Layer | In scope |
|---|---|
| UI (browser) | Homepage navigation, search submission, results-page structure |
| API | GET /search.json – success path, negative path, query parameters |
| Integrated | Cross-check: API top result appears in UI results list |

Manual exploratory testing and authenticated workflows are **out of scope**.

---

## 2. Test objectives

1. Confirm the search feature returns relevant, non-empty results for a known
   query.
2. Validate that the API response conforms to the documented schema.
3. Verify that API result data and UI display data are consistent.
4. Confirm query parameters (`limit`, `offset`, `fields`, `sort`) are honoured
   by the API.

---

## 3. Test environment

| Item | Detail |
|---|---|
| Browser | Chromium, Firefox, WebKit (via Playwright) |
| Node.js | 18 LTS |
| Framework | TypeScript + Playwright Test |
| Network | Public internet (no VPN or staging) |
| Fixed search term | "The Hobbit" |

---

## 4. Test cases

### Task A – UI Search Results Validation

| ID | Test case | Expected result |
|---|---|---|
| A-01 | Navigate to home and search for "The Hobbit" | URL changes to `/search`, no errors |
| A-02 | Count visible result rows | ≥ 5 rows displayed |
| A-03 | Title field in first 5 results | Each title is a non-empty string |
| A-04 | Author field in first 5 results (optional) | When present, non-empty string |

### Task B – API Search Validation

| ID | Test case | Expected result |
|---|---|---|
| B-01 | GET /search.json?q=The+Hobbit | HTTP 200, Content-Type: application/json |
| B-02 | numFound field | Positive integer |
| B-03 | docs array | Non-empty array |
| B-04 | Title field in first 5 docs | Present, non-empty string |
| B-05 | author_name field in first 5 docs | Absent OR non-empty string[] |
| B-06 | Negative: nonsense query | HTTP 200, numFound ≥ 0, docs array present |
| B-07 | Negative: nonsense query result size | numFound < 5 |

### Task C – API to UI Consistency

| ID | Test case | Expected result |
|---|---|---|
| C-01 | API docs[0].title in UI first 20 results | Contains match is true |
| C-02 | API top 3 titles in UI first 20 results | All 3 found (contains match) |

### Task D – API Query Parameters

| ID | Test case | Expected result |
|---|---|---|
| D-01 | limit=3 | docs.length ≤ 3 |
| D-02 | limit=7 | docs.length ≤ 7 |
| D-03 | limit=10 vs limit=3 | limit=10 returns more docs |
| D-04 | fields=title,key | Only title and key present; author_name absent |
| D-05 | offset=0 vs offset=5 (limit=5) | No overlap in work keys |
| D-06 | sort=editions desc | edition_count descending; field present |

---

## 5. Assertion strategy

| Scenario | Approach | Rationale |
|---|---|---|
| Result count | `count ≥ N` | Catalogue adds records; exact counts are brittle |
| Title content | `trim().length > 0` | Non-empty check survives minor copy changes |
| Author content | Presence-guard before assertion | Field is genuinely optional in OL data model |
| API-to-UI match | Case-insensitive contains within first 20 rows | Subtitle variants and truncation differ between layers |
| limit parameter | `docs.length <= requestedLimit` | Server may return fewer when total < limit |
| Pagination | Zero key overlap between pages | Unique work key is the stable identifier |

---

## 6. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Open Library site slow or unavailable | 30 s navigation timeout; CI can retry on failure |
| Selector breakage after site redesign | Selectors use ARIA roles and stable class names; logged in HTML report |
| Ranking changes reorder top results | API-to-UI check scans first 20 UI rows, not a fixed rank |
| Author absent for top result | Both UI and API tests guard presence before asserting value |
| nonsense term accidentally matches a record | Assert numFound < 5 rather than exactly 0 |

---

## 7. Deliverables

- `tests/ui-search.spec.ts` – Task A
- `tests/api-search.spec.ts` – Task B
- `tests/api-ui-consistency.spec.ts` – Task C
- `tests/filter-sort.spec.ts` – Task D
- `pages/SearchPage.ts`, `pages/ResultsPage.ts` – Page Object Models
- `helpers/apiHelper.ts` – API helper module
- `playwright.config.ts` – Project configuration
- `README.md` – Install, run, report instructions
- `TEST_PLAN.md` – This document
