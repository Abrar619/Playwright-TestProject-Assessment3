/**
 * SearchPage – Page Object for the Open Library home page.
 *
 * Selector strategy
 * -----------------
 * • The main search input is <input name="q"> inside the top-level search
 *   form.  We target it by its `name` attribute which has been stable for
 *   years and is more reliable than the ARIA searchbox role (Open Library
 *   does not always set that role explicitly).
 * • The submit button is scoped to the same form to avoid ambiguity.
 *   We match on the button type=submit rather than visible text so the
 *   selector survives minor copy changes.
 */

import { type Page, type Locator } from '@playwright/test';

export class SearchPage {
  readonly page: Page;

  // ── Locators ──────────────────────────────────────────────────────────────
  /** Primary search text field */
  readonly searchInput: Locator;
  /** Search submit button */
  readonly searchButton: Locator;

  constructor(page: Page) {
    this.page = page;

    // Open Library renders <input id="q" name="q" type="text"> at the top of
    // the page.  Matching on the `name` attribute is the most stable approach
    // because it is tied to the form's data contract, not to visual styling.
    this.searchInput = page.locator('input[name="q"]').first();

    // Target the submit button inside the same search form by its type so we
    // don't accidentally click an unrelated button elsewhere on the page.
    this.searchButton = page
      .locator('form[action="/search"] [type="submit"], form[action="/search"] button')
      .first();
  }

  // ── Actions ───────────────────────────────────────────────────────────────

  /** Navigate to the Open Library home page. */
  async navigate(): Promise<void> {
    // 'domcontentloaded' fires as soon as the HTML is parsed; we don't need
    // to wait for every image/font/script to finish, so this is significantly
    // faster than the default 'load' event on Open Library.
    await this.page.goto('/', { waitUntil: 'domcontentloaded' });
  }

  /**
   * Type a search term and submit the search form.
   *
   * We press Enter on the input rather than clicking the submit button and
   * pair it with an explicit waitForURL so that:
   *  1. The navigation wait has its own generous timeout (not bound by the
   *     global actionTimeout which governs single interactions).
   *  2. Promise.all ensures we start listening for the navigation BEFORE the
   *     key-press fires, preventing a race where the navigation completes
   *     faster than the listener is registered.
   */
  async search(term: string): Promise<void> {
    await this.searchInput.fill(term);
    await Promise.all([
      this.page.waitForURL(/\/search/, { timeout: 30_000 }),
      this.searchInput.press('Enter'),
    ]);
  }
}
