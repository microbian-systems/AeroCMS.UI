# Menus and global themes acceptance

Task 19 was implemented and verified locally on 2026-10-22. See [authoring and runtime behavior](MENUS-AND-THEMES.md).

## Automated checks

- Workspace build, plugin typecheck, type-aware lint and demo Astro check passed. The demo check reported zero errors, warnings and hints across 23 files.
- All 200 unit/integration tests passed across 17 files.
- The full Chrome suite passed 38 scenarios. A subsequent focused run passed three scenarios: expanded menu/theme acceptance, native root-field undo/redo and shared-section regression. Together these cover 39 distinct scenarios.
- Browser tests used a SQLite backup copy. Test mode requires an explicit isolated database and keeps Playwright output separate from that database.

Coverage includes nested menu rendering, keyboard behavior, theme opt-in and local fallback, published header inheritance with a local footer, private header drafts, affected-page review, rollback, incomplete color input, native history and existing shared-section behavior. The before-save hook also has a regression for new headers without a theme mapping.

Evidence: `.artifacts/puck-19-build8`, `.artifacts/puck-19-browser2` and `.artifacts/puck-19-focused`. The final change after those checks adds spacing to the menu selector controls. Its deferred visual recheck passed during Task 20 in signed-in Chrome: the selector, refresh button, management link and help text are separated. The final screenshot is `.artifacts/puck-20-manual/output/menu-spacing.png` (English UI, primary menu selected, expanded editor, desktop viewport). Task 20's full 40-scenario regression run also passed.

## Signed-in Chrome

Using the existing Troy Robinson session, a temporary root-level page was created, a Navigation block was dragged onto the canvas and connected to the existing primary menu. Native root fields enabled global-theme inheritance. Theme publication review listed that page, and the public page rendered the dark theme and Home/About/Posts links.

Changing the navigation's accessible name and saving a private draft left its published name unchanged. Screenshots are in `.artifacts/puck-19-manual/output/theme-published.png` and `navigation-editor.png`.

The test global theme was subsequently unpublished through the local API and its private draft reset to the original preset. The temporary page was moved to trash. Final preservation checks passed: every original row in the seven protected tables matches the backup, SQLite integrity is clean, and the original `/visual/test` main HTML is identical. The homepage, standard About page and Posts route return 200; the temporary page and test fixture return 404. Only the original `test` page remains active. Evidence is under `.artifacts/puck-19-final2`.

## Boundaries

This acceptance covers the local Node/SQLite demo. It does not establish Cloudflare/D1, PostgreSQL or production deployment acceptance. Existing standard-page and blog routing remains host-owned. Puck page menu links currently use custom URLs; EmDash's standard content-reference resolver does not resolve Puck's address registry. Full-page draft preview was delivered subsequently in [Task 20](PREVIEW.md).
