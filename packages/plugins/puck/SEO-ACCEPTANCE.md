# SEO and discovery acceptance

Task 21 connects visual-page metadata and search text to EmDash. See [search and sharing](SEO.md) for authoring and host setup.

## Automated checks

The final workspace build, core and plugin typechecks, affected-source/test type-aware lint and demo Astro check passed. The demo check reported zero errors, warnings and hints across 24 files. All 206 plugin unit/integration tests passed across 18 files. The focused core suite passed 36 tests covering SEO helpers, LiveSearch routing and publication revision checks. Search and sitemap integration passed 179 tests across 20 files, including canonical overrides, unsafe/offsite destinations, query counts, pagination and existing collection behavior.

The final repository-wide quick lint and type-aware JSON lint both reported zero diagnostics. Targeted formatting and `git diff --check` passed. The repository-wide `format:check` reported 4,263 files across the existing checkout, including unrelated tracked files; a broad rewrite was not applied. Its oxfmt failure prevented the subsequent whole-workspace Prettier check. Evidence for these final gates is `.artifacts/puck-21-finish/logs`.

Evidence: `.artifacts/puck-21-check2`, `.artifacts/puck-21-validate`, `.artifacts/puck-21-build`, `.artifacts/puck-21-browser4` and `.artifacts/puck-21-browser5`. The first validation script selected the wrong Vitest configuration for the search/SEO integration files; the build run used the normal core test configuration and executed all 179 tests. A restore test initially supplied the content concurrency token instead of the published revision ID; the corrected test exercises the historical restore successfully.

The focused SEO Chrome scenario passed, followed by all 41 scenarios in the full Chrome suite (11.2 minutes). These runs used an isolated database copy. The normal server was restored to the original database afterward.

## Browser coverage

The focused Chrome scenario checks published title and canonical metadata, body-text search, header LiveSearch links, the full search page, sitemap inclusion, draft isolation, authenticated preview, address redirects, noindex exclusion, image selection, public image delivery, Arabic layout and unpublish. The full suite also covers existing blocks, drafts, recovery, revision restore, routes, shared sections, global themes and preview.

Two initial test assumptions were corrected: identical media uploads can return an existing filename, and a published asset URL can differ from the upload response's file URL. The test now selects the returned asset, verifies its saved ID and checks that the anonymous sharing-image URL serves an image. These corrections did not require changing media storage.

The anonymous image request then caught an integration defect: the plugin had saved an editor-only asset URL, which returned 401 without an authenticated session. Saving now resolves EmDash's public storage URL from the validated media record. This adds no media lookup to the logged-out page-rendering path.

## Signed-in Chrome acceptance

The existing Troy Robinson Chrome session was used against the normal demo. One-time search setup completed successfully. A disposable `puck-21-chrome-seo` page was created and published using the native Publish control, with an SEO title, description and an existing EmDash image. Its rendered canonical used the root URL, its sharing image used the public media route, and header search returned the correct root link for Copperfinch.

A different SEO title and noindex preference were saved as a draft. The public page retained its published title while the authenticated preview showed the draft title and `noindex,nofollow,noarchive`. Publishing applied the new title and noindex metadata. Header search then showed no results, and the sitemap omitted the page. The checkbox layout was also checked visually after aligning its label.

Evidence: `.artifacts/puck-21-manual/output/seo-controls-chrome.png` and `seo-published-chrome.png`. The disposable page was soft-deleted after verification; its URL returned 404. The original Test page was reopened without editing it.

## Preservation

The backup is `.artifacts/puck-21-backup/output/data.db`. It contains 994 revisions, 1,982 plugin-storage records, 391 page rows, three shared-section rows, 11 media rows, one menu, three menu items and 391 SEO rows.

Setup adds derived search data and search configuration. The final comparison projects each original row onto its original columns, so added nullable columns do not obscure authored-content changes. It separately verifies original SEO rows, public main HTML, route statuses and SQLite integrity.

The comparison passed for every original row listed above, including all 391 SEO records. SQLite integrity was `ok`, and the original `/visual/test` main HTML was byte-identical to the backup. `/`, `/pages/about`, `/posts` and `/visual/test` returned 200; the previously absent `/test` remained 404. The test-only fixture route returned 404 on the restored normal server. Only the original `test` visual page remained active, and the global theme publication state was unchanged. Full results are in `.artifacts/puck-21-manual/output/preservation.json`.

## Boundaries

Verification targets the local Node/SQLite demo. Cloudflare/D1, PostgreSQL, production deployment, external search-engine crawling and social-network caches require separate acceptance. The adapter uses EmDash's SQLite FTS5 implementation; it does not add PostgreSQL full-text search. No production site was deployed.
