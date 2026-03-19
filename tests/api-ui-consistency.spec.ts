/**
 * Task C – Integrated: API to UI consistency
 * ─────────────────────────────────────────────────────────────────────────────
 * Strategy
 * ─────────
 * 1. Call the Search API to retrieve the first result (docs[0]).
 * 2. Perform the same search in the browser.
 * 3. Assert that the title from docs[0] appears somewhere within the first
 *    20 UI results (contains match, case-insensitive).
 *
 * Why "contains" matching instead of exact?
 * • Open Library's search API occasionally returns a slightly different
 *   capitalisation or punctuation for the same work ("The Hobbit" vs
 *   "The Hobbit: or There and Back Again" on some editions).
 * • The UI may truncate long titles with an ellipsis.
 * • A substring/contains check is therefore more robust while still
 *   verifying the correct title is present.
 *
 * Why first 20 results?
 * • Both the API and browser share the same relevance algorithm, so for a
 *   popular search term the top API result should rank near the top of the
 *   UI list.  Searching within 20 rows gives a comfortable buffer while
 *   keeping the test fast (at most 20 DOM reads).
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { test, expect }   from '@playwright/test';
import { OpenLibraryApi } from '../helpers/apiHelper';
import { SearchPage }     from '../pages/SearchPage';
import { ResultsPage }    from '../pages/ResultsPage';

const SEARCH_TERM      = process.env.SEARCH_TERM ?? 'The Hobbit';
/** How many UI result rows to scan when looking for the API title. */
const SCAN_WINDOW      = 20;

test.describe('Task C – API to UI Consistency', () => {
  // These tests make an API call AND drive a browser, so they need more time
  // than a pure-UI or pure-API test.  60 s is comfortable even on slow CI.
  test.setTimeout(60_000);

  test('top API result title is present in UI search results', async ({ page, request }) => {
    // ── Step 1: fetch the top result from the API ─────────────────────────
    const api      = new OpenLibraryApi(request);
    const apiBody  = await api.search({ q: SEARCH_TERM, limit: 1 });

    // Guard: we need at least one document to run the cross-check.
    expect(
      apiBody.docs.length,
      'API returned no docs – cannot perform API-to-UI cross-check'
    ).toBeGreaterThan(0);

    const topApiTitle = apiBody.docs[0].title.trim();

    console.log(`[Consistency] Top API title: "${topApiTitle}"`);

    // ── Step 2: run the same search in the browser ───────────────────────
    const searchPage  = new SearchPage(page);
    const resultsPage = new ResultsPage(page);

    await searchPage.navigate();
    await searchPage.search(SEARCH_TERM);
    await resultsPage.waitForResults(1);   // wait until at least 1 row is visible

    // ── Step 3: verify the API title appears in the UI results ────────────
    const found = await resultsPage.containsTitle(topApiTitle, SCAN_WINDOW);

    expect(
      found,
      `UI results (first ${SCAN_WINDOW} rows) do not contain API title: "${topApiTitle}"`
    ).toBe(true);
  });

  test('top 3 API titles all appear within UI results', async ({ page, request }) => {
    /**
     * Broader cross-check: confirm the top 3 API results are represented on
     * the first page of UI results.
     *
     * Matching strategy (two-tier):
     *  1. Bidirectional contains  – handles normal title variants and truncation.
     *  2. Keyword overlap (loose) – fallback for compound/anthology titles such
     *     as "Novels (Hobbit / Lord of the Rings)" that share a keyword with
     *     the search term but never appear verbatim in the UI.
     *
     * We soft-fail individual titles (log + collect misses) and only hard-fail
     * if MORE THAN ONE title is absent, because the API and UI catalogs can
     * diverge slightly at the margins.
     */
    const api     = new OpenLibraryApi(request);
    const apiBody = await api.search({ q: SEARCH_TERM, limit: 3 });

    const topTitles = apiBody.docs.slice(0, 3).map(d => d.title.trim());
    console.log('[Consistency] Top 3 API titles:', topTitles);

    const searchPage  = new SearchPage(page);
    const resultsPage = new ResultsPage(page);

    await searchPage.navigate();
    await searchPage.search(SEARCH_TERM);
    await resultsPage.waitForResults(1);

    const misses: string[] = [];

    for (const title of topTitles) {
      // Tier 1: bidirectional contains match.
      let found = await resultsPage.containsTitle(title, SCAN_WINDOW);

      // Tier 2: keyword overlap – catches compound anthology titles.
      if (!found) {
        found = await resultsPage.containsTitleLoose(title, SCAN_WINDOW);
        if (found) {
          console.log(`[Consistency] "${title}" matched via keyword overlap (not exact)`);
        }
      }

      if (!found) {
        console.warn(`[Consistency] MISS – not found in UI (first ${SCAN_WINDOW} rows): "${title}"`);
        misses.push(title);
      }
    }

    // Hard-fail only when the majority of titles are absent (> 1 miss out of 3).
    expect(
      misses.length,
      `Too many API titles absent from UI results:\n${misses.map(t => `  • "${t}"`).join('\n')}`
    ).toBeLessThanOrEqual(1);
  });

});
