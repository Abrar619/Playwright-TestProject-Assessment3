/**
 * ResultsPage – Page Object for the Open Library search-results page.
 *
 * Selector strategy
 * -----------------
 * Open Library renders each result as:
 *
 *   <li class="searchResultItem">
 *     <div class="details">
 *       <div class="resultTitle">
 *         <h3><a href="…">Book Title</a></h3>
 *       </div>
 *       <span class="bookauthor">by <a>Author Name</a></span>
 *       …
 *     </div>
 *   </li>
 *
 * We target `li.searchResultItem` for the result row because it is a stable
 * semantic class used across all versions of the page.  Title is read from the
 * `<h3>` inside `.resultTitle`; author from `.bookauthor`.  Both selectors are
 * scoped to a single result item so they never accidentally match sibling rows.
 */

import { type Page, type Locator } from '@playwright/test';

/** Data extracted from a single search result card. */
export interface ResultItem {
  title: string;
  /** `undefined` when the result card carries no author information. */
  author: string | undefined;
}

export class ResultsPage {
  readonly page: Page;

  // ── Locators ──────────────────────────────────────────────────────────────

  /** Every search-result row on the page. */
  readonly resultItems: Locator;

  /** The search-results heading / landmark that confirms the page loaded. */
  readonly resultsHeading: Locator;

  constructor(page: Page) {
    this.page = page;

    // Primary result row selector.  The class name has been stable across
    // multiple years of Open Library redesigns.
    this.resultItems = page.locator('li.searchResultItem');

    // The page renders a visible count such as "Showing 1-20 of 432 Results"
    // inside an element with id="searchResults" or a heading.  We look for
    // any element containing the phrase to confirm the results landed.
    this.resultsHeading = page.locator('#searchResults, .search-results-stats').first();
  }

  // ── Queries ───────────────────────────────────────────────────────────────

  /**
   * Wait until at least `minCount` result rows are visible.
   * Uses Playwright's built-in retry-ability; no manual polling needed.
   */
  async waitForResults(minCount = 1): Promise<void> {
    await this.resultItems.nth(minCount - 1).waitFor({ state: 'visible' });
  }

  /** Total number of result rows currently rendered in the DOM. */
  async getResultCount(): Promise<number> {
    return this.resultItems.count();
  }

  /**
   * Extract title + optional author from the first `n` result rows.
   *
   * Approach
   * --------
   * • Title  – read from the `<h3>` tag within `.resultTitle` to avoid picking
   *   up unrelated links.  Falls back to any `<h3>` inside the item if the
   *   wrapper class is absent.
   * • Author – read from `.bookauthor`; the text starts with "by " which we
   *   strip.  Returns `undefined` (not an empty string) when absent so
   *   callers can distinguish "no author" from "empty author".
   */
  async getFirstNResults(n: number): Promise<ResultItem[]> {
    const items: ResultItem[] = [];
    const count = Math.min(n, await this.resultItems.count());

    for (let i = 0; i < count; i++) {
      const row = this.resultItems.nth(i);

      // Title: prefer .resultTitle h3, fall back to any h3 in the row.
      const titleLocator = row.locator('.resultTitle h3, h3').first();
      const rawTitle = (await titleLocator.innerText()).trim();
      const title = rawTitle;

      // Author: may be absent – treat missing element as undefined.
      const authorLocator = row.locator('.bookauthor');
      let author: string | undefined;

      if ((await authorLocator.count()) > 0) {
        const rawAuthor = (await authorLocator.first().innerText()).trim();
        // Strip the leading "by " prefix that Open Library prepends.
        author = rawAuthor.replace(/^by\s+/i, '').trim() || undefined;
      }

      items.push({ title, author });
    }

    return items;
  }

  /**
   * Checks whether the visible result list contains a title that matches
   * `expected` using **bidirectional** case-insensitive substring matching:
   *   • UI title contains the API title, OR
   *   • API title contains the UI title
   *
   * This handles truncated UI titles and short API titles equally well.
   * Searches within the first `withinFirstN` rows.
   */
  async containsTitle(expected: string, withinFirstN = 20): Promise<boolean> {
    const count = Math.min(withinFirstN, await this.resultItems.count());
    const needle = expected.toLowerCase();

    for (let i = 0; i < count; i++) {
      const row = this.resultItems.nth(i);
      const titleLocator = row.locator('.resultTitle h3, h3').first();
      const text = (await titleLocator.innerText()).trim().toLowerCase();
      if (text.includes(needle) || needle.includes(text)) return true;
    }

    return false;
  }

  /**
   * Loose title match using **keyword overlap**.
   *
   * Extracts meaningful words (> 3 chars, not stop-words) from `apiTitle`
   * and returns `true` if ANY extracted keyword appears in ANY of the first
   * `withinFirstN` UI result titles.
   *
   * Use this for compound/anthology API titles such as
   * "Novels (Hobbit / Lord of the Rings)" where the exact string will
   * never appear in the UI but the keyword "Hobbit" will.
   */
  async containsTitleLoose(apiTitle: string, withinFirstN = 20): Promise<boolean> {
    const STOP_WORDS = new Set([
      'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over',
    ]);

    const keywords = apiTitle
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 3 && !STOP_WORDS.has(w));

    if (keywords.length === 0) return false;

    const count = Math.min(withinFirstN, await this.resultItems.count());

    for (let i = 0; i < count; i++) {
      const row = this.resultItems.nth(i);
      const titleLocator = row.locator('.resultTitle h3, h3').first();
      const text = (await titleLocator.innerText()).trim().toLowerCase();
      if (keywords.some(kw => text.includes(kw))) return true;
    }

    return false;
  }

  // ── Sort / Filter helpers ─────────────────────────────────────────────────

  /**
   * Return the current value of the sort control (if present).
   * Open Library renders a <select> or a custom dropdown; we try the native
   * <select> first, then fall back to the visible selected-option text.
   */
  async getCurrentSort(): Promise<string | null> {
    const sortSelect = this.page.locator('select[name="sort"], select#sort');
    if ((await sortSelect.count()) > 0) {
      return sortSelect.inputValue();
    }
    return null;
  }
}
