/**
 * Task A – UI: Search results validation
 * ─────────────────────────────────────────────────────────────────────────────
 * Covers:
 *  1. Navigating to Open Library and performing a search.
 *  2. Asserting the results page loads with a visible list of results.
 *  3. Asserting at least 5 results are visible.
 *  4. For the first 5 results:
 *       • title is non-empty
 *       • if author is present, it is ALSO non-empty (handles optional field)
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { test, expect } from '@playwright/test';
import { SearchPage }   from '../pages/SearchPage';
import { ResultsPage }  from '../pages/ResultsPage';

// Fixed search term – using a well-known title keeps results stable across
// catalog updates. Change via the env var SEARCH_TERM if needed.
const SEARCH_TERM      = process.env.SEARCH_TERM ?? 'The Hobbit';
const MIN_RESULTS      = 5;
const RESULTS_TO_CHECK = 5;

test.describe('Task A – UI Search Results Validation', () => {

  test('results page loads after search', async ({ page }) => {
    const searchPage  = new SearchPage(page);
    const resultsPage = new ResultsPage(page);

    await searchPage.navigate();
    await searchPage.search(SEARCH_TERM);

    // The URL should transition to the search-results path.
    await expect(page).toHaveURL(/\/search/, { timeout: 20_000 });
  });

  test(`at least ${MIN_RESULTS} result items are visible`, async ({ page }) => {
    const searchPage  = new SearchPage(page);
    const resultsPage = new ResultsPage(page);

    await searchPage.navigate();
    await searchPage.search(SEARCH_TERM);

    // Wait until at least MIN_RESULTS rows are in the DOM.
    await resultsPage.waitForResults(MIN_RESULTS);

    const count = await resultsPage.getResultCount();
    expect(count).toBeGreaterThanOrEqual(MIN_RESULTS);
  });

  test(`first ${RESULTS_TO_CHECK} results each have a non-empty title`, async ({ page }) => {
    const searchPage  = new SearchPage(page);
    const resultsPage = new ResultsPage(page);

    await searchPage.navigate();
    await searchPage.search(SEARCH_TERM);
    await resultsPage.waitForResults(RESULTS_TO_CHECK);

    const items = await resultsPage.getFirstNResults(RESULTS_TO_CHECK);

    expect(
      items.length,
      `Expected ${RESULTS_TO_CHECK} items but got ${items.length}`
    ).toBeGreaterThanOrEqual(RESULTS_TO_CHECK);

    for (const [index, item] of items.entries()) {
      // Title must exist and have at least one non-whitespace character.
      expect(
        item.title.trim(),
        `Result #${index + 1} has an empty title`
      ).toBeTruthy();
    }
  });

  test('if author is present on a result it is non-empty', async ({ page }) => {
    const searchPage  = new SearchPage(page);
    const resultsPage = new ResultsPage(page);

    await searchPage.navigate();
    await searchPage.search(SEARCH_TERM);
    await resultsPage.waitForResults(RESULTS_TO_CHECK);

    const items = await resultsPage.getFirstNResults(RESULTS_TO_CHECK);

    for (const [index, item] of items.entries()) {
      if (item.author !== undefined) {
        // The author field was present in the DOM – its value must not be blank.
        expect(
          item.author.trim(),
          `Result #${index + 1} author element exists but is empty`
        ).toBeTruthy();
      }
      // If item.author === undefined the field is absent – that is acceptable.
    }
  });

});
