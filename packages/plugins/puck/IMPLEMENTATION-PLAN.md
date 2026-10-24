# Puck plugin inventory and implementation plan

Assessment date: 2026-10-21. The inventory records the starting assessment. Delivery status below describes subsequent implementation; remaining stages are proposed work.

**Native restoration status:** N1-N5 are complete for the local Node/SQLite demo. The [native acceptance ledger](NATIVE-ACCEPTANCE.md) records coverage, fixes and explicit boundaries. The media batch and Tasks 11A–26 are implemented as described below; deployment acceptance remains outstanding. Existing delivery records below are historical evidence.

The requested order is: **complete page builder, whole-site builder, then deeper integration with EmDash content fields**. The native plugin, shared renderer, and existing JSON field must continue working throughout those stages.

The starting inventory below records the original MVP. Delivery records cover the page builder, whole-site builder and content-field integration. Release checks remain separate from local feature completion.

## Tasks 25C and 26 delivery: content queries and field adoption

**Subsequent release check:** [Second-host installation acceptance](SECOND-HOST-ACCEPTANCE.md) passes for a fresh Node/SQLite app using coordinated core/admin/Puck tarballs. Stock npm EmDash 1.3.1 remains incompatible with the candidate; coordinated publication and deployment acceptance are still required. See the [installation guide](INSTALLATION.md).

Published content blocks display host-configured public sources as a list or grid. Each source fixes its collection, locale, route prefix and public text fields. Query results follow EmDash publication, exclude drafts and trash, and remain outside saved documents. Limits are five distinct queries per document/request and 12 entries per query. The host cache helper prevents stale query results in entry routes. See [published content](CONTENT-QUERIES.md).

Field adoption includes Article and Marketing starter profiles, host-rendering examples and validated JSON import/export. Imports require a rendered preview and explicit use before replacing the dialog working copy; Apply commits to EmDash, while Cancel discards it. Legacy documents upgrade through the existing parser, bindings and authored fallbacks round-trip, and read-only fields can export. Existing Portable Text fields remain intact; automatic conversion is outside this slice. See [field adoption](FIELD-ADOPTION.md).

The [Stage 3 acceptance record](FIELD-ADOPTION-ACCEPTANCE.md) records checks, signed-in Chrome evidence and preservation verification. No document version, existing URL or publication ownership changes are required.

## Task 25B delivery: entry field bindings

Native fragment fields can bind supported block text, links and images to the owning entry. Puck retains its native field controls and read-only indicators; authored values remain available as fallbacks. Apply commits binding changes to the entry, while Cancel discards them. Host templates explicitly allow which entry fields may render publicly. Saved preview and publication use EmDash's existing draft and published-entry loaders.

See the [binding guide](FIELD-BINDINGS.md) and [acceptance record](FIELD-BINDINGS-ACCEPTANCE.md) for scope, checks and preservation evidence. Existing document versions, page URLs and publication ownership are unchanged.

## Task 25A delivery: contextual entry preview

Saved top-level Puck fields can open EmDash's signed preview of the owning entry. A fragment adapter renders the loader-selected field inside the host's existing template without duplicating site chrome. The simple demo integrates the optional field in its post template. Preview uses the saved entry; it neither applies the dialog working copy nor saves or publishes content. Native entry permissions and publication remain authoritative.

The workspace build, plugin/admin/demo typechecks, targeted type-aware lint, 229 plugin tests, 184 ContentEditor tests and nine field browser scenarios pass. The signed-in Chrome flow verified cancelled edits stay out of preview, applied changes appear after autosave, and the public article retains its published content. See the [preview guide](FIELD-PREVIEW.md) and [acceptance record](FIELD-PREVIEW-ACCEPTANCE.md).

A working local page/site/field-builder MVP is available. Tasks 25C and 26 are recorded above. Independent candidate installation is verified; coordinated package publication and deployment checks remain release work.

## Task 24 delivery: explicit field dialog workflow

Native Puck field dialogs keep a local working copy. Apply validates and updates the owning entry; Cancel and Escape discard unapplied edits without reaching autosave. Parent value/profile changes block stale Apply, read-only changes prevent writes, and EmDash retains applied values and save errors. Canvas Escape reaches the outer dialog; nested dialog cancellation leaves the field open.

