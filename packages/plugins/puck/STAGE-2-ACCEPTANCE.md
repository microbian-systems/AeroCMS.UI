# Stage 2 whole-site acceptance

The 2026-10-23 acceptance pass checks Tasks 16–22 together on the local Node/SQLite demo. The original database is backed up before testing. Automated and signed-in Chrome mutations use disposable copies, including a host that explicitly allows a Puck homepage.

## Whole-site workflow

`tests/whole-site.spec.ts` verifies the following sequence:

1. Publish a homepage at `/` and a nested guide with shared header/footer, an EmDash menu and an inherited global theme.
2. Change the guide's path and SEO title through the editor, save a draft, and confirm the live URL and metadata remain unchanged.
3. Reject anonymous draft preview with 401 and `no-store`. Show the saved draft to an authenticated editor with `noindex` and `no-store`.
4. Publish the guide and follow its old menu link through a 301 to the new address. Preserve query parameters in the redirect. Search and sitemap return the canonical homepage and renamed guide.
5. Save a private global theme, review both affected pages and publish it. Verify the page, header and footer inherit the published colors without changing the page record.
6. At 390 × 844, open the mobile menu with Enter, move focus to its links with Tab, and close it with Escape, returning focus to the toggle.
7. Unpublish the test pages and restore the original shared draft and published documents. Confirm the original Test page record remains unchanged.

The test also checks that public HTML does not reference the Puck editor bundle. The separate regression suite covers shared-section revision restore, blank/host/shared shells, permissions, stale revisions, search/noindex behavior, administration, native editor interactions and Stage 1 content blocks.

## Signed-in Chrome

The existing Chrome session exercised the isolated site as Troy Robinson. The test homepage was **Copperfinch Studio**, with a shared brand/navigation header and footer. The nested page moved from `/studio/field-guide` to `/studio/handbook`.

Saving a private SEO title and path left the published guide unchanged. The authenticated full-page preview displayed the saved SEO title. Publishing moved the public page and redirected the original URL. The header's existing Field guide link continued to work through that redirect.

The Forest global theme stayed private after Save draft. Publication review listed the homepage and nested page. Confirming publication changed all three rendered theme surfaces to `rgb(248, 250, 245)`. Restoring the earlier Light revision changed only the saved draft; the public site remained Forest until the restored revision was reviewed and published. All three surfaces then returned to `rgb(255, 255, 255)`.

The temporary pages were unpublished and the original shared drafts and published documents were restored through the plugin API before switching hosts. No original-database authoring records were edited during this walkthrough. `output/chrome-homepage.png` captures the published Forest site; `output/manual-rollback.json` records restoration.

## Test host and repeatability

The normal demo owns `/` through an explicit Astro page and keeps Puck homepage routing disabled. Whole-site acceptance must not remove that page or enable homepage takeover in the normal configuration.

`tests/whole-site.config.mjs` reuses the demo configuration with an isolated `srcDir` and `allowHomepage: true`. Prepare a copy of `demos/simple/src` inside a registered verification output directory, excluding only its top-level `pages/index.astro`. Keep the other explicit routes. Give the copied source access to the demo's dependencies through a sibling `node_modules` junction. Use a fresh SQLite backup filename for each run so an interrupted run's WAL files cannot contaminate the next run.

Set `PUCK_STAGE2_SOURCE` to the absolute copied source directory, `PUCK_NATIVE_TESTS=1`, and `PUCK_TEST_DATABASE` to the disposable database for both Astro and Playwright. On Windows, the local adapter expects `file:D:/path/to/copy.db`, rather than `file:///D:/path/to/copy.db`. Start the host from `demos/simple`:

```sh
pnpm exec astro dev --config ../../packages/plugins/puck/tests/whole-site.config.mjs
```

From the repository root, within the registered verification runner:

```sh
pnpm exec playwright test --config packages/plugins/puck/tests/whole-site.playwright.config.ts
```

Run the existing `playwright.config.ts` suite against another fresh database copy using the normal demo configuration. Finally stop the test host, remove the three `PUCK_*` overrides and restart the original demo. The normal homepage, explicit routes and disabled test fixture route must match their original behavior.

## Results and preservation

Stage 2 acceptance passed locally. The whole-site scenario passed, 41 of the 42 existing regression scenarios passed in the full run, and the corrected administration scenario passed separately. All 43 distinct browser scenarios have passing results. All 211 plugin unit/integration tests, the plugin typecheck and targeted type-aware lint passed. Targeted formatting and `git diff --check` passed. Evidence belongs to the registered `.artifacts/puck-stage2` run.

The administration test initially reloaded while the admin application was still starting and failed with `net::ERR_ABORTED`. It now waits for the Visual Pages heading before preparing its fixture. Its behavioral assertions are unchanged. An earlier regression-host startup attempt used the wrong Windows SQLite URL format; correcting the runner allowed the server to open its disposable database.

The original database matches the backup exactly across 3,852 rows in 17 protected tables: 393 visual pages, three shared site sections, 999 revisions, 393 SEO records, 1,999 plugin-storage records, 11 media entries, one menu, three menu items, nine native pages/posts, collection/field definitions, site options, redirects, sections and widgets. SQLite integrity is `ok`. This includes existing drafts and retained trash; no original authoring row was added, removed or changed.

The original `/visual/test` main HTML is byte-identical to the backup. After restoring the normal host, `/`, `/visual/test`, `/pages/about` and `/posts` return 200. `/test`, both temporary `/studio/` addresses and the disabled native fixture route return 404. The normal homepage remains the demo's explicit page. See `output/preservation.json` for table counts and route results.

This pass changes acceptance tests and documentation only. No product-code fix or schema migration was needed. The workspace build was not repeated for these test/documentation changes; Task 22's earlier build evidence is recorded separately in [site administration acceptance](ADMINISTRATION-ACCEPTANCE.md).

## Boundaries

This pass covers local Node/SQLite behavior. Cloudflare/D1, PostgreSQL, production deployment, cross-browser acceptance and a second-host package installation remain separate checks. The normal demo retains its existing homepage and URLs. Task 23 was outside this pass; see the [implementation plan](IMPLEMENTATION-PLAN.md) for subsequent delivery.
