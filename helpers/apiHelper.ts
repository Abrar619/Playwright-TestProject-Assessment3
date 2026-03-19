/**
 * apiHelper.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Thin wrapper around the Open Library Search API
 * ( https://openlibrary.org/search.json ).
 *
 * Why a dedicated helper?
 * • One place to own the base URL, headers, and response-shape types.
 * • Tests stay focused on assertions; HTTP mechanics live here.
 * • Easy to swap the base URL (env var) for staging / mock servers.
 *
 * Playwright's built-in `request` fixture is used so calls appear in the
 * HTML trace viewer alongside the browser interactions.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { type APIRequestContext } from '@playwright/test';

// ── Types ─────────────────────────────────────────────────────────────────────

/** A single book document returned by the Search API. */
export interface SearchDoc {
  /** Book title – always present per the API spec. */
  title: string;
  /**
   * Array of author name strings.
   * The field is **optional** – many records lack author attribution.
   * Always check for existence before accessing.
   */
  author_name?: string[];
  /** Open Library work key, e.g. "/works/OL154916W". */
  key?: string;
  /** First publication year (may be absent). */
  first_publish_year?: number;
  /** Number of editions (may be absent). */
  edition_count?: number;
  [key: string]: unknown; // allow other fields without TS errors
}

/** Top-level response envelope from /search.json */
export interface SearchResponse {
  /** Total number of matching records across all pages. */
  numFound: number;
  /** Pagination offset. */
  start: number;
  /** Whether the numFound value is exact (false = estimate). */
  numFoundExact?: boolean;
  /** Array of book documents for the current page. */
  docs: SearchDoc[];
}

/** Parameters accepted by the search helper. */
export interface SearchParams {
  /** Full-text search query. */
  q: string;
  /** Comma-separated list of fields to include in each doc (default: all). */
  fields?: string;
  /** Maximum number of docs to return per page (default: 10 on the server). */
  limit?: number;
  /** Page offset (0-based). */
  offset?: number;
  /** Sort order, e.g. "editions desc". */
  sort?: string;
}

// ── Helper class ─────────────────────────────────────────────────────────────

export class OpenLibraryApi {
  private readonly request: APIRequestContext;
  private readonly baseUrl: string;

  constructor(request: APIRequestContext, baseUrl?: string) {
    this.request = request;
    // Prefer env var, then explicit argument, then the public site.
    this.baseUrl = baseUrl ?? process.env.API_BASE_URL ?? 'https://openlibrary.org';
  }

  // ── Core search ──────────────────────────────────────────────────────────

  /**
   * Execute a search and return the raw Playwright `APIResponse`.
   * Callers that need access to status code and headers use this method.
   */
  async searchRaw(params: SearchParams) {
    const query = this.buildQuery(params);
    return this.request.get(`${this.baseUrl}/search.json?${query}`);
  }

  /**
   * Execute a search, assert HTTP 200, and return the parsed `SearchResponse`.
   * Throws if the response is not 200 or the body is not valid JSON.
   */
  async search(params: SearchParams): Promise<SearchResponse> {
    const response = await this.searchRaw(params);

    if (!response.ok()) {
      throw new Error(
        `Search API returned ${response.status()} for query "${params.q}"`
      );
    }

    const body = (await response.json()) as SearchResponse;
    return body;
  }

  // ── Utilities ─────────────────────────────────────────────────────────────

  /**
   * Convert a `SearchParams` object into a URL query string.
   * Only defined keys are included so the server uses its own defaults for
   * omitted parameters (important for the limit test).
   */
  private buildQuery(params: SearchParams): string {
    const pairs: string[] = [
      `q=${encodeURIComponent(params.q)}`,
    ];

    if (params.fields  !== undefined) pairs.push(`fields=${encodeURIComponent(params.fields)}`);
    if (params.limit   !== undefined) pairs.push(`limit=${params.limit}`);
    if (params.offset  !== undefined) pairs.push(`offset=${params.offset}`);
    if (params.sort    !== undefined) pairs.push(`sort=${encodeURIComponent(params.sort)}`);

    return pairs.join('&');
  }

  /**
   * Convenience: return just the first `n` docs.
   * Uses the `limit` parameter so we don't fetch more data than needed.
   */
  async getFirstNDocs(q: string, n: number): Promise<SearchDoc[]> {
    const data = await this.search({ q, limit: n });
    return data.docs.slice(0, n);
  }
}
