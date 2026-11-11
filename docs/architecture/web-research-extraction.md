# Web research extraction

Bounded web research for countries that are not the United States (Census API) and not the Philippines (Postgres `ph-bundled`). Philippine demographics do not open web pages.

## Pipeline

1. Search (existing provider).
2. Rank (`selectDemographicPages`).
3. Preflight GET (`filterReachableUrls`) — reachable only, original rank preserved, concurrency capped.
4. Full fetch of a small number of pages (`OPEN_PAGES` unchanged).
5. Extract: Readability for article HTML; tag stripping for statistical or table-heavy HTML. PDF, CSV, and spreadsheets never go through Readability.
6. Verify figures and quotes against the extracted text. A successful probe is not verification.
7. Generate from verified excerpts only.

Redirects are followed manually. Each hop must pass the public-URL check (no localhost, `.local`, or IP literals).

## States

Unreachable, opened, extracted, candidate, verified, and rejected are separate. Logs for extraction (`research.extract`) and verified retention (`research.demographics`) are not part of the adviser payload.

`extractedCharacters` is a size proxy. Token use, when measured, belongs at the model call.

## Not in this path

Firecrawl, Playwright, a vector index, and a free-browsing web agent.
