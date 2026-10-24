# Site administration acceptance

Task 22 adds the workflows described in [Manage visual pages](ADMINISTRATION.md). Verification uses the local Node/SQLite demo and an isolated copy for automated browser mutations.

## Automated checks

All 211 plugin unit/integration tests passed across 18 files. The final 54-test runtime suite was repeated after extending search to include both published and saved draft titles; it passed. Coverage includes filtered pagination, nested block IDs on copies, source preservation, private restore, SEO/revision retention, stale requests, permissions, plugin activation, CSRF, typed purge confirmation, and retained URL mappings. Permanent deletion leaves shared sections intact and clears the deleted entry's revisions and SEO.

All 58 focused core integration tests passed across five files covering permanent deletion, group references, bylines, content-reference writes and media-usage refresh. Core and plugin typechecks passed. The root workspace build and final plugin build passed. Repository-wide type-aware and quick lint reported zero diagnostics. The Astro demo check reported zero errors, warnings and hints across 24 files.

The first test run found incomplete Heading fixtures, a GET request constructed with a body and a test variable outside its scope. The fixtures and request checks were corrected. One existing rendering test exceeded its five-second timeout during the initial run and passed unchanged on rerun. Lint identified two unsafe conversions in the new administration query; typed database rows resolved them.

Evidence is registered under `.artifacts/puck-22-backup`. `output/data.db`, `snapshot.json` and `public.html` record the pre-test data and original page. The same registered run owns the subsequent verification logs and browser output.

## Browser and preservation checks

All 42 Chrome regression scenarios passed in the final clean run, including administration, native editor behavior, legacy Hero rendering, media, templates, recovery, revisions, routing, authenticated preview, SEO, menus, global themes and shared headers/footers. The focused administration scenario also passed separately. It verifies search/filter, private duplication with new block IDs, trash, typed permanent-deletion confirmation and cancellation, private restore, SEO preservation and an unchanged source page.

The initial administration test used an exact label lookup that stalled on the status select; targeting its combobox role fixed the test. A subsequent full run passed 40 scenarios and failed two shared-site assertions because replacing a reused SQLite main file left an earlier interrupted fixture in its sidecar files. The runner now uses a fresh database filename for each run. All 42 scenarios then passed with the existing assertions unchanged. Visual inspection also found a mid-word status wrap; the status column now stays on one line.

In the existing Chrome session signed in as Troy Robinson, duplicated the original Test page into `puck-22-chrome-copy`, filtered to Draft, opened its legacy Hero and SEO description, returned with filters intact, moved the copy to trash, checked typed purge confirmation and cancelled, then restored and reopened it. The copy retained its content, SEO description and address and remained private. Screenshots record the purge safeguard and restored editor. The original Test page was not edited.

The original-database comparison preserved every original row: 998 revisions, 1,992 plugin-storage records, 392 visual pages, three shared site sections, 11 media entries, 392 SEO records, one menu and three menu items. SQLite integrity is `ok`. The original `/visual/test` main HTML is byte-identical to the backup. `/`, `/visual/test`, `/pages/about` and `/posts` return 200; `/test`, the private test-copy address and the disabled native fixture route return 404. The global theme remains unpublished, matching its original state. Only `test` remains active; the temporary Chrome copy was moved to recoverable trash, with existing trash untouched. See `output/preservation.json` in the registered evidence run.

Targeted formatting and `git diff --check` passed. No broad formatting rewrite was performed. The final signed-in page-list screenshot is `output/chrome-administration.png`.

## Boundaries

No production deployment is included. Cloudflare/D1 and PostgreSQL runtime acceptance remain separate checks. Permanent deletion is exercised against disposable SQLite test data; browser acceptance checks the confirmation controls and cancellation without purging original-database entries. Existing retained trash and URL reservations are preserved. The feature does not scan or rewrite arbitrary authored links in other pages or menus.
