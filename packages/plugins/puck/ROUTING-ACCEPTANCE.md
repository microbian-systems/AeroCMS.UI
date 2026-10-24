# Page identity and root routing acceptance

Tasks 16–17 were implemented and verified locally on 2026-10-22 against the simple demo on Node/SQLite. This record covers stable page identity, editable addresses and Astro host routing. Standard EmDash page and blog URL migration remains separate.

## Delivered behavior

- The editor and revision APIs use stable EmDash IDs. Original slug lookup remains supported for older clients.
- New editor-created demo pages propose root URLs. Authors can save nested paths, then publish to make the new address public. Saving alone leaves the live content and URL unchanged.
- Old published addresses and the compatibility `/visual/<slug>` address redirect directly to the current published path. Redirects return 301, retain query strings and use `no-store`. Trailing-slash requests normalize to the saved path.
- Revision restore stages the historical path in a private draft. Publishing a rollback redirects the intervening published address without creating a chain or loop. Unpublishing removes the page and its redirects from public access.
- Conditional reservations protect duplicate addresses, abandoned drafts and retained trash. System namespaces and explicit host route patterns are reserved. Generic content writes cannot assign another page's addresses.
- The plugin defaults to `/visual`; hosts can configure another prefix or root routing and a custom renderer. Homepage assignment is opt-in and cannot override an explicit host index unless that handler delegates to Puck.

## Browser acceptance

The signed-in Chrome session used the existing Troy Robinson account. A temporary Landing page was saved and published at `/puck-17-chrome-review`, then changed to `/puck-17-chrome-review/details`. The nested address returned 404 while it was a draft; the original public link remained unchanged. Publishing activated the nested page. Opening both the legacy `/visual/...` address and the old root address reached the nested page with the query string intact.

The same session rejected `/search`, unpublished the page, verified both old and new paths were unavailable, and opened the original `/visual/test` with its legacy Hero and links. The screenshot is `.artifacts/puck-17-browser/output/manual-root-editor.png`.

Automated Chrome coverage includes ID-based editing, duplicate paths, reserved paths, draft isolation, publication, redirects, restore and rollback, unpublish, new root pages, trailing slashes, homepage protection and Arabic layout. Existing native Puck, content, media, templates, recovery and revision workflows are included in the regression suite.

The first full run passed 35 of 36 cases. The routing case exposed a URL collision also triggering the stale-draft banner. Path conflicts now carry a distinct API code so the editor reports the collision without claiming that the saved revision changed. All 11 routing, recovery and revision cases passed after the fix. Together these runs cover all 36 browser cases; the full suite was not repeated after this focused correction.

## Verification and preservation

The workspace build, plugin typecheck, type-aware lint and demo Astro check passed. The plugin suite passed all 191 unit/integration tests. Build and typecheck evidence is in `.artifacts/puck-17-build`; the final error-feedback checks are in `.artifacts/puck-17-routing-check`. The original full browser run is in `.artifacts/puck-17-browser`.

The pre-change SQLite backup and snapshot are in `.artifacts/puck-16-backup/output`. Final preservation verification passed: every original field matches in all 771 revision rows, 1,481 plugin-storage rows, 316 visual-page rows and 11 media rows. The additive `routing` column is null for all original pages. The original public main HTML is byte-identical, its live revision and absent draft are unchanged, and SQLite integrity is `ok`. Temporary acceptance pages were exported and soft-trashed; their revisions remain available.

Final preservation evidence is in `.artifacts/puck-17-final/output/preservation.json`. The existing `/visual/test` remains at that address; `/test` is not created automatically. To move it later, edit its draft path and explicitly publish. The normal demo retains its homepage, `/pages/about`, `/posts`, search and RSS routes, and the native test fixture is disabled.

## Remaining boundaries

Cloudflare/D1 and PostgreSQL runtime acceptance, package installation outside this workspace and deployment are not covered by this local pass. Homepage ownership is covered by policy/runtime tests; the logged-in demo retains its existing blog homepage. Canonical/social metadata, sitemaps and search integration remain Task 21. Shared site sections are the next planned batch, Task 18.

See the [routing guide](ROUTING.md) for host setup, custom API entrypoints, address retention and rollback instructions.
