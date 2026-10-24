# Shared site sections acceptance

Task 18 covers shared headers and footers for standalone visual pages. The implementation and local acceptance use Node, SQLite and Chrome. Cloudflare/D1 and PostgreSQL deployment acceptance remain separate.

## Behavior covered

| Area | Verification |
| --- | --- |
| EmDash lifecycle | Private section drafts, explicit publication, publication-policy veto, unpublish, actor attribution and revision restore through core handlers. |
| Concurrency and access | Stale revisions and simultaneous writes reject conflicting changes; cross-section restore, anonymous access, insufficient permissions, missing CSRF and disabled-plugin requests are rejected. |
| Palette | Shared sections accept supported layout/text/image/link blocks only, including nested-slot validation at both the plugin API and direct EmDash save boundary. |
| Page layouts | Host is the compatibility default. Shared and blank choices stage privately and apply on page publication; old clients preserve the current choice, and older revisions restore the host layout. |
| Shared publication | Review lists the affected published pages. Cancel retains the private draft. Confirmation updates two opted-in pages without changing their content revisions. |
| Native editor | Section draft saves preserve native undo/redo. Restore reloads the saved revision for review. Header/footer editors use the same fields, theme and responsive controls as the existing fragment editor. |
| Routing | Root URLs and old-address 301 redirects remain valid when the page layout changes. The original `/visual/test` keeps its host header/footer. |
| Layout | Shared public output is checked at 375px without horizontal overflow; the editor and publication review are checked in Arabic/RTL. |

## Verification record

- The workspace build and demo Astro typecheck passed in `.artifacts/puck-18-build3`. The demo check reported zero errors, warnings or hints.
- Plugin typecheck and type-aware lint passed in `.artifacts/puck-18-full`. All 195 unit/integration tests passed, including the new shared-section cases.
- The focused Chrome shared-section workflow passed in `.artifacts/puck-18-browser`. The full run in `.artifacts/puck-18-full` passed 36 of 37 cases, including shared-section undo/redo, publication, private edits, restore, blank layout, redirects, mobile output and Arabic review. The semantic-content case timed out while paging through retained mappings after switching locale. Its bounded pagination helper now advances more frequently; that case passed twice in `.artifacts/puck-18-recheck`. All 37 distinct scenarios have passing evidence.
- Signed-in Chrome used the existing Troy profile, English locale and dark admin theme. The temporary `puck-18-chrome-review` page was created through Visual Pages and published at its root URL with the shared layout. Saving a header draft left the public region empty. The publication review listed that one page; confirmation made the header public. Publishing the footer rendered both semantic landmarks. Both sections were then unpublished, and their starter revisions restored to private drafts through the history UI. The original `/visual/test` still rendered its legacy Hero, links and host navigation/footer.
- Screenshots are in `.artifacts/puck-18-manual/output/logged-in-chrome-review.png` and `logged-in-chrome-public.png`. The new palette initially replaced the translated category title; the final editor preserves the existing localized title, verified in Chrome as **Content**.

Final evidence in `.artifacts/puck-18-manual/output/preservation.json` confirms that all 356 original page rows, 872 revisions, 1,726 plugin-storage records and 11 media rows are unchanged. Original page rows have a null optional shell field. The original `/visual/test` main HTML is byte-identical, its live revision and empty draft pointer are unchanged, and SQLite integrity is `ok`. Only the original `test` page remains active; the acceptance pages are in trash. Both shared sections are unpublished starter drafts. The homepage, search, standard About page, posts and RSS return 200; the native test fixture and trashed acceptance URLs return 404. Final plugin typecheck, type-aware lint and whitespace checks passed in the same run.

## Compatibility and boundaries

The pre-change SQLite backup and row snapshot are in `.artifacts/puck-18-backup/output`. Final verification compares original page, revision, plugin-storage and media rows and the original public page's main HTML. New optional schema fields and the two shared-section entries are additive. Test pages are soft-trashed after verification; section drafts remain available but unpublished.

One shared header/footer pair is supported. Global theme publication and EmDash menu bindings are Task 19; a full-page draft preview with the real shell is Task 20. Standard page/blog templates are unchanged. The section editors use explicit saves and export, with no section autosave or browser recovery workflow. History exposes the latest 50 saved records. Public shared layouts use uncached requests; deployment caching must invalidate all affected pages when a section changes.