The workspace build, 224 plugin tests, typecheck and targeted lint pass. Ten existing editor browser scenarios and seven field workflow/profile scenarios pass across the regression and final focused runs. The existing signed-in Chrome session verified Cancel, Escape, Apply/autosave, reload and cancellation after an earlier Apply. See the [acceptance record](FIELD-DIALOG-ACCEPTANCE.md) and [field workflow](FIELD-PROFILES.md#save-and-publish-with-emdash).

Tasks 25A–25C and 26 are recorded above.

## Task 23 delivery: per-field editing profiles

Content-type field settings can select a native Puck widget, restrict its blocks, limit shared Appearance and responsive Layout overrides, and initialize new values with the published global theme. Profiles are enforced recursively on save, publish and schedule. Existing values are retained, with conflicts reported instead of silently removing content. Native fields receive required/read-only state from the EmDash entry editor.

The workspace build, 224 plugin tests, 248 admin component tests, package typechecks and targeted lint/formatting pass. All 43 distinct browser scenarios have passing results across the regression run and focused rerun. The signed-in Chrome workflow covered profile settings, restricted editing, save/reload and publication through EmDash. See [field profiles](FIELD-PROFILES.md) and the [acceptance record](FIELD-PROFILES-ACCEPTANCE.md).

Task 24 delivery is recorded above.

## Stage 2 acceptance

Completed locally on 2026-10-23. The whole-site workflow covers an opted-in homepage, nested addresses and redirects, shared header/footer, EmDash navigation, global theme publication and revision rollback, private full-page preview, SEO/search/sitemap, mobile keyboard navigation and restoration of the prior site configuration. Testing used isolated database copies and the existing signed-in Chrome session.

All 43 distinct browser scenarios have passing results, including a focused administration rerun after correcting a test startup race. All 211 plugin unit/integration tests, plugin typecheck, targeted type-aware lint and formatting passed. The original database matches the backup across 3,852 rows in 17 protected tables; the original Test page main HTML is byte-identical and existing route behavior is preserved. See [Stage 2 acceptance](STAGE-2-ACCEPTANCE.md) for the complete record and repeatable homepage test host.

Task 23 delivery is recorded above. Cloudflare/D1 and other deployment checks remain outstanding.

## Task 22 delivery

Implemented locally on 2026-10-23: Visual Pages searches published and saved draft titles, slugs and paths, filters active/published/draft/trash entries, and paginates matching entries. Each row distinguishes saved-draft and published references to shared headers/footers and the global theme.

Duplication copies the saved draft into a new private page with fresh block IDs and a host-appropriate URL. Media and shared resources remain linked; the canonical override is cleared. Trash retains content, revisions and SEO. Restore returns a private draft. Permanent deletion requires an administrator, a trashed entry, its current revision and a matching typed slug. URL reservations and legacy mappings remain as tombstones. Existing admin-only trash permissions are preserved.

See [site administration](ADMINISTRATION.md) for authoring, permissions and retention, and [acceptance](ADMINISTRATION-ACCEPTANCE.md) for verification. The subsequent Stage 2 acceptance checkpoint is recorded above.

## Task 21 delivery

Implemented locally on 2026-10-22: visual pages expose SEO title, canonical URL, social sharing image and noindex controls. Draft metadata lives in the content revision; publication updates EmDash's live SEO metadata after the revision and policy checks. Full-page previews remain private and noindex.

Administrators can enable a derived text index for visual pages. The simple demo includes them in LiveSearch and full search results. EmDash's existing search queries exclude noindex pages and return canonical links; its sitemap uses published canonical addresses. Draft changes remain private, and unpublish removes discovery results. Setup preserves authored records and backfills older custom paths without moving pages.

See [search and sharing](SEO.md) for setup and host integration. The [acceptance ledger](SEO-ACCEPTANCE.md) records verification and deployment boundaries. Task 22 delivery is recorded above.

## Task 20 delivery

Implemented locally on 2026-10-22: authenticated full-page previews render the saved page draft with its selected host, shared or blank layout. The default composition uses published headers, footers and global theme. An explicit checkbox includes saved shared drafts instead. Menus use current EmDash items. Opening a preview reads content without saving revisions, changing URL claims or publishing anything.

Preview uses the editor's activation and permission boundary, private/no-store responses, a no-referrer policy and noindex metadata. The simple demo shares its public page shell with preview. Custom hosts can supply a preview entrypoint and the same component extensions. The native Puck canvas preview remains available for unsaved work.

Verification passed: workspace build, plugin/demo typechecks, type-aware lint, 201 unit/integration tests and all 40 Chrome scenarios. The final cache-enabled guard passed the 47 runtime tests and signed-in Chrome walkthrough. Every original row in the seven protected tables and the original public main HTML match the backup. Task 19's menu spacing recheck also passed.

See the [preview guide](PREVIEW.md) for authoring and host integration and the [acceptance ledger](PREVIEW-ACCEPTANCE.md) for evidence and boundaries. Optional expiring, revocable share tokens remain deferred. Tasks 21 and 22 delivery are recorded above.

## Task 19 delivery

Implemented locally on 2026-10-22: Navigation blocks reference existing EmDash menus in pages and shared sections. Nested menus support responsive expansion, keyboard navigation and progressive enhancement. Menu records remain in EmDash; the editor can refresh references without resetting native history.

Global themes have private drafts, publication review, affected-page previews, revision restore and unpublish. Each page, header and footer opts in independently and retains its local fallback theme. Existing documents and URL claims are not rewritten. See the [menus and themes guide](MENUS-AND-THEMES.md) and [acceptance ledger](MENUS-THEMES-ACCEPTANCE.md).

Task 20 delivery is recorded above. Optional expiring, revocable share links remain a separate slice. Tasks 21 and 22 cover SEO/discovery and site administration.

## Task 18 delivery

Implemented locally on 2026-10-22: one shared header and footer, each with an EmDash draft, published version and revision history. A restricted Puck fragment palette supports layout, text, images and links, including responsive and theme controls. Native draft saves retain undo/redo history. Publishing saves the draft, shows the affected published pages, and requires explicit confirmation. Unpublishing removes that region while preserving its draft; restoring a revision stages a private draft.

Visual pages opt into the shared layout through a revisioned **Page layout** choice. The alternatives are the existing host layout and a blank canvas. Existing pages, drafts and addresses are preserved; publication of a section does not revise or publish page content. The simple demo integrates shared sections outside the main landmark for both root and legacy routes. Standard pages, blog templates and the homepage retain their host layout.

Verification passed: workspace build, plugin/demo typechecks, type-aware lint, 195 unit/integration tests and all 37 distinct Chrome scenarios (one pagination-helper timeout was corrected and passed twice on recheck). Signed-in Chrome verified publication and revision restore. All original rows and the original public main HTML match the pre-change backup. The acceptance ledger records the runs and cleanup.

See the [shared-section guide](SITE-SECTIONS.md) for authoring and host setup, and the [acceptance ledger](SITE-ACCEPTANCE.md) for verified behavior and deployment boundaries. Tasks 19 and 20 delivery are recorded above.

## Tasks 16–17 delivery

Implemented locally on 2026-10-22: stable EmDash page IDs, editable revisioned paths, root and nested URLs, and host-aware routing. The simple demo proposes root paths for new editor-created pages. Existing pages keep their addresses until an author changes the draft path and publishes. The original `/visual/test` is preserved.

Draft paths stay private. Publishing updates content and address together; old published addresses redirect directly to the current address with 301 responses and preserved query strings. Restoring a revision stages its historical address without publishing. Path reservations prevent collisions across pages, abandoned drafts and retained trash. Explicit Astro routes and system namespaces are protected; the existing demo homepage, standard pages and blog routes remain in place.

The integration supports a configurable prefix and an opt-in homepage on a host that delegates that route. The default plugin prefix remains `/visual`. See the [routing guide](ROUTING.md) for host configuration, custom renderers, API compatibility and rollback, and the [routing acceptance ledger](ROUTING-ACCEPTANCE.md) for verification. Tasks 18 and 19 delivery are recorded above. Migrating standard EmDash pages and blog routes remains a separate follow-up.

## Stage 1 acceptance record

Completed locally on 2026-10-22. The [Stage 1 acceptance ledger](STAGE1-ACCEPTANCE.md) records the landing page composed in signed-in Chrome, independent nested columns, themed Hero/CTA, rich text, gallery, reusable section, responsive publication, private drafts, interrupted-edit recovery and revision restore. A second page replayed template insertion, publishing, saving, recovery and restore through keyboard controls.

All 161 plugin tests and the final full set of 34 Chrome cases passed. The palette-drag regression was stabilized by saving initial metadata and waiting for an enabled, highlighted drop target with stable bounds; three traced repetitions also passed. Production editor, storage and routing code are unchanged. All original database rows and the original `/visual/test` main HTML match the pre-test backup. Temporary acceptance pages are in trash, templates are archived, and the normal demo runs without the native test fixture.

This checkpoint preceded Tasks 16–17, whose routing delivery is recorded above. Cloudflare/D1/R2 acceptance and successful Forms submissions remain separate from this local page-builder result.

## Task 15 delivery

Implemented locally on 2026-10-21 and verified after restart on 2026-10-22: retained revision history and restore-to-draft for standalone Visual Pages. The plugin reuses EmDash's revision snapshots, actor attribution and post-save retention; no database migration or bulk pruning is introduced.

- **Revision history** lists 20 snapshots per page with author/time and current-draft/published markers. SQLite timestamps are returned as UTC for correct local display. Editors can inspect and export a selected snapshot before restoring it.
- History waits for pending edits and saves to finish. Confirmed restoration validates the historical document and media, stages a new revision through the existing EmDash save path, and reloads the Puck canvas. It does not publish, change the slug or touch the stable page mapping. Visual fragments retain their parent entry's history flow.
- Revision reads are scoped to the selected page. Restore requires editor access, an enabled plugin, CSRF protection and the current page revision. A concurrent save, missing page or pruned revision rejects restoration; errors leave the history dialog available for review or retry.
- Existing retention keeps the latest 50 snapshots and protects older current/published pointers. History supports paging through all retained snapshots. Legacy documents upgrade on a copy; historical records are not rewritten.

See the [revision restore guide](README.md#restore-a-saved-revision). The workspace build, plugin/demo typechecks, type-aware lint and demo production build passed. All 161 unit/integration tests passed in `.artifacts/puck-15-build2`; the final full Chrome suite passed all 34 cases in `.artifacts/puck-15-resume`, including revision inspection/export, cancellation, restore/reload, concurrent edits in Arabic layout and retry after a failed restore. Earlier interrupted runs remain recorded separately.

Manual verification used the signed-in Troy Chrome profile at `/_emdash/admin/plugins/plugin-puck/pages` with the `puck-15-chrome-review` fixture, English locale and dark admin theme. Restoring an older snapshot created an attributed draft that survived reload and a computer restart; the previous private draft remained in history, while the public SEO description and URL stayed unchanged. The screenshot is `.artifacts/puck-15-resume/output/logged-in-chrome-revisions.png` (1829 × 852 capture).

Final preservation evidence in `.artifacts/puck-15-final/output/preservation.json` confirms all 485 original revisions, 951 plugin-storage records, 211 page rows and 11 media rows are unchanged. The original `/visual/test` main HTML is byte-identical, its published revision and draft state are unchanged, and SQLite integrity is `ok`. Temporary verification pages were soft-trashed. The normal demo runs on port 4321 with the native test fixture disabled (404). Cloudflare/D1 deployment acceptance remains separate.

## Task 14 delivery

Implemented locally on 2026-10-21: browser recovery/export, conflict resolution and serialized draft autosave for standalone Visual Pages. The document envelope, database schema and existing URL contract remain unchanged. Visual-field dialogs retain their parent EmDash form's save behavior.

- Each editing session checkpoints its current draft in browser storage, scoped by origin and the authenticated account ID. Separate tabs retain separate copies. Unfinished pages can be recovered before a valid title/slug exists. Recovery copies are cleared only after the corresponding save acknowledgement or an explicit discard; a failed reload keeps the current recovery copy.
- **Recoverable drafts** offers restore, JSON export and discard. Restoring validates the document and loads it for review with autosave paused. Storage failures produce a visible warning while in-memory editing, export and server saves remain available. Export does not add JSON import or server revision browsing.
- Autosave waits 2.5 seconds after edits and saves a private EmDash draft through the existing revision checks. Opening a page alone does not save. A pending save is acknowledged before a queued Publish uses its revision. Failed or uncertain saves cancel queued publication and pause autosave. Newer edits survive slow responses and retain the acknowledged revision in their recovery checkpoint.
- Conflicts preserve the local draft and stop writes. Authors can export both versions, reload the saved page, or explicitly adopt the latest revision before saving their local draft. Another concurrent change is checked again by the server. A new page can resolve a URL collision by choosing another slug, without modifying the existing page. Published snapshots and existing immutable slugs retain their behavior.

Verification includes 157 passing unit/integration tests, a passing 30-case Chrome regression run and a subsequent passing six-case recovery run after the URL-collision fix (31 distinct browser cases overall). Recovery cases cover failed/offline writes, reload/restore, exports, stale revisions, delayed autosave/publication ordering, cancellation after failed autosave, incomplete drafts, storage quota failure, Arabic/RTL and URL collisions. The new collision regression was observed failing before its fix. The initial focused run had three admin-startup timeouts before reaching the editor; the setup wait was aligned with the existing browser suite.

Logged-in Chrome separately verified an unfinished draft appearing in a fresh tab, restore/review, template insertion, Save draft, explicit publication, subsequent private autosave and reload. The public metadata retained its published value while the draft changed. The original `/visual/test` rendered its legacy Hero and links.

The workspace build, plugin/demo typechecks and builds, and type-aware lint passed. All 416 original revisions, 802 plugin-storage records, 176 pages and 11 media rows match the pre-change SQLite snapshot. The original `/visual/test` main HTML is byte-identical, its live revision and draft state are unchanged, and database integrity is `ok`. Temporary verification pages were soft-trashed. The normal demo was restarted on port 4321 with the native test fixture disabled. Final evidence is recorded in `.artifacts/puck-14-final`. Earlier evidence is in `.artifacts/puck-14-baseline`, `.artifacts/puck-14-check2`, `.artifacts/puck-14-browser`, `.artifacts/puck-14-browser2` and `.artifacts/puck-14-collision2`. The logged-in Chrome screenshot is `.artifacts/puck-14-final/output/logged-in-chrome-recovery.png`. See the [recovery guide](README.md#recover-an-interrupted-draft). Task 15 delivery is recorded above; Cloudflare/D1 deployment acceptance remains separate.

## Task 13 delivery

The Puck header includes a template library with four curated layouts: Landing page, About page, Feature section and Call to action section. Editors can save the current page or a selected block and its nested slots to a shared, paginated library, then insert independent copies, rename entries or archive them. Templates use a separate declared plugin-storage collection with authenticated, permission-gated, CSRF-protected routes and revision-checked mutations. Library reads and writes do not change EmDash page revisions or add public-render queries.

Insertion regenerates every registered component ID, including nested extension slots, checks collisions and validates the combined document before dispatching one native Puck history action. Existing content, legacy Hero shape, page metadata, theme and URLs remain intact. Page templates cannot enter fragment fields, and page-only blocks in saved sections fail fragment validation. Read-only editors hide the library; native component copy restrictions apply when capturing layouts. Missing media or unavailable component packs prevent insertion while metadata-only management remains available for archiving.

Copies are independent, including after their source library entry is archived. Media references still share EmDash assets. Linked global sections, thumbnails, library import/export and in-place template-content editing remain separate enhancements. To revise a library layout, insert and edit a copy, save a new entry, then archive the prior entry. See the [authoring guide](README.md#reuse-templates-and-sections).

Acceptance found and fixed a legacy Hero round-trip issue: Puck initializes missing native slots to empty arrays. The editor adapter removes only a newly introduced empty action slot, preserving already-authored actions. Regression coverage checks the stored shape after template insertion, save, reload and publication.

Validation: workspace build, plugin/demo typechecks and builds, type-aware lint and 155 unit/integration tests passed. The full Chrome run passed 24 cases and encountered one intermittent failure in the existing empty-canvas palette-drag test. That unchanged test passed both traced repeats; its drop sequence was strengthened to wait for the current target's hover acceptance during canvas auto-fit, and both verification repeats passed. These runs cover all 25 browser cases, including template copies, native Undo/Redo, page/section storage, rename/archive, draft isolation, publication, RTL, keyboard focus and read-only/copy restrictions.

Logged-in Chrome separately verified starter insertion, Undo/Redo, saving/inserting a section, independent editing, draft reload, publication, renaming and archiving. All 368 original revisions, 704 plugin-storage records, 156 pages and 11 media rows match the SQLite snapshot. The original `/visual/test` main HTML is byte-identical, its live revision and draft state are unchanged, and database integrity is `ok`. Temporary pages were soft-trashed, test templates archived, and the normal demo restarted with the native test fixture disabled.

Evidence: `.artifacts/puck-13-baseline`, `.artifacts/puck-13-build`, `.artifacts/puck-13-browser2`, `.artifacts/puck-13-browser-full`, `.artifacts/puck-13-drag` and `.artifacts/puck-13-final`. Task 14 (draft recovery) is next.

## Task 12 delivery

Table adds native nested arrays, captions, column headers and optional row headers, with local horizontal scrolling. Accordion uses native details/summary disclosures. Tabs use native section arrays and rich-text fields, server-render all panel content, and enhance with a small keyboard/ARIA script. The same enhancement runs in the editor and public Astro output; public pages do not hydrate Puck or React. Left/Right, Home/End, RTL navigation and no-JavaScript fallbacks are covered.

Video embed accepts validated HTTPS YouTube and Vimeo URLs and constructs canonical player URLs. EmDash form is a prototype same-origin frame adapter using the host's registered `emdash-form` Astro component. The demo does not enable Forms; missing/disabled/inactive forms show an explicit unavailable message. Successful submissions, attachments, spam protection and notifications through the adapter still need acceptance with Forms enabled. No submission backend or duplicate form-definition storage was added. Accordion/tab panels contain rich text; nested arbitrary block slots, a form picker and automatic frame sizing remain separate enhancements.

Validation passed: workspace build, plugin/demo builds and typechecks, type-aware lint, 148 unit/integration tests and all 22 Chrome browser cases. A strengthened focused run additionally verified tab-panel duplication/deletion. Logged-in Chrome exercised palette dragging for all five blocks, native array/rich-text edits, save/reload/publication, live tab switching, the real YouTube frame and unavailable-form fallback. The original `/visual/test` route and legacy Hero were checked in Chrome.

Preservation verified all 324 original revisions, 623 plugin-storage rows, 139 pages and 11 media rows against the SQLite backup. Database integrity is `ok`; the original live revision and draft state are unchanged. Legacy page markup differs only by the new tab-enhancement script. Disposable acceptance pages were soft-trashed, and the normal demo was restarted with the native test fixture disabled.

Evidence: `.artifacts/puck-12-build`, `.artifacts/puck-12-browser-full` and `.artifacts/puck-12-final`. The [authoring guide](README.md#add-structured-and-interactive-content) documents block limits, supported providers and the form prototype boundary.

## Task 11B delivery

Feature list adds native array editing for feature headings, descriptions and optional links. Testimonial provides inline quotation and attribution fields, an optional source link and an EmDash portrait. Logo grid provides native array editing for image/name/link entries, with accessible text fallbacks, contain sizing and responsive columns. All three work in pages and fragments and reuse theme tokens and responsive appearance controls. Their media joins the existing bounded public-media lookup.

Existing component contracts, document versions, routes and publication ownership remain unchanged. The [authoring guide](README.md#add-features-testimonials-and-logos) describes the controls. Unit/integration coverage checks document round trips, nested fragments, safe links, bounded arrays, text escaping, media validation and visitor URLs; the browser case exercises native editing, duplicate/delete, draft reload, publication and responsive geometry.

Validation passed: workspace build, plugin/demo builds and typechecks, type-aware lint and 134 unit/integration tests. All 20 existing Chrome cases passed; the new marketing-block case passed in a focused run, including 375/768/1280px geometry, anonymous media, draft/live separation and light/dark link colors. Logged-in Chrome verified palette dragging, native array duplication, media search/selection, inline testimonial editing, save/reload and publication.

The public dark-theme check exposed site link colors overriding the new blocks' text color. Scoped link inheritance fixes the contrast mismatch; the browser regression checks feature, testimonial and logo links in both site color modes. The initial native-fixture run encountered stale Vite modules after builds; restarting the demo after build completion restored the fixture and its existing acceptance cases.

Preservation against `.artifacts/puck-11b-backup` confirms all 286 original revisions, 552 plugin-storage records, 124 page records and 11 media records match exactly. `/visual/test` retains byte-identical main HTML and SQLite integrity is `ok`. Disposable acceptance pages were moved to trash; Test remains the only active page. The normal local demo is running with the native acceptance fixture disabled. Evidence: `.artifacts/puck-11b-build`, `.artifacts/puck-11b-browser-full2`, `.artifacts/puck-11b-browser-focused2` and `.artifacts/puck-11b-final`. The focused run contains the corrected published-page screenshot from logged-in Chrome. Cloudflare deployment acceptance remains separate.

## Task 11A delivery

Hero now supports stacked, split and background-image compositions, eyebrow text, heading levels, EmDash media and native Button slots. Card adds stacked/split layouts, optional images and captions, a nested content slot and action buttons. Call to action provides stacked and side-by-side text/actions. All reuse page themes, shared responsive appearance controls and the existing media validation/public URL resolver. Card and CTA are available in fragments; Hero remains page-only. Task 11B delivery is recorded above.

Existing Heroes without a composition retain their original public markup. The editor adapter explicitly supplies legacy mode because Puck merges new-component defaults into canvas render props; saving removes that editor-only default again. Old pages can opt in to an enhanced composition. Document versions, slug mappings, drafts and publishing ownership are unchanged.

The [authoring guide](README.md#compose-hero-card-and-call-to-action-blocks) describes the controls. The new browser case covers native fields, legacy composition, EmDash media, draft/live separation, anonymous rendering and responsive geometry. Logged-in Chrome additionally exercises new-block dragging and a Button nested inside CTA inside Card.

Validation passed: workspace build, plugin/demo builds and typechecks, type-aware lint, 125 unit/integration tests and all 20 Chrome browser cases. Manual Chrome testing exposed an empty native action slot squeezing inline CTA text; a new regression reproduced a zero-width text column before the grid-layout fix. The strengthened composed-block case passed afterward, including empty-slot geometry and background-image field switching. Logged-in Chrome confirmed the corrected layout, media controls, save/reload, publication and the action link to `/visual/test`.

Preservation against `.artifacts/puck-11a-backup` confirms all 247 original revisions, 478 plugin-storage records, 108 page records and 11 media records match exactly. `/visual/test` retains byte-identical main HTML and SQLite integrity is `ok`. Disposable test pages were moved to trash; Test remains the only active page. The normal local demo is running with the acceptance fixture disabled. Evidence: `.artifacts/puck-11a-build1`, `.artifacts/puck-11a-browser-full`, `.artifacts/puck-11a-empty-regression`, `.artifacts/puck-11a-verify-final` and `.artifacts/puck-11a-finish`. Cloudflare deployment acceptance remains separate.

## Media batch delivery

Implemented on 2026-10-21. The editor uses EmDash's media library API for filename search, cursor pagination and direct upload. Image gains optional captions, fit, aspect ratio and focal point controls. Gallery uses native Puck array controls; Video, Audio and Download use library assets and standard browser output. Controls honor read-only state and existing EmDash upload permissions. Upload errors preserve the current selection.

Existing Image documents keep their property shape and rendering when the new options are absent. Document versions, page routes, drafts and publishing ownership are unchanged. Assets are validated by ID and MIME type on save. Public rendering resolves storage keys through the request-aware EmDash runtime: plugin API asset URLs require authentication, so using them directly would break anonymous playback. This requires a bounded lookup per 90 distinct media IDs, with no lookup for pages without media; it avoids per-image queries. Rendering does not persist these resolved URLs.

The [media guide](README.md#add-media) describes authoring. Browser regression fixtures are synthetic assets under `tests/fixtures/media`. Tests cover search, upload failure/retry, image and native gallery controls, save/reload, draft/live isolation, anonymous asset loading, playback, PDF download and mobile/tablet/desktop overflow.

Validation passed: 118 plugin unit/integration tests, all 19 Chrome browser cases, plugin/demo typechecks, type-aware lint, plugin/demo production builds and the workspace build. After the public-runtime fix, the focused plugin/demo checks and all browser cases were rerun. The logged-in Chrome session separately verified library selection, image controls, draft save/reload and publication. Its extension denied local file upload; automated Chrome exercised actual uploads and failure/retry without changing extension permissions.

Preservation compared all original rows against `.artifacts/puck-media-backup`: 188 revisions, 360 plugin-storage records, 83 page records and seven media records match exactly. `/visual/test` retains byte-identical main HTML and SQLite integrity is `ok`. Temporary pages were moved to trash, leaving Test as the only active page. Synthetic uploaded assets remain in Media. The normal demo was restarted with the native acceptance fixture disabled. Evidence is in `.artifacts/puck-media-final1`, `.artifacts/puck-media-verify-final`, `.artifacts/puck-media-browser-final` and `.artifacts/puck-media-preservation-final`.

Scope boundaries: no transcoding, external provider embeds or automatic deletion of unused media. EmDash's configured upload allowlist applies. Cloudflare/D1/R2 deployment acceptance remains separate from the local Node/SQLite verification.

## Native restoration N5 delivery

The comprehensive native acceptance pass is complete. It fixes live locale refresh, protects interactive preview from component-deletion keys, permits native deletion/undo inside the visual-field host dialog, and makes rich-text toolbar commands persist after Save without disturbing native dropdowns. Stored document versions, schemas and URL mapping are unchanged.

Validation: all 109 plugin tests and 18 Chrome browser cases passed, along with workspace/demo production builds, plugin/demo typechecks and type-aware lint. The logged-in Chrome session separately exercised the corrected workflows, mobile preview and Arabic labels, then reopened the original Test editor in the normal demo. The [acceptance ledger](NATIVE-ACCEPTANCE.md) details native shell, dragging, history, rich text, fields, extensions, permissions, parent saves and publication failure/conflict coverage.

All 153 original revisions, 299 plugin-storage records and 71 page rows match the N5 backup exactly. `/visual/test` has byte-identical main HTML, SQLite integrity is `ok`, and Test remains the only active page. Two baseline maintenance-queue jobs for already-trashed test entries were consumed by EmDash cleanup; no original revision was removed. The normal demo is running with the test fixture disabled. Evidence: `.artifacts/puck-n5-final`, `.artifacts/puck-n5-browser`, `.artifacts/puck-n5-proof` and `.artifacts/puck-n5-preservation-final`.

## Native restoration N4 delivery

N4 maps native edit permissions, respects read-only custom fields, completes the installed native dictionary and scopes admin styles. Trusted component registration connects native fields/resolvers/plugins with the same validator and renderer across editor, standalone content APIs, ordinary EmDash content hooks and public output. The default palette is unchanged; a development-only authenticated fixture covers unused native field types.

The [N4 disposition ledger](NATIVE-PUCK-AUDIT.md#n4-disposition-ledger) distinguishes tested mechanisms, explicit compatibility boundaries and N5 acceptance work. Legacy zones are not silently imported. The registry and its host wiring are documented in [EXTENSIONS.md](EXTENSIONS.md).

Validation: workspace and demo production builds, plugin/demo typechecks, type-aware lint, 109 plugin tests and all ten Chrome regressions passed. Logged-in Chrome separately exercised native radio/object/external fields, resolver output, the extension panel, read-only media/layout/theme controls, and RTL editing; the original Test editor and public URL also opened successfully. All 132 pre-existing revisions, 259 plugin-storage records and 62 page rows match the N4 backup exactly. SQLite integrity is `ok`, `/visual/test` returns byte-identical main HTML, and Test remains the only active page. Evidence: `.artifacts/puck-n4-final2`, `.artifacts/puck-n4-browser-final` and `.artifacts/puck-n4-preservation`. The test-only route is disabled again in the normal demo session.

## Native restoration N3 delivery

Native inline rich text, paragraph/heading alignment and inline safe-link controls are enabled. Hero, Heading, Text and Quote text use native plain-text editing. Theme controls live in Puck’s root panel and participate in its history; an adapter preserves the version-2 storage envelope. EmDash metadata and public routes remain unchanged.

Validation: workspace and demo production builds, plugin/demo typechecks, type-aware lint, 103 plugin tests and all nine Chrome regressions passed. Logged-in Chrome separately verified canvas text editing, native alignment, safe links, root theme changes and publication. The original 47 revisions, 78 plugin-storage records and 17 page rows match the backup exactly; `/visual/test` still returns 200 with byte-identical main HTML. Temporary pages were moved to trash, leaving Test as the only active page. Evidence is under `.artifacts/puck-n3-final2`, `.artifacts/puck-n3-browser-final3` and `.artifacts/puck-n3-preservation`.

## Native restoration N1 and N2 delivery

Completed locally on 2026-10-21. The native Puck header, Publish action and interactive preview now use an EmDash publishing adapter. Preview preserves undo/redo. Standalone pages use a managed EmDash collection, draft/live revisions, permissions, publication policies, lifecycle hooks, SEO and cache invalidation. Field dialogs retain parent-owned publication.

The actual SQLite backup was migrated and compared on an isolated copy before local cutover. Original plugin records remain intact; the live main HTML at `/visual/test` is unchanged. The migration preserves distinct drafts and published snapshots and reserves existing URLs. Recovery steps are in the [README](README.md#publishing-and-migration-recovery).

Validation: root and demo builds, core/plugin/demo type checks, type-aware lint, 148 core content tests, 93 plugin tests, and eight Chrome browser regressions passed. The logged-in Chrome session also exercised drag/drop, preview, undo/redo, save, publish and unpublish. Disposable pages were moved to trash; only the original Test page remains active. Evidence is under `.artifacts/puck-native-final`, `.artifacts/puck-native-finish2`, and `.artifacts/puck-native-browser-final`.

See the [N5 acceptance ledger](NATIVE-ACCEPTANCE.md) for the subsequent native checks and remaining deployment/distribution boundaries.

## Batch 1 delivery status

Completed locally on 2026-10-21: Tasks 1 and 2, plus the page-level portion of Task 4. Task 4 uses the existing component configuration; the extensible registry in Task 3 remains outstanding.

- Public URLs appear in the editor and page list, with Copy URL, View published and draft/public status. The demo keeps `/visual/<slug>`.
- Document version 2 adds validated theme values and a migration registry. Version 1 pages and fragments upgrade in memory with legacy appearance; reads do not rewrite SQLite. Unsupported future versions are rejected without changing stored documents.
- Page theme controls provide Original, Light, Dark and Forest presets; custom background/text/Hero/button colors; body/heading font choices; and content width. Draft and published themes remain separate. These controls style the page canvas. Admin chrome, site headers/footers, responsive overrides and block-specific styling remain later work.
- Verification passed: workspace build, plugin typecheck, 33 unit/integration tests, type-aware lint, demo typecheck and production build, and two automated Chrome regressions. Logged-in Chrome also verified Copy URL, legacy rendering, custom draft save/reload, public isolation and publication.
- SQLite backup was taken before changes. After testing, the original `test` row's document and revision matched the backup exactly, `/visual/test` returned 200, integrity check returned `ok`, and temporary test pages were removed.

Local verification artifacts: `.artifacts/puck-batch1-check2` and `.artifacts/puck-batch1-browser2` at the repository root. These establish local Node/SQLite behavior; Cloudflare/D1 deployment acceptance remains outstanding.

The next batch at this checkpoint was Tasks 3, 5 and 6; its delivery is recorded below.

## Batch 2 delivery status

Completed locally on 2026-10-21: Tasks 3, 5 and 6. Section supplies the first layout primitive for Task 7; the rest of that task remains open.

- The server-safe component registry defines property schemas, defaults, editor fields, allowed page/fragment sets and nested slots. The typed renderer map covers each registry entry. This is an internal extension point; a supported external component-pack API remains future work.
- Shared appearance controls cover colors, alignment, padding, space before/after, borders, radius and percentage width on every content block except Spacer. Values can reference page theme colors or use custom hex values. Empty values and Reset block styles restore defaults. Invalid values are rejected before persistence.
- Section groups nested blocks and uses the same depth/count/ID validation and media resolution as existing slots. Existing Columns payloads remain valid.
- Plugin controls and Puck chrome follow EmDash light/dark tokens. Preview colors remain independent. New appearance controls use Kumo and Lingui, with logical spacing and start/end alignment.
- Verification passed: workspace build, plugin typecheck, 54 unit/integration tests, type-aware lint, demo typecheck and production build, and three browser regressions. Browser coverage includes save/reload/reset/publish, draft isolation, light/dark admin modes and Arabic/RTL layout. Logged-in Chrome separately confirmed styled Heading/Section output matches the published page.
- SQLite backup and final comparison confirm the original Test document and revision are unchanged; its public route returns 200 and database integrity is `ok`. Temporary verification pages were removed.

Evidence: `.artifacts/puck-batch2-build2`, `.artifacts/puck-batch2-browser3`; logged-in Chrome screenshots are in `.artifacts/puck-batch2-browser2/output`. Local Node/SQLite only; Cloudflare/D1 acceptance remains outstanding.

The next batch at this checkpoint was the remaining layout primitives and responsive overrides; its delivery is recorded below.

## Batch 3 delivery status

Implemented locally on 2026-10-21: Tasks 7 and 8.

- Container constrains content width. Stack and Row arrange nested blocks with direction, gaps, alignment, distribution and wrapping. Grid contains independently composed Column slots with configurable track counts and spans. Column spans are capped at the parent's current track count.
- Explicit desktop/base, tablet and mobile controls cover layout and shared appearance, including typography and spacing. Empty overrides inherit from the wider breakpoint; Reset this breakpoint removes only that override. The viewport buttons preview width without silently selecting which breakpoint receives edits.
- Editor and public rendering share responsive rules at 600px and 1023px. Layout elements use Puck's inline rendering and drag references so grid spans and flex children match the published structure. Stable iframe and viewport configuration prevents editing from resetting the preview width.
- Existing Columns remains supported with its original representation and mobile behavior. This replaces the proposed automatic Columns conversion: no legacy content is rearranged or rewritten on read. New layouts and responsive overrides are additive version 2 properties, validated on the server; both editor and server must use this plugin build.
- Automated browser coverage includes nested palette drag/drop, save/reload/reset/publish, draft isolation, editor/public geometry, widths 375/600/601/768/900/1023/1280, and Arabic/RTL. Logged-in Chrome separately verified mobile edits, save/reload, publication and desktop output.
- Verification passed: full workspace build, plugin typecheck, 74 unit/integration tests, type-aware lint, demo typecheck and production build, and all five browser tests. The original Test document and storage revision match the pre-change SQLite backup exactly, `/visual/test` returns 200, and database integrity is `ok`. Temporary test pages were removed.

Evidence: `.artifacts/puck-batch3-final-build`, `.artifacts/puck-batch3-browser8` and `.artifacts/puck-batch3-final-data2` at the repository root. The logged-in Chrome mobile screenshot is in the browser run's `output/chrome-mobile.png`.

The next batch at this checkpoint was Task 9 rich text and semantic content; its delivery is recorded below. Local Node/SQLite verification does not establish Cloudflare/D1 deployment acceptance.

## Batch 4 delivery status

Implemented locally on 2026-10-21: Task 9.

- Rich text uses Puck's installed richtext field, with formatting, headings, lists, links, quotes, inline/block code and horizontal rules. Link controls validate destinations, retain the selected range and restore field focus before updating Puck's page data. The toolbar wraps within the properties panel.
- Heading supports H1–H6. List supports bulleted/numbered items, item editing/reordering and a starting number. Quote supports attribution and a source URL. Divider renders a horizontal rule. Code renders escaped literal text with an optional caption and wrapping or horizontal scrolling.
- The server and renderer sanitize rich HTML through an explicit tag/attribute allowlist. Scripts, embeds, event handlers, foreign styling and unsafe links are removed; safe text and formatting remain. Plain Text and existing documents keep their original representation. All new blocks support page/fragment contexts and shared responsive appearance.
- All 88 unit/integration tests and six browser tests pass. Coverage includes sanitization at native save/publish and JSON-field boundaries, semantic rendering, draft isolation, link add/remove, save/reload/publication, 375/768/1280px output, legacy layout regressions and Arabic/RTL. Logged-in Chrome separately exercised palette insertion, bold text, link creation, save/reload, publication and following the link to the existing Test page.
- The full workspace build, plugin and demo typechecks, type-aware lint, formatting and demo production build pass. The original Test page's stored document and revision match the pre-change SQLite backup exactly; database integrity is `ok`, `/visual/test` returns HTTP 200, and temporary verification pages have been removed. The development server is running again.

Evidence: `.artifacts/puck-batch4-final-build`, `.artifacts/puck-batch4-final-data`, `.artifacts/puck-batch4-format` and `.artifacts/puck-batch4-browser6`; the logged-in Chrome screenshot is `output/chrome-rich-text.png` in the browser run. Next: Task 10 expanded image/media controls. Syntax highlighting, arbitrary HTML, media inside Rich text and automatic conversion of existing Text blocks are outside this batch.

## Evidence and assessment boundary

This assessment compares the supplied “EmDash + Puck: Implementation Architecture and Build Plan” attachment with the package source, the open local editor, the demo route and layout, installed Puck 0.23.0 declarations, and current Puck documentation. The attachment ends at the introduction to its detailed build-plan section; it does not contain the promised milestone list.

Earlier local verification receipts cover 17 plugin tests, a browser regression for metadata validation and Save/Publish, package typechecking/lint, and demo builds. Those receipts were reviewed, not rerun for this planning task. They do not establish accessibility, comprehensive responsive behavior, or Cloudflare readiness.

Primary code references:

- [Component configuration](src/components/config.tsx): all seven draggable components and their editable properties.
- [Document validation](src/core/document.ts): allowed types/properties, fragment restrictions and document limits.
- [Content styles](src/components/content.css) and [admin styles](src/admin/admin.css): fixed colors and dimensions.
- [Editor](src/admin/Editor.tsx), [page manager](src/admin/VisualPages.tsx), [field widget](src/admin/VisualField.tsx), and [media picker](src/admin/MediaPicker.tsx): authoring behavior.
- [Page service](src/core/pages.ts) and [native routes/hooks](src/index.ts): persistence, permissions and publication.
- [Demo public route](../../../demos/simple/src/pages/visual/[slug].astro) and [host layout](../../../demos/simple/src/layouts/Base.astro): public rendering and inherited site chrome.

Puck uses application-defined React components for the palette. Installing Puck does not register every HTML element as a draggable block. Its [component configuration](https://puckeditor.com/docs/integrating-puck/component-configuration), [nested slots](https://puckeditor.com/docs/integrating-puck/multi-column-layouts), and [rich-text field](https://puckeditor.com/docs/api-reference/fields/richtext) provide tools for building that library. The plugin must provide the actual components, property controls, defaults, persistence validation and public rendering.

## Starting inventory (before Batch 1)

“Partial” means a usable subset exists, with the limitations listed here.

| Area                       | State               | What exists and what is missing                                                                                                                                                                                                                          |
| -------------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Native EmDash integration  | Implemented         | Native admin page, JSON field widget, plugin routes/storage and server permissions; no sandbox runner.                                                                                                                                                   |
| Standalone pages           | Implemented, basic  | Create, list, load, save, publish, unpublish and permanent delete. No page-list search, filters, duplication, trash or restore.                                                                                                                          |
| Published URLs             | Partial             | Demo route is `/visual/<slug>`. No visible public URL, View published button, configurable routing contract, homepage or nested paths. Slug is also the storage key and locks after first save.                                                          |
| Draft/public separation    | Implemented         | Separate draft and published payloads with optimistic concurrency. This is one saved snapshot, not browseable revision history. Media URLs still resolve from current media records.                                                                     |
| Preview                    | Partial             | In-editor preview and viewport widths. No authenticated full-page preview using the actual host layout, or expiring share-preview links.                                                                                                                 |
| Saving/recovery            | Partial             | Explicit save, unsaved-change warning, conflict detection and preservation of edits during slow saves. No standalone autosave, crash recovery, revision restore or conflict comparison.                                                                  |
| Theme colors               | Missing             | Body text, Hero background, buttons and admin surfaces use fixed CSS colors. No palette, color picker, semantic color tokens or saved theme presets.                                                                                                     |
| Typography and appearance  | Missing controls    | Fixed font family, heading sizes, spacing, radii and widths. No editor controls for fonts, weight, alignment, borders, shadows, backgrounds or content width.                                                                                            |
| Editor light/dark mode     | Missing integration | Plugin admin container explicitly uses a white background and dark text; it does not follow the surrounding EmDash theme.                                                                                                                                |
| Layout composition         | Partial             | Columns supplies one nested slot, two/three equal tracks and one fixed mobile collapse rule. No independently composed column containers, width ratios, generic sections, stacks, flex rows or layout presets.                                           |
| Responsive editing         | Partial             | Preview widths are 375/768/1280. They do not store independent device-specific typography, spacing, columns, order or visibility.                                                                                                                        |
| Text                       | Partial             | Plain textarea text; Heading supports H2/H3; Hero supplies H1. No rich-text toolbar, inline links, lists, quotations or table editing.                                                                                                                   |
| Media                      | Partial             | Select existing images, paginate, remove and edit alt text. No inline upload, search, crop/focal point, caption, gallery, video, audio or download block.                                                                                                |
| Links/buttons              | Partial             | Label plus URL. No page/media link picker, variants, sizes, alignment, icon or target options.                                                                                                                                                           |
| Reusable content           | Missing             | No saved sections, page templates, linked global sections, template thumbnails or import/export. Puck already supplies component duplicate and session undo/redo.                                                                                        |
| Whole-site editing         | Missing             | Public pages inherit the demo's Base layout. Header, footer, site navigation and global theme are not editable through this plugin.                                                                                                                      |
| Collection-field editor    | Partial             | Expandable JSON editor, fragment validation and entry-owned save/publication. Templates must explicitly render the field. No per-field block profiles, explicit Apply/Cancel buffer or contextual host preview. Closing currently retains emitted edits. |
| CMS-powered blocks         | Missing             | No post/query list, related content, menu, form or existing-widget adapters. EmDash sidebar features do not automatically become Puck components.                                                                                                        |
| SEO/discovery              | Partial             | Title and description reach the host layout. No plugin-specific social image, canonical/robots controls, sitemap contributions or search index integration. Core search/sitemaps operate on CMS collections; these pages live in plugin storage.         |
| Schema evolution           | Partial             | Version 1 is checked, but no migration registry exists. Unknown root properties and unknown component props are rejected. Adding theme controls only in the UI would therefore break saving.                                                             |
| Component extension API    | Missing             | The registry and validator are hard-coded; no supported way for a site to register a trusted component pack in both browser and server builds.                                                                                                           |
| Access and validation      | Implemented, basic  | Server permissions, CSRF boundary, optimistic writes, safe URLs, media IDs and size/depth limits. No ownership/review workflow for standalone pages or role-aware action visibility.                                                                     |
| Accessibility/localization | Partial             | Semantic basic markup, labels, alt input, dialog and localized plugin labels. No systematic contrast, keyboard, heading-outline, full Puck dictionary or RTL acceptance suite.                                                                           |
| Deployment/performance     | Partial             | Server-rendered public content; editor code is not intentionally hydrated on public pages. Current route uses `no-store`; no cache invalidation strategy, media-query deduplication or Cloudflare/D1 acceptance run.                                     |

### Exact block palette

These are the complete current component types, not merely the visible subset of a larger hidden library.

| Component | Editable now                      | Main additions needed                                                        |
| --------- | --------------------------------- | ---------------------------------------------------------------------------- |
| Hero      | Title, text                       | Layout variants, media/background, CTA slots, alignment and theme controls.  |
| Heading   | Text, H2/H3                       | H1–H6 with outline guidance, size, weight, alignment and color.              |
| Text      | Plain text                        | Rich text, inline links and typographic controls.                            |
| Image     | Existing media selection, alt     | Caption, aspect ratio, fit, focal point, size and link.                      |
| Button    | Label, URL                        | Variants, size, colors, alignment and internal link picker.                  |
| Columns   | Two/three columns, nested content | Independent Column/Container children, ratios, gaps and responsive settings. |
| Spacer    | Height 0–240                      | Responsive spacing; use section/stack gaps for ordinary layout.              |

The fragment palette excludes Hero. The current implementation has no separate Section, Container, Row, Card, List, Quote, Divider, Table, Gallery, Video, Audio, Accordion, Tabs, Form or Navigation component.

## Design decisions for implementation

1. **Keep one native package initially.** Retain separate runtime, editor and renderer entrypoints. Split the large configuration/validator into component modules as features arrive; four published packages would add release work without improving the editor.
2. **Build a defined block library.** Supply layout primitives, semantic content elements and useful composed sections. Do not equate completeness with making `html`, `head`, `script`, or every DOM tag draggable. Trusted developers can add code components through a registration contract; author-supplied executable code remains outside the proposed scope.
3. **Version before expanding the schema.** Introduce explicit document migrations and schema-backed component definitions. Migrate the existing `test` page and fragment fixtures in memory without altering their appearance; retain original stored documents until an explicit save. Back up data before any persisted upgrade. Future/unknown versions must produce recoverable diagnostics.
4. **Separate three theme scopes.** Editor chrome follows EmDash light/dark settings. Page design uses plugin theme tokens. Embedded fragments inherit their host context unless explicitly overridden. Puck's own [theming API](https://puckeditor.com/docs/extending-puck/theming) styles its editor interface, not our public Hero/Button components.
5. **Use one styling model.** Store semantic tokens for background, surface, text, muted text, accent and on-accent; typography, spacing, widths, borders and radii use validated values. Resolve theme defaults, page overrides and block overrides in that order. Serialize responsive overrides explicitly; the preview width never changes the saved breakpoint implicitly.
6. **Preserve publication semantics for styling.** Draft color changes must not restyle published pages. Publish the resolved plugin theme values with a page snapshot. Whole-site theme publication is a separate explicit operation. Host-shell changes remain host-owned until the whole-site stage. Preserve legacy styling as a migration preset.
7. **Offer three rendering contexts.** Site page with shared header/footer, full-width landing-page canvas, and content fragment. Remove fixed outer padding/width from fragments. Load the same token definitions, fonts and content CSS in the editor iframe and public renderer; avoid depending on all admin CSS being copied into the iframe.
8. **Keep public rendering mostly static.** Prefer semantic HTML such as `details/summary` for simple accordions. Give components that truly need JavaScript an explicit small hydration adapter; do not hydrate the whole Puck editor or all page content to add a single interactive block.
9. **Preserve existing addresses.** Initially show the actual `/visual/<slug>` URL. Introduce stable page IDs and a route resolver before enabling editable/nested paths or root routes. Reserve CMS/API/assets paths, honor explicit Astro routes, and provide collision checks and redirects when addresses change.
10. **Reuse EmDash services.** Media upload, menus, forms, search, permissions and entry lifecycle should integrate with their existing APIs where supported. Plugin storage does not automatically inherit collection workflows. Discover the required extension points before promising automatic integration.

## Delivery plan

Each numbered task is a feature slice with a verification boundary. Sizes are relative: S is a small focused change; M is a feature affecting a few modules. Repeated component work is deliberately split into batches. File lists identify likely owners, not permission to refactor unrelated areas. All paths below are relative to this package unless noted.

### Stage 1: Complete page builder

The release goal is to build and publish a branded, responsive landing page without editing source code.

| Task                                  | Scope/dependencies | Acceptance criteria and verification                                                                                                                                                                                                                                                  | Likely files                                                           |
| ------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| 1. Make publication discoverable      | S; none            | Show destination URL before publish and View published/Copy URL afterward. Distinguish current draft from published state. Browser test covers draft 404 and published navigation.                                                                                                    | `VisualPages.tsx`, route/config helper, `admin.spec.ts`                |
| 2. Establish document upgrades        | M; none            | Versioned migrations preserve existing page/fragment rendering and reject unsupported future versions without destroying data. Fixture round-trip and SSR equivalence tests pass.                                                                                                     | `core/document.ts`, new migrations module, document tests              |
| 3. Establish component definitions    | M; 2               | Each component has a server schema, defaults and renderer; browser fields use the same property contract. Page/fragment allowlists are enforced on the server. Test one added component through save and render.                                                                      | component registry/schema modules, `config.tsx`, `document.ts`         |
| 4. Add page theme controls            | M; 2–3             | Page settings expose palette, body/heading font preset and content width. Publish preserves theme snapshot; draft changes remain private. Compare editor and public styles at matching widths.                                                                                        | theme schema/resolver, root config, content CSS, theme tests           |
| 5. Match the admin theme              | S; none            | Plugin controls and Puck chrome follow EmDash light/dark mode without changing the selected page theme. Inspect both modes, focus states and contrast.                                                                                                                                | `admin.css`, `Editor.tsx`, browser theme test                          |
| 6. Add reusable appearance fields     | M; 3–4             | Heading/Button/Section share color, alignment, spacing, border/radius and width fields, with reset-to-inherited behavior. Invalid values fail server validation. Verify persisted output in preview and SSR.                                                                          | appearance schema, custom field controls, style resolver, tests        |
| 7. Add layout primitives              | M per batch; 3, 6  | Batch A: Section and Container. Batch B: Stack/Row and Grid/Column. Compose nested content independently and preserve it through reorder/save/reload. Migrate old Columns without dropping children.                                                                                  | separate layout modules, config categories, migration and layout tests |
| 8. Add responsive overrides           | M; 6–7             | Explicit base/tablet/mobile controls for layout, typography and spacing; inherited values are visible and resettable. Verify 375/768/1280 plus an intermediate width; no unintended horizontal overflow.                                                                              | responsive schema/styles, field controls, browser layout tests         |
| 9. Add rich text and semantic text    | M per batch; 3, 6  | Batch A: rich text using the installed Puck field API with validated/sanitized storage. Batch B: headings, lists, quotation, divider and code block. Links/marks persist; invalid markup is rejected or sanitized; rendering escapes code text.                                       | text component modules, rich-text validation, config, tests            |
| 10. Expand image/media workflow       | M per batch; 3, 6  | Batch A: image caption/fit/ratio/focal point and media search/upload. Batch B: gallery and native video/audio/download. Use asset IDs, enforce suitable MIME types and handle missing media deliberately. Test through real media APIs.                                               | media components, `MediaPicker.tsx`, route/media resolver, tests       |
| 11. Add composed content blocks       | M per batch; 7–10  | Batch A: enhanced Hero, Card and CTA. Batch B: feature list, testimonial and logo grid. All reuse common theme/style controls and compose correctly on mobile. Save/reload and visual tests cover each batch.                                                                         | section component modules, categories, fixtures/tests                  |
| 12. Add structured/interactive blocks | M per block; 7–9   | Table has headers/caption; Accordion supports keyboard access; Tabs use a proven hydration boundary. Embed supports named providers with validated URLs. Prototype an EmDash form adapter and state unavailable integrations clearly. Each block gets its own semantic/behavior test. | table/accordion/tabs/embed/form adapters, SSR/hydration tests          |
| 13. Add reusable templates            | M per slice; 3, 11 | First ship curated page templates and saved-section copies. Then add user template storage. Inserted copies get fresh component IDs and do not silently modify other pages. Verify collisions and page/fragment compatibility.                                                        | template storage/routes, template picker, ID remapping, tests          |
| 14. Add draft recovery                | M per slice; 2     | First add local recovery/export and useful conflict feedback. Then add debounced server autosave with serialized revision updates and explicit publish ordering. Simulate offline, stale revision and slow-response edits.                                                            | recovery hook, `VisualPages.tsx`, API client, browser tests            |
| 15. Add revision restore              | M per slice; 14    | Persist a bounded history with actor/time, then add history UI and restore-to-draft. Restoration never publishes automatically. Verify concurrent save/restore and retention without deleting the current or published revision.                                                      | page/history service, history routes/UI, SQLite tests                  |

Checkpoint after Tasks 1–6: the existing `test` page still renders; a page with different draft/published colors is correct in both the editor and public route; light/dark admin mode works. Run focused tests and typechecks, then the workspace build before handoff.

Stage 1 acceptance: construct a landing page with a branded Hero/CTA, independently composed columns, rich text, cards, gallery, responsive styling and a reusable section. Publish it, follow the visible URL, change its draft, recover an interrupted edit and restore a revision. Repeat the flow with keyboard navigation and verify no editor bundle is loaded publicly. Forms and richer interactive components are separate slices so they cannot conceal incomplete submission or hydration behavior.

### Stage 2: Whole-site builder

Start this stage after the page-builder acceptance flow passes. The goal is to manage the site's shared layout and page addresses through EmDash.

| Task                                      | Scope/dependencies     | Acceptance criteria and verification                                                                                                                                                                                                                                                               | Likely files                                                          |
| ----------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| 16. Separate identity from address        | M per slice; 2, 15     | Introduce stable IDs while preserving existing lookup compatibility, then add path editing and redirects. Existing `/visual/test` keeps working; reserved paths and duplicate paths are rejected. Test collisions and draft/published path changes.                                                | page service/migrations, routing module, native routes, routing tests |
| 17. Integrate host routing                | M; 16                  | Configurable base path, root/homepage and nested paths use one resolver shared by UI and Astro. Existing explicit site routes win. Preserve old links with defined redirects; no accidental takeover of `/`, CMS, API or assets.                                                                   | Astro integration, route helper, demo route/config, E2E tests         |
| 18. Add shared site sections              | M per slice; 7, 13, 15 | Header/footer editors use versioned shared documents with slot restrictions. Pages choose site shell or blank canvas. Publishing shared changes shows affected pages and applies only after explicit publish.                                                                                      | site-section service/routes, shell editor, Astro shell adapter, tests |
| 19. Integrate navigation and global theme | M per slice; 4, 18     | Menu blocks reference EmDash menus; responsive navigation is keyboard accessible. Theme presets/global theme publishing include affected-page preview and rollback. No duplicate menu database.                                                                                                    | menu adapter, site theme service/editor, shell CSS, tests             |
| 20. Add full-page preview                 | M per slice; 17–19     | Authenticated preview renders draft content with the selected real shell and theme. Optional share tokens expire/revoke and cannot expose another draft. Verify authorization and no-store/noindex behavior.                                                                                       | preview route/service, preview UI, integration tests                  |
| 21. Add SEO and discovery                 | M per slice; 17        | First add social image/canonical/robots controls. Then sitemap and public-search adapters, including text extraction and canonical links. Only published/indexable pages appear; unpublish/path changes remove or update entries. Confirm supported EmDash extension points before implementation. | metadata schema/UI, Astro adapter, search/sitemap adapters, tests     |
| 22. Add site administration               | M per slice; 15–19     | Page search/filter/duplicate, then trash/restore and clear permanent deletion. Shared-section dependencies are visible. Define revisions and deletion retention; verify access and reference handling.                                                                                             | page list/service, admin routes, permissions/retention tests          |

Stage 2 acceptance (completed locally; see the [acceptance record](STAGE-2-ACCEPTANCE.md)): create a homepage and nested pages with a shared header/footer and EmDash menu, change a URL with a working redirect, publish a global theme, and restore the prior site configuration. Confirm preview privacy, sitemap/search results, mobile navigation and existing route behavior.

### Stage 3: Content-field integration

The existing JSON widget remains supported during Stages 1–2. This stage adds workflow controls for editors using it inside articles, products and other collections.

| Task                                                         | Scope/dependencies  | Acceptance criteria and verification                                                                                                                                                                                                                                                                                             | Likely files                                                        |
| ------------------------------------------------------------ | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| 23. Add per-field editing profiles (complete locally)        | M per slice; 3, 11  | Content-type settings choose allowed blocks, style constraints and default theme inheritance. Server validation enforces each profile. Required/read-only state uses the installed native field contract; host save errors stay with the entry. See [acceptance](FIELD-PROFILES-ACCEPTANCE.md).                                  | field/profile schema, widget, content-save hook, tests              |
| 24. Add explicit dialog workflow (complete locally)          | M; 23               | Use a local working copy with Apply/Cancel. Apply emits to the owning EmDash entry; Cancel/Escape leaves the entry unchanged. Host save failures remain visible. Test autosave interaction, reopen and concurrent entry changes.                                                                                                 | `VisualField.tsx`, dialog state, entry integration tests            |
| 25. Add contextual rendering and CMS data (complete locally) | M per slice; 17, 23 | 25A previews saved fragments in the host-selected entry template. 25B binds supported properties to host-exposed fields. 25C adds bounded published-content lists with explicit public sources and cache protection. Publication and permissions remain owned by EmDash. See [Stage 3 acceptance](FIELD-ADOPTION-ACCEPTANCE.md). | Astro fragment adapter, context resolver, data-block modules, tests |
| 26. Add field adoption tools (complete locally)              | M per slice; 23–25  | Supported render examples, Article/Marketing starter profiles and validated previewable JSON import/export. Existing body fields remain intact. Portable Text conversion is not included. See [field adoption](FIELD-ADOPTION.md).                                                                                               | field setup/docs, import/export helpers, fixture tests              |

Stage 3 acceptance is complete locally: added a Puck field to an existing content type, restricted its palette, applied/cancelled edits, saved/published through EmDash and rendered it in the real entry template. Verified draft isolation, localization, read-only behavior, theme inheritance, bindings and published-content queries. See [the acceptance record](FIELD-ADOPTION-ACCEPTANCE.md).

## Release checks and remaining engineering work

Apply these checks to each stage, with deeper coverage before a supported release:

- Maintain the existing SQLite concurrency, permissions and publication tests. Add a round-trip fixture for every component and every stored document version; include nested slots and invalid style/rich-text inputs.
- Replace the browser test's dependency on the developer's running demo with an isolated fixture. Run a focused browser matrix for creation, drag/drop, keyboard operations, nested layout, save/publish/reload, viewport overrides, errors and recovery.
- Run semantic/accessibility checks for heading order, contrast, alt text, focus/dialog behavior and interactive controls; run RTL and localized-label checks. These are acceptance work, not implied guarantees from using Puck.
- Verify editor/public style parity with matching fonts and widths. Test full-page, blank canvas and fragment contexts separately. Verify media deletion and plugin disablement have intentional public fallbacks and actionable admin errors.
- Measure bundle output and public query counts before adding data-heavy blocks. Deduplicate repeated media lookups. Retain `no-store` until cache tags/invalidation correctly handle publish, unpublish, asset changes and shared themes.
- Verify Node/SQLite first, then an explicit Cloudflare/D1 build and runtime pass if that deployment is required. No production deployment is part of this assessment.
- Document trusted component-pack registration, installation in a second host, update/migration behavior and the actual route contract. Perform a package install smoke test outside the monorepo before claiming portable distribution.
- Use the repository's formatting, lint, tests, typecheck and root-build gates before commits/releases, with verification output handled through the required retention launcher.

## Boundaries and decisions to revisit

The [host compatibility audit](HOST-COMPATIBILITY.md) separates plugin-owned features from required EmDash capabilities. The adapter refactor removes additional route-error and revision-encoder exports; publication SEO, revision-checked deletion, discovery and generic admin field integration remain host requirements. The release path is to review and release those capabilities, then require and test the matching versions. Stock 1.3.1 is not the full-feature release target.

Tasks 1–26 and native restoration N1–N5 are implemented locally. The [Stage 3 acceptance record](FIELD-ADOPTION-ACCEPTANCE.md) closes the content-field workflow. No numbered feature batches remain for the stated local MVP. [Independent candidate installation](SECOND-HOST-ACCEPTANCE.md) is verified; coordinated package publication and deployment acceptance remain release work. The [native restoration sequence](NATIVE-PUCK-AUDIT.md#restoration-sequence) remains the record of that earlier work.

The plan includes all three requested scopes in order. It assumes a curated component library plus a developer extension API. Arbitrary author-supplied JavaScript/React, unrestricted HTML/CSS, e-commerce, real-time collaborative editing and AI generation are separate product decisions. They are not required to make the page/site/field builder complete for the stated use cases.

Resolve these details during their feature slices rather than blocking initial work: preferred theme/font presets, whether the site should eventually adopt root paths, which form and embed integrations are needed, and whether reusable sections should be copied or linked. The defaults are legacy-compatible styling, preserved existing routes, native media/approved embeds, and copied templates before linked global sections.
