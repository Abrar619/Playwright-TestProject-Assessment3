/**
 * Task D – API: Filter / Sort check via query parameters
 * ─────────────────────────────────────────────────────────────────────────────
 * Chosen option: Option 2 (API) – validate query parameters (fields / limit)
 *
 * Tests included
 * ──────────────
 * 1. limit parameter is respected:
 *      • Request limit=3 → docs.length <= 3
 *      • Request limit=7 → docs.length <= 7
 *    (The server may return fewer if the total result count is smaller, so we
 *     use "less than or equal" rather than exact equality.)
 *
 * 2. fields parameter reduces response payload:
 *      • Request fields=title,key → each doc has "title" and "key" fields
 *      • Fields NOT requested (e.g., author_name) should be absent
 *    This verifies that the API honours the fields projection which also
 *    confirms a predictable, deterministic response structure.
 *
 * 3. Pagination (offset) is respected:
 *      • Page 1 (offset=0, limit=5) and page 2 (offset=5, limit=5) should
 *        return different sets of docs (no doc key overlap).
 *
 * Why API option over UI option?
 * • Open Library's sort UI is rendered with JavaScript-driven controls whose
 *   selectors can be fragile.  The API parameter tests are fully deterministic
 *   and do not depend on browser rendering.
 * • The API tests run ~10× faster and are easier to keep stable.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { test, expect }   from '@playwright/test';
import { OpenLibraryApi } from '../helpers/apiHelper';

const SEARCH_TERM = process.env.SEARCH_TERM ?? 'The Hobbit';

test.describe('Task D – API Query Parameters (Filter / Sort)', () => {

  // ── limit parameter ───────────────────────────────────────────────────────

  test('limit=3 returns no more than 3 docs', async ({ request }) => {
    const api  = new OpenLibraryApi(request);
    const body = await api.search({ q: SEARCH_TERM, limit: 3 });

    expect(
      body.docs.length,
      `Expected at most 3 docs but received ${body.docs.length}`
    ).toBeLessThanOrEqual(3);
  });

  test('limit=7 returns no more than 7 docs', async ({ request }) => {
    const api  = new OpenLibraryApi(request);
    const body = await api.search({ q: SEARCH_TERM, limit: 7 });

    expect(
      body.docs.length,
      `Expected at most 7 docs but received ${body.docs.length}`
    ).toBeLessThanOrEqual(7);
  });

  test('limit=10 returns more docs than limit=3 for the same query', async ({ request }) => {
    /**
     * Confirms the limit parameter has a meaningful effect: a higher limit
     * should (for a popular term with many results) produce more docs.
     */
    const api     = new OpenLibraryApi(request);
    const small   = await api.search({ q: SEARCH_TERM, limit: 3  });
    const larger  = await api.search({ q: SEARCH_TERM, limit: 10 });

    expect(
      larger.docs.length,
      'limit=10 should return more docs than limit=3 for a popular term'
    ).toBeGreaterThan(small.docs.length);
  });

  // ── fields parameter ──────────────────────────────────────────────────────

  test('fields projection returns only requested fields', async ({ request }) => {
    /**
     * Request only "title" and "key".  Each returned doc should have those
     * fields present and non-empty, and should NOT carry unrequested heavy
     * fields such as author_name or subject.
     *
     * Note: the Open Library API always includes a small set of internal fields
     * (e.g. "_version_") regardless.  We assert the fields we care about are
     * present and that author_name – a large optional field – is absent.
     */
    const api  = new OpenLibraryApi(request);
    const body = await api.search({ q: SEARCH_TERM, limit: 3, fields: 'title,key' });

    expect(body.docs.length).toBeGreaterThan(0);

    for (const [i, doc] of body.docs.entries()) {
      // Requested fields must be present and valid.
      expect(typeof doc.title).toBe('string');
      expect(doc.title.trim()).toBeTruthy();

      expect(typeof doc.key).toBe('string');
      expect(doc.key?.trim()).toBeTruthy();

      // author_name was NOT requested – it should be absent.
      expect(
        doc.author_name,
        `docs[${i}].author_name should be absent when not in fields parameter`
      ).toBeUndefined();
    }
  });

  // ── pagination (offset) ───────────────────────────────────────────────────

  test('page 2 (offset=5) returns different docs than page 1 (offset=0)', async ({ request }) => {
    /**
     * Fetch two consecutive pages of 5 results and verify there is no overlap
     * in the "key" field (the unique work identifier).  A non-empty
     * intersection would mean the server is ignoring the offset parameter.
     */
    const api   = new OpenLibraryApi(request);
    const LIMIT = 5;

    const page1 = await api.search({ q: SEARCH_TERM, limit: LIMIT, offset: 0 });
    const page2 = await api.search({ q: SEARCH_TERM, limit: LIMIT, offset: LIMIT });

    // Both pages must have results to make the comparison meaningful.
    expect(page1.docs.length).toBeGreaterThan(0);
    expect(page2.docs.length).toBeGreaterThan(0);

    const page1Keys = new Set(page1.docs.map(d => d.key).filter(Boolean));
    const page2Keys = new Set(page2.docs.map(d => d.key).filter(Boolean));

    const overlap = [...page1Keys].filter(k => page2Keys.has(k));

    expect(
      overlap.length,
      `Pages 1 and 2 share ${overlap.length} work key(s): ${overlap.join(', ')}`
    ).toBe(0);
  });

  // ── sort parameter ────────────────────────────────────────────────────────

  test('sort=editions – first result has the highest edition_count', async ({ request }) => {
    /**
     * The Open Library sort token is `"editions"` (descending by edition count
     * is implied – there is no "desc" suffix in its API vocabulary; passing
     * "editions desc" causes a 500).
     *
     * We verify:
     *  1. edition_count is returned and is a positive number for every doc
     *     (confirms the fields projection worked).
     *  2. The first doc's edition_count is >= every other doc's edition_count
     *     (confirms the sort was applied).
     *
     * We do NOT assert strict per-step monotonicity because the API can return
     * tied records in arbitrary order, making a step-by-step comparison flaky.
     */
    const api  = new OpenLibraryApi(request);
    const body = await api.search({
      q      : SEARCH_TERM,
      limit  : 5,
      sort   : 'editions',           // ← correct token; "editions desc" → 500
      fields : 'title,key,edition_count',
    });

    expect(body.docs.length).toBeGreaterThan(0);

    // Every doc must carry edition_count when we requested it explicitly.
    for (const [i, doc] of body.docs.entries()) {
      expect(
        typeof doc.edition_count,
        `docs[${i}].edition_count should be a number`
      ).toBe('number');
      expect(doc.edition_count).toBeGreaterThan(0);
    }

    // The first result should have the max edition_count across all returned docs.
    const maxCount = Math.max(...body.docs.map(d => d.edition_count ?? 0));
    expect(
      body.docs[0].edition_count,
      `docs[0].edition_count should be the maximum across the result set when sorted by editions`
    ).toBe(maxCount);
  });

});
