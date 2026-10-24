# Authenticated full-page preview acceptance

Task 20 was implemented and verified locally on 2026-10-22. See the [preview guide](PREVIEW.md) for authoring and host integration.

## Automated checks

- Workspace build, plugin typecheck, type-aware lint and demo Astro check passed. The demo check reported zero errors, warnings and hints across 24 files.
- All 201 unit/integration tests passed across 17 files.
- The focused Chrome preview scenario passed, followed by all 40 scenarios in the full Chrome suite. Browser tests used an isolated SQLite backup copy.
- A final guard limits Astro's cache opt-out call to enabled caching, avoiding a development-only warning. After that change, all 47 runtime tests, affected-file lint and formatting passed. The manual Chrome checks below also used this final code.

Coverage includes anonymous and insufficient-role rejection, disabled plugins, trashed pages, private/no-store headers, cache opt-out, invalid requests, saved-draft rendering, published versus draft shared sections and themes, live menus, mobile navigation, host/shared/blank layouts, editor controls and unchanged public content. Preview reads leave page and shared-section snapshots unchanged. The initial focused browser attempt exposed a pagination-helper race; the corrected helper passed both the focused rerun and full suite.

Evidence: `.artifacts/puck-20-build5`, `.artifacts/puck-20-browser2` and `.artifacts/puck-20-manual`. The full browser run preceded the final cache-enabled guard; the 47 runtime tests and manual walkthrough followed it.

## Signed-in Chrome

The existing Troy Robinson session saved a temporary private page, selected the shared layout and connected a Navigation block to the existing primary menu. The full-page preview rendered Home, About and Posts. With the shared-drafts option off, the unpublished shared regions remained absent. Enabling the option rendered the existing saved header and footer drafts without publishing them. The original Test page separately rendered its legacy Hero and links in the host layout.

Task 19's deferred spacing recheck passed with the primary menu selected in the expanded editor. The selector, refresh button, management link and help text have separate spacing and remain usable.

Screenshots under `.artifacts/puck-20-manual/output/`:

- `shared-draft-preview.png`: saved header, page menu, preview notice and footer.
- `menu-spacing.png`: selected primary menu and separated controls.
- `legacy-preview.png`: original Test page with host layout.

During development, hot reload closed Astro's module runner and interrupted a manual test-page save. Restarting the normal dev server and restoring the browser recovery draft allowed the save and complete walkthrough to pass. No original page was edited.

## Preservation and cleanup

The pre-change backup is `.artifacts/puck-20-backup`. Final checks in `.artifacts/puck-20-manual/output/preservation.json` confirm all original rows remain identical: 991 revisions, 1,974 plugin-storage records, 390 page rows, three shared-section rows, 11 media rows, one menu and three menu items. SQLite integrity is `ok`; the original `/visual/test` main HTML is byte-identical.

The original page, homepage, About page and Posts route return 200. The private test path, unassigned `/test` and disabled native fixture return 404. The temporary page was soft-trashed; only the original `test` page remains active. The original global theme remains unpublished. The normal demo runs on port 4321 without test mode or an isolated test database.

## Boundaries

This verifies the local Node/SQLite demo. Cloudflare/D1, PostgreSQL and production deployment acceptance remain outstanding. Preview links require an authorized session; anonymous, expiring share tokens remain deferred. Previews read the latest saved versions, not a frozen snapshot. Menus, links, forms and embeds retain their normal host behavior.
