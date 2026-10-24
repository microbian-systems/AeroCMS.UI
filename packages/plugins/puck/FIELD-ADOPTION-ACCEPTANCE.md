# Tasks 25C–26 and Stage 3 acceptance

The local Node/SQLite implementation adds bounded published-content blocks and field adoption tools. Setup is documented in [published content](CONTENT-QUERIES.md) and [field adoption](FIELD-ADOPTION.md). Verification uses the managed `.artifacts/puck25c26` run and a disposable copy of the demo database.

## Delivered behavior

- Published content uses host-configured sources with explicit collections, locales, public text fields and route prefixes. Native Puck controls select a source, limit, order and list/grid layout.
- Results contain only published, non-trashed entries. Private draft changes remain hidden until publication, and unpublishing removes entries from subsequent results. Unknown sources render an empty state with an editor notice.
- Queries return at most 12 entries, with five distinct queries allowed per document and Astro request. Repeated queries share a request-local result. Documents without query blocks perform no query lookup. Results are never persisted in a field or exported document.
- Entry routes use `protectContentQueries` in frontmatter to disable caching when a field has queries. Private entry preview headers remain private and noindex. Standalone Visual Page routes already use no-store.
- Article and Marketing starter profiles can be reviewed and customized in native field settings. Unrelated field options and existing values remain intact.
- Export includes the validated working document, bindings and authored fallbacks. Import validates supported versions, component set, size, blocks, nesting and the destination profile before showing a rendered preview. Choosing **Use imported document** changes only the dialog working copy. **Apply changes** commits through EmDash; **Cancel** discards it before autosave.
- Invalid imports retain the existing working copy. Read-only and stale-parent dialogs cannot import; read-only fields can export. Existing body fields are preserved, with no automatic Portable Text conversion.

## Signed-in Chrome

The user's existing signed-in Chrome session was used against the isolated database:

1. Opened a saved query field and inspected native source, limit, order and grid controls.
2. Changed the limit from two to one and saw one result. Cancelled, reopened, and confirmed the saved limit was still two.
3. Pasted a legacy version-one fragment containing a heading bound to the entry title and a published-content block. The import preview showed the resolved heading and a real published post.
4. Selected **Use imported document**, inspected the native canvas, then cancelled. The saved field still showed its original two-entry list.

`output/chrome-query-import.png` records the native editor after staging the import. The closed-field preview also displays the original results after cancellation. No manual test edit was saved to the original database.

## Issues fixed during acceptance

The React renderer now inherits its surrounding site runtime unless the host explicitly supplies one. This fixes missing queries, theme and menu data in closed-field and import previews; Astro rendering retains its explicit runtime contract.

Cache protection runs in the host page frontmatter, where Astro response headers can still be changed. Applying entry cache hints before the privacy/query helpers prevents those hints from overwriting no-store.

Existing browser assertions were updated for explicit Apply/Cancel, transient duplicate native action bars, and selectors made ambiguous by the new Published content palette label, duplicated URL links or related-post titles. These changes retain the original behavioral assertions.

## Verification

| Check                                                                          | Evidence                                                                     |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Workspace build                                                                | `logs/build.log`                                                             |
| 241 plugin unit/integration tests in 23 files                                  | `logs/unit.log`                                                              |
| Plugin typecheck and targeted type-aware lint                                  | `logs/plugin-types.log`, `logs/lint-final.log`, `logs/preview-test-lint.log` |
| Native editor, field workflow, query/adoption and site-theme browser scenarios | `logs/browser-final.log`, `logs/preview-browser-recheck.log`                 |
| Demo typecheck and production build                                            | `logs/demo-types-restored.log`, `logs/demo-build.log`                        |
| 184 native ContentEditor component tests                                       | `logs/admin-tests.log`                                                       |
| Original database, public HTML and route comparison                            | `output/preservation.json`                                                   |

The browser matrix covers native editing/history, responsive layouts, extension controls, page publication, entry bindings, Apply/Cancel and stale/read-only state, saved contextual preview, field profile restrictions, import/export, published query updates, Arabic controls, global theme inheritance and EmDash menus. The query integration test also checks unauthenticated source discovery, author permissions, explicit locales, private fields, trashed entries, malformed requests and disabled-plugin behavior.

All 33 distinct browser scenarios have passing results: 32 passed in the broad final run, and both contextual-preview scenarios passed after the heading selector correction. All 241 plugin tests and 184 native ContentEditor tests pass. The workspace and demo production builds, plugin typecheck, restored demo typecheck and targeted type-aware lint pass. The demo check reports zero errors, warnings or hints. The production build retains chunk-size and ineffective-dynamic-import advisories.

## Preservation and result

The normal demo is restored. All 3,851 original content/configuration rows in 17 protected tables exactly match the pre-test backup, including 393 visual pages, three shared sections, 999 revisions, 393 SEO records, native entries, schema, plugin storage, menus and media. SQLite integrity is `ok`. Only the scheduler's operational completion timestamp is excluded from the content comparison.

The original `/visual/test` main HTML is byte-identical. `/`, `/visual/test`, `/pages/about` and `/posts` retain their 200 responses. `/test`, temporary `/studio/` addresses and the disabled native fixture retain 404 responses. No existing page, draft, binding, setting or URL was migrated. Disposable field definitions and test entries remain confined to the isolated database.

Stage 3 acceptance is complete for the local Node/SQLite demo. Tasks 1–26 are complete for the stated local MVP scope; no numbered feature batch remains before using it locally.

## Scope and release boundaries

Stage 3 covers adding an optional Puck field to an existing content type, restricting its palette, previewing/importing a document, applying or cancelling, saving/publishing through EmDash and rendering in its real host template. Entry permissions and publication remain owned by EmDash.

Published-content sources currently use a fixed local prefix plus URL-encoded slug. Custom canonical routing, arbitrary filters, taxonomy queries and pagination are outside this block. Import/export transfers field documents and references, not media assets, source configuration or site settings. Shared header/footer palettes do not expose query blocks.

Cloudflare/D1 runtime acceptance, a package install in a second host and production deployment remain separate release checks. These results establish the local page/site/field-builder MVP, not those deployment targets.
