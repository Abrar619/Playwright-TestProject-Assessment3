/**
 * Task B – API: Search API validation
 * ─────────────────────────────────────────────────────────────────────────────
 * Covers:
 *  1. Positive path – GET /search.json?q=… for a known term:
 *       • HTTP 200
 *       • JSON Content-Type
 *       • numFound is a number > 0
 *       • docs is a non-empty array
 *       • For first 5 docs: title exists and is non-empty
 *       • Optional author_name handled gracefully
 *  2. Negative path – nonsense query:
 *       • HTTP 200 (API always returns 200)
 *       • numFound may be 0
 *       • docs may be empty or contain unrelated results
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { test, expect }     from '@playwright/test';
import { OpenLibraryApi }   from '../helpers/apiHelper';

const SEARCH_TERM      = process.env.SEARCH_TERM        ?? 'The Hobbit';
const NONSENSE_TERM    = process.env.NONSENSE_TERM       ?? 'xqzxqzxqzxqzxqz9999rarely_matches';
const DOCS_TO_VALIDATE = 5;

test.describe('Task B – API Search Validation', () => {

  // ── Positive tests ────────────────────────────────────────────────────────

  test('returns HTTP 200 for a valid query', async ({ request }) => {
    const api = new OpenLibraryApi(request);
    const response = await api.searchRaw({ q: SEARCH_TERM });

    expect(response.status()).toBe(200);
  });

  test('response Content-Type is JSON', async ({ request }) => {
    const api = new OpenLibraryApi(request);
    const response = await api.searchRaw({ q: SEARCH_TERM });

    const contentType = response.headers()['content-type'] ?? '';
    expect(contentType).toContain('application/json');
  });

  test('numFound is a positive number', async ({ request }) => {
    const api  = new OpenLibraryApi(request);
    const body = await api.search({ q: SEARCH_TERM });

    expect(typeof body.numFound).toBe('number');
    expect(body.numFound).toBeGreaterThan(0);
  });

  test('docs array is present and non-empty', async ({ request }) => {
    const api  = new OpenLibraryApi(request);
    const body = await api.search({ q: SEARCH_TERM });

    expect(Array.isArray(body.docs)).toBe(true);
    expect(body.docs.length).toBeGreaterThan(0);
  });

  test(`first ${DOCS_TO_VALIDATE} docs each have a non-empty title`, async ({ request }) => {
    const api  = new OpenLibraryApi(request);
    const body = await api.search({ q: SEARCH_TERM, limit: DOCS_TO_VALIDATE });

    const docs = body.docs.slice(0, DOCS_TO_VALIDATE);

    // We must receive at least DOCS_TO_VALIDATE records for a well-known term.
    expect(
      docs.length,
      `Expected at least ${DOCS_TO_VALIDATE} docs, got ${docs.length}`
    ).toBeGreaterThanOrEqual(DOCS_TO_VALIDATE);

    for (const [i, doc] of docs.entries()) {
      expect(
        typeof doc.title,
        `docs[${i}].title should be a string`
      ).toBe('string');

      expect(
        doc.title.trim(),
        `docs[${i}].title is empty`
      ).toBeTruthy();
    }
  });

  test('optional author_name is either absent or a non-empty array of strings', async ({ request }) => {
    const api  = new OpenLibraryApi(request);
    const body = await api.search({ q: SEARCH_TERM, limit: DOCS_TO_VALIDATE });

    const docs = body.docs.slice(0, DOCS_TO_VALIDATE);

    for (const [i, doc] of docs.entries()) {
      if (doc.author_name === undefined || doc.author_name === null) {
        // Absent → valid; nothing to assert.
        continue;
      }

      // If present it must be a non-empty array whose items are strings.
      expect(
        Array.isArray(doc.author_name),
        `docs[${i}].author_name present but not an array`
      ).toBe(true);

      expect(
        doc.author_name.length,
        `docs[${i}].author_name is an empty array`
      ).toBeGreaterThan(0);

      for (const name of doc.author_name) {
        expect(
          typeof name,
          `docs[${i}] author_name entry is not a string`
        ).toBe('string');
        expect(name.trim()).toBeTruthy();
      }
    }
  });

  // ── Negative test ─────────────────────────────────────────────────────────

  test('nonsense query – API still returns 200 with numFound >= 0', async ({ request }) => {
    /**
     * The Open Library search API always responds with HTTP 200 regardless
     * of whether any results were found – error signalling happens in the
     * body (numFound === 0).  We do NOT assert numFound === 0 because a
     * sufficiently creative nonsense string might coincidentally match a
     * record; instead we only assert structural integrity of the response.
     */
    const api      = new OpenLibraryApi(request);
    const response = await api.searchRaw({ q: NONSENSE_TERM });

    expect(response.status()).toBe(200);

    const body = await response.json();

    expect(typeof body.numFound).toBe('number');
    expect(body.numFound).toBeGreaterThanOrEqual(0);
    expect(Array.isArray(body.docs)).toBe(true);

    // Document the observed outcome to aid debugging in reports.
    console.log(
      `[Negative test] query="${NONSENSE_TERM}" → numFound=${body.numFound}, docs.length=${body.docs.length}`
    );
  });

  test('nonsense query returns 0 or very few results', async ({ request }) => {
    /**
     * Soft assertion: for a random machine-generated string it is highly
     * unlikely the catalog holds matching records.  We assert numFound is
     * "small" (< 5) rather than exactly 0 to tolerate accidental matches.
     */
    const api  = new OpenLibraryApi(request);
    const body = await api.search({ q: NONSENSE_TERM });

    expect(body.numFound).toBeLessThan(5);
  });

});
