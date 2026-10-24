# Puck visual editor for EmDash

Build standalone visual pages and edit visual fragments inside existing content types. This is a **native plugin**: React runs in the EmDash admin, and trusted server code uses EmDash's database, permissions and media APIs. It does not use a sandbox runner.

For a separate app, follow the [installation guide](INSTALLATION.md) and [second-host acceptance record](SECOND-HOST-ACCEPTANCE.md). This candidate requires the matching EmDash core and admin packages; stock npm EmDash 1.3.1 does not include all required host integration.

See [host architecture and compatibility](HOST-COMPATIBILITY.md) for the plugin/host boundary, the retained host capabilities and the release path.

## Run the local demo

The workspace package is already enabled in `demos/simple/astro.config.mjs`. From the repository root, run:

```sh

pnpm install

pnpm build

pnpm --dir demos/simple dev

```

Sign in at `http://localhost:4321/_emdash/admin`, then select **Visual Pages** in the Plugins sidebar group. For an existing installation, back up the database, then select **Set up EmDash publishing** once as an administrator. This provisions the managed collection and imports existing live and draft snapshots. Create a page, enter a title and slug, and drag blocks onto the canvas. **Expand editor** gives the canvas more room. Mobile, tablet and desktop controls change the preview width.

Select **Save draft** to keep a private draft, **Preview draft** in the native Puck header to use interactive preview without losing undo history, and **Publish** to make that version public. New pages created in the simple demo's editor use root URLs, such as `/about-us`. Existing pages keep their saved addresses, including `/visual/test`.

The editor shows the **Public URL** and a **Copy URL** action. After publication, **View published page (new tab)** opens the published version. The status text indicates whether the draft differs from that version. The page list also links to published pages. After saving a page, edit **Draft URL path** to change its address. Save keeps the change private; Publish moves the page and redirects its previous published addresses. See [Page identity and host routing](ROUTING.md) for host configuration and reserved paths.

## Share a header and footer

Open **Site sections** to compose a shared header or footer. Save a private draft, then select **Publish** to review the affected pages before confirming publication. Section history supports restoring a saved revision to a new draft.

On a saved Visual Page, choose **Page layout**: current host layout, shared header and footer, or blank canvas. Save and publish the page to apply that choice. Existing pages keep their host layout and URL. See [Shared headers and footers](SITE-SECTIONS.md) for publishing, revision restore, host integration and compatibility.

## Recover an interrupted draft

Standalone Visual Pages keep a browser recovery copy as edits are made, including unfinished pages without a title or URL. After reopening the editor, **Recoverable drafts** lists available copies for the signed-in account. Each editing session has a separate copy, so two tabs do not replace each other's recovery data.

Select **Restore draft** to load a copy for review. Autosave stays paused until **Save draft** succeeds. **Export draft** downloads the local metadata and document as JSON, including edits that have not reached the server. Export is a backup for inspection; importing JSON is not part of this interface. **Discard recovery copy** removes only that browser copy.

Autosave pauses after a network, session, validation or revision error. Edits remain in the editor and, when browser storage is available, in its recovery copy. Reconnect or sign in again as needed, then use **Save draft** to retry. If browser storage is full or unavailable, the editor shows a warning; export before leaving. Recovery copies are local to the browser profile and origin, are not encrypted, and can disappear when browser data is cleared. They are not server revision history.

When another writer has changed a page, saving and publishing stop. Use **Export draft** and **Export latest saved draft** to compare the versions. **Reload saved page** discards the current local edits after confirmation. **Use my draft on latest revision** explicitly keeps the local edits against the latest server revision; review them, then save. A further concurrent change is checked again by the server. Missing or trashed pages must be resolved separately; recovery does not silently recreate them.

**Publish** waits for a pending autosave and then publishes the draft captured when Publish was selected, using the acknowledged revision. If the pending save fails, publication is cancelled. Edits made during a slow request remain in the editor and are saved afterward as a private draft. Publication always requires a separate Publish action. Visual-field dialogs continue to use their parent EmDash content form's save flow.

## Restore a saved revision

Open a standalone Visual Page and select **Revision history**. Save any pending edits first, or wait for autosave to finish. The history lists saved snapshots newest first, with their author and time, and marks the current draft and published revision. **Older revisions** loads another page of history.

Select a revision to inspect its title, SEO description and saved document, or choose **Export revision** to download a JSON copy. Choose **Restore to draft**, then **Confirm restore**. The plugin validates the historical document and its media, and saves a new EmDash draft attributed to you. Review the result in Puck before selecting **Publish**. Restoring keeps the page ID, original slug, public URL and published snapshot unchanged. It stages the historical address alongside the historical content; review both before publishing. The previous saved draft remains in retained history, so you can restore it again.

If another editor saves while history is open, restoration is rejected. Close history, reload the saved page, and review the latest changes before trying again. A failed request leaves the editor open for retry; an uncertain response may require reloading to see whether the restore reached the server.

History uses EmDash's existing revision storage and retention: the latest 50 snapshots plus any older current draft or published revision. Pruning runs after saves and can be delayed; this feature does not bulk-prune existing pages. Unsupported historical documents or unavailable media must be resolved before restoration. Visual fragments use their parent EmDash entry's revision workflow.

## Style a visual page

In Puck’s right panel, select **Page** in the breadcrumb if a block is selected, then open **Page theme** to select Original (legacy), Light, Dark or Forest. Adjust the page background, text color, Hero background, button colors, body/heading font and content width. Color controls accept six-digit hex values. Font presets use fonts available on the visitor's device; **Inherit site font** retains the host's font rules. **Transparent page background** lets the host background show through.

The theme applies to the page canvas in both the editor and the public renderer. The site's header/footer and EmDash's admin interface keep their own styles. These controls set page-wide defaults. Select a block to override its appearance at desktop, tablet or mobile widths. The editor controls follow EmDash light/dark mode, independently of the page theme.

Theme edits participate in Puck’s undo/redo history and are available in both standalone pages and visual-field dialogs. Save standalone theme changes with **Save draft**. The published version retains its existing theme until you select **Publish**. Selecting **Original (legacy)** restores the initial canvas styling.

Standalone pages autosave private drafts after 2.5 seconds without edits, once a title and valid slug are present. **Save draft** also saves immediately. A draft edit preserves the last published content, title and description. **Unpublish** removes the public version while keeping the draft. The original slug becomes an immutable compatibility key after the first save, including autosave. Saved-page operations use the EmDash ID; the editable address belongs to the revision. Opening a page alone does not save it.

Editors can manage drafts and publication. Administrators can move visual pages to EmDash trash. The URL mapping is retained; a trashed page is never served from old plugin storage. The server enforces these permissions for every request.

Native editor behavior and the local verification matrix are documented in [Native Puck acceptance](NATIVE-ACCEPTANCE.md).

## Compose Hero, Card and call-to-action blocks

Drag **Hero**, **Card** or **Call to action** onto the canvas. Select the block to choose its **Composition** and **Heading level**. Edit titles and descriptions inline or in the field panel. All three blocks use the shared **Appearance** controls and page theme.

- **Hero** supports stacked text/image, split text/image and background-image compositions. Add optional eyebrow text, select an EmDash image and drag Button blocks into **Action buttons**. Split layouts stack on narrow screens. Background images are decorative, with horizontal/vertical focal-point controls and a theme-colored overlay; use a foreground image when its alternative text conveys essential information.

- **Card** supports stacked or split compositions, an optional image with caption, fit, aspect ratio and focal point, a nested content slot and an action-button slot. Add Cards inside Grid → Column or another layout to create a card group.

- **Call to action** arranges text and buttons beside each other or stacked. Its inline composition stacks on narrow screens.

Action slots accept the existing **Button** block, so links and button appearance use the same controls and validation as other buttons. Card content uses native nested slots, including Puck's selection, drag, duplicate and undo controls. Card and Call to action are also available in fragments; Hero remains page-only.

Existing Heroes retain their original markup, styling and saved property shape when the new fields are absent. Their **Composition** starts at **Original (legacy)**. Choose another composition to opt in; returning to Original keeps the enhanced settings stored but hides their output. New Heroes start with a split composition. Draft saves do not change the live page until Publish. This batch does not change document versions or page URLs.

## Native permissions and extensions

The editor maps EmDash capabilities to save, publish and editing controls. Custom fields honor native read-only state. All 72 dictionary keys in the installed Puck version use Lingui, with English fallback where the host has no translation.

For trusted component schemas, shared renderers, native Puck plugins and resolver integration, see [Register trusted Puck extensions](EXTENSIONS.md). Optional extension fixtures do not add blocks to the default palette. Legacy DropZone import remains a separate, explicit operation; existing slot documents and URLs are preserved.

## Style a block

Select a block in the canvas. The **Appearance** fields control text/background/border colors, alignment, padding, space before/after, border width, corner radius, percentage width, font size and line height. Theme color choices follow the current page theme; **Custom color** accepts a six-digit hex value. Start/end alignment follows the page direction. Button and Image alignment positions them within their container; other blocks align their contents.

Leave numeric fields empty or select **Inherited** to use the block default. **Reset block styles** clears all appearance overrides on the selected block. Save and publish these changes through the page's normal actions. Spacer retains its height control.

Use **Section** to group blocks in a nested slot and style their containing section.

## Compose a responsive layout

Drag a layout block onto the canvas, then drag content into its nested slot. Select the block in the outline or canvas breadcrumb to edit its layout.

| Block | Controls and behavior |

| --------- | --------------------------------------------------------------------------------------------------------------------- |

| Container | Centers its children within a maximum width; shrinks to fit its parent. |

| Stack | Arranges children vertically with gap, direction, alignment, distribution and wrapping controls. |

| Row | Starts horizontally with wrapping enabled; offers the same controls as Stack. |

| Grid | Defines 1–12 equal tracks, gap and item alignment. Add Column blocks inside it. |

| Column | Holds its own content, with gap and track span controls. The span is capped at the parent Grid's current track count. |

For a two-column page, add Container → Grid, set **Grid columns** to 2, and drag two Column blocks into the Grid. Add a Heading and Text inside each Column. Each Column keeps its own children when reordered. Existing **Columns** blocks retain their original two/three-column behavior and their single nested slot; they are not converted automatically.

Use **Layout breakpoint** or **Appearance breakpoint** to choose which settings to edit. The selectors are independent of each other and of the preview buttons.

- **Desktop / base** supplies values at every width.

- **Tablet** overrides base at widths up to 1023px.

- **Mobile** overrides tablet at widths up to 600px.

For the two-column Grid, choose the mobile layout breakpoint and set **Grid columns** to 1. To stack a Row's buttons on phones, choose its mobile layout breakpoint and set **Direction** to Vertical. Use the mobile appearance breakpoint to reduce a heading's font size or a section's padding.

Empty fields inherit the next wider breakpoint; placeholders show inherited numeric values. **Reset this breakpoint** removes that panel's tablet or mobile overrides. **Reset all layout settings** clears all layout breakpoints; **Reset block styles** clears all appearance breakpoints. A value of 0 explicitly removes spacing. Preview at 375, 768 and 1280px, then save or publish normally. Responsive styling uses the same CSS in the editor iframe and the public page.

## Write rich text and semantic content

Add **Rich text**, then click its text to edit directly on the canvas or use the properties panel. Both editors update the same content. Select text and use the toolbar for headings, bold, italic, underline, strikethrough, inline code, lists, quotes, code blocks and horizontal rules. Select **Add or edit link**, enter a destination, then **Apply link**. Place the cursor inside an existing link to update it or select **Remove link**. Links support HTTP(S), mailto, local paths and anchors. Both the inline and properties menus include paragraph alignment: Left, Center, Right and Justify. Alignment applies to the selected paragraphs or headings and is retained on save and publication.

Save the draft, reload it to check your changes, and publish when ready. The previous published text remains public until publication. Rich text stores sanitized HTML, including allowlisted text alignment on paragraphs and headings: scripts, embeds, event handlers, arbitrary styles and unsafe link destinations are removed. Pasted formatting is limited to the supported toolbar features. Use the separate Image block for media and the shared Appearance controls for responsive styling.

The semantic blocks provide focused controls:

| Block | Controls and output |

| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |

| Heading | H1–H6. Choose the level for the document hierarchy; use Appearance to adjust size. |

| List | Bulleted or numbered items, a starting number, and item add/reorder/delete controls. Items contain plain text. Rich text supports formatted and nested lists. |

| Quote | Quotation text, optional attribution and source URL; renders a blockquote with a linked attribution when both are supplied. |

| Divider | A semantic horizontal rule with shared appearance and responsive spacing controls. |

| Code | Literal code text, optional caption, and scrolling or wrapping for long lines. Code is escaped and displayed without execution or syntax highlighting. |

Hero titles/descriptions, Heading text, Text and Quote text support native plain-text inline editing as well as their properties fields. Existing **Text** blocks remain plain text and retain their content and styling. They are not automatically converted to Rich text. The new blocks work in both standalone pages and JSON fragments.

## Add media

Select an Image, Gallery, Video, Audio or Download block and choose **Choose from media library**. Search by filename, select an existing asset, or use **Upload media**. Results are filtered to the field's media type. Uploads use EmDash's existing permissions, storage and file validation. A failed upload keeps your previous selection.

Uploading creates a library asset immediately. **Save draft** keeps its selection on the page; **Publish** updates the public page. Removing a selection does not delete the library asset. Captions and image display settings belong to this block, so editing them does not alter another page using the same asset.

| Block | Controls |

| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |

| Image | Alternative text, caption, cover/contain fit, aspect ratio and horizontal/vertical focal point percentages. Focal point is most useful with cover cropping. |

| Gallery | Up to 50 images with native Puck add, duplicate, reorder and delete controls. Each item has image controls. Choose 2–4 desktop columns and a gap; the gallery uses two columns on tablets and one on phones. |

| Video | Uploaded video, optional poster image, caption, loop and mute. Uses browser playback controls without autoplay. |

| Audio | Uploaded audio, caption and loop, with browser playback controls. |

| Download | Library file and link label. Available uploads follow EmDash's configured file allowlist; PDF is supported by default. |

Video and audio playback depend on browser codec support. This batch does not add transcoding or external video-provider embeds. With cross-origin storage, download behavior also depends on the storage host's response headers. Existing Image blocks retain their original appearance until optional display controls are changed.

## Add features, testimonials and logos

Drag **Feature list**, **Testimonial** or **Logo grid** from the block drawer onto a page or into a fragment. Select the block to edit its fields and shared **Appearance** controls.

| Block | Controls and output |

| --- | --- |

| Feature list | Up to 50 features, each with a title, description and optional title link. Choose the heading level, 1–4 desktop columns and item gap. The list uses at most two columns on tablets and one on phones. |

| Testimonial | Quotation, author name, role/organization, optional source URL and EmDash portrait. Text is editable inline or in the properties panel. Portrait controls provide alternative text, fit, aspect ratio and focal point. Output uses a blockquote and attribution. |

| Logo grid | Up to 50 organizations, each with an EmDash image, required organization name and optional link. The name supplies alternative text and a text fallback when no image is selected. Choose 2–6 desktop columns, item gap and logo height. Images use contain fit; tablet and phone layouts use two columns. |

Expand an item in **Features** or **Logos** to edit it. Use Puck's native add, duplicate, drag-to-reorder and delete controls to manage the list. Links accept HTTP(S), local paths and anchors. Use **Save draft** and **Reload saved page** to check changes, then **Publish** to update the public page. Media search/upload and publication use the same EmDash integration as the other blocks.

## Add a visual field to an existing content type

In **Content Types**, add a field with type **JSON**, then choose **Puck visual editor** as its widget. The stored widget identifier is `plugin-puck:visual`.

Enable **Use an editing profile** to restrict the field's blocks, shared Appearance and Layout overrides, and initial theme inheritance. See [field editing profiles](FIELD-PROFILES.md) for setup and the handling of existing values.

The entry editor displays a preview and an **Open visual editor** button. The editor opens in a dialog, outside the entry's HTML form. Select **Apply changes** to update the entry, or **Cancel** to discard unapplied edits. EmDash can autosave after Apply; its entry editor owns saving, revisions and publication. See the [field dialog workflow](FIELD-PROFILES.md#save-and-publish-with-emdash) for Escape, conflicts and save errors.

The equivalent field definition is:

```ts

{

  slug: "visual",

  label: "Visual content",

  type: "json",

  widget: "plugin-puck:visual"

}

```

Render the saved field in the collection's Astro template with `PuckFieldContent`, or pass a document directly to `PuckContent`. See [Preview a visual field](FIELD-PREVIEW.md) for the entry-template setup and **Preview saved entry** workflow. The plugin does not automatically replace existing templates or Portable Text fields.

Use [entry field bindings](FIELD-BINDINGS.md) to connect block text, links and images to the owning entry. Host templates expose permitted source fields through `bindingFields`; authored values remain as fallbacks.

```astro title="src/components/VisualFragment.astro"

---

import { PuckContent } from "@emdash-cms/plugin-puck/astro";



interface Props {

  visual: unknown;

}

---



{Astro.props.visual && <PuckContent document={Astro.props.visual} />}

```

## Enable the plugin in another workspace site

Add `@emdash-cms/plugin-puck` as a workspace dependency and register its descriptor alongside your other plugins:

```js title="astro.config.mjs"
import { puckPlugin } from "@emdash-cms/plugin-puck";

import { puckIntegration } from "@emdash-cms/plugin-puck/integration";

// Add puckIntegration() to integrations alongside react() and emdash().

// Inside the existing emdash() integration options:

// plugins: [puckPlugin()]
```

The host needs the Astro React integration. This package is local workspace code; these instructions do not assume it has been published to npm.

Configure the public mount through `puckIntegration({ routing: { basePath: "" } })` for root URLs, or keep the default `/visual` mount. `resolveVisualPath(Astro.locals, Astro.url)` returns the published page and any redirect target. Use the supplied renderer or provide a host `pageEntrypoint`; the simple demo's `src/puck/VisualRoute.astro` includes its site layout. `getVisualPage` remains available for lookup by original slug. See [Page identity and host routing](ROUTING.md) for the complete contract.

`PuckContent` renders on the server without a client hydration directive. Public pages receive HTML and content CSS; the editor runs only in the admin. Site templates remain responsible for their navigation and metadata layout.

## Documents, blocks and media

A visual document contains `version: 2`, its page theme, a `componentSet` of `page` or `fragment`, and Puck `data` with `root` and `content`. Layout blocks use Puck slots for nested content. Standalone pages live in the managed `puck_pages` EmDash collection. Drafts and publication use EmDash revisions, `_rev` conflict checks, content hooks and publication policies. The plugin stores a stable mapping from the existing slug to the content ID. Original plugin `pages` records remain as recovery evidence after migration. Visual fields live in the parent entry's JSON field.

Available blocks are Hero, Card, Call to action, Feature list, Testimonial, Logo grid, Heading, Text, Rich text, List, Quote, Divider, Code, Image, Gallery, Video, Audio, Download, Button, Columns, Section, Spacer, Container, Stack, Row, Grid and Column. Fragments exclude Hero. Text and Code are escaped by React; Rich text uses an HTML allowlist on save and render. Property schemas, defaults, Puck fields, slot names and page/fragment permissions are registered in `src/core/registry.ts`. `src/components/config.tsx` supplies the typed renderer for each registered component. `src/core/document.ts` validates all slots with the same count, depth and ID limits. Register a block contract and renderer together, add localized labels in the editor, and test save/render through the native route. This internal registry is not yet a public component-pack API.

The media picker uses existing EmDash Media items and supports search, pagination and direct upload. Documents retain each selected media ID and a resolved URL. Server saves replace editor-supplied URLs and validate media types. `PuckContent` resolves IDs to public storage URLs through the request-aware EmDash runtime, so anonymous visitors can load the assets. Missing or incorrectly typed selected assets fail validation. Public resolution does not rewrite stored documents.

Validation limits documents to 1 MB, 200 components and eight nested slot levels. Rich text and Code each allow 50,000 characters; List allows up to 100 items of 2,000 characters each. It rejects duplicate component IDs, unknown component types, unknown component properties, unsupported versions, invalid theme values and unsafe links. A revision-history browser, automatic saves for standalone pages and additional block packs are outside this implementation.

### Document upgrades

Version 2 stores the page theme with the visual document. An editor adapter exposes that theme as a Puck root field and maps it back to the same envelope when saving; there is no second persisted theme or database migration. EmDash title, description and slug retain their existing metadata ownership. Optional block appearance and layout properties preserve existing defaults when omitted. Each can include `tablet` and `mobile` override objects. New blocks and responsive fields require this plugin implementation in both the editor and server; earlier plugin builds reject those additions. Version 1 documents load through an explicit migration using the legacy theme, preserving their content, nested slots and original styling. Reading an existing page does not rewrite its database record. An explicit save writes the current document format; its published snapshot changes only on Publish. Existing JSON fragments also remain readable and keep their legacy styling.

Unknown future versions are rejected with a compatibility error. Keep the original document and use a compatible plugin version; do not reset it to an empty document. Back up the database before deploying format upgrades. A plugin version that only supports version 1 cannot read newly saved version 2 documents.

## Publishing and migration recovery

Puck's Publish action saves the submitted canvas, metadata and theme, then asks EmDash to publish that exact revision. A policy rejection reports **Draft saved; publication rejected** and preserves the previous live version. Reload before retrying a revision conflict. Preview remains local to the editor; it does not create a public preview URL.

Setup requires schema and plugin management permissions. The migration first imports each published snapshot, then stages its newer draft, if any. It preserves slugs, creation timestamps, documents and `/visual/<slug>` routes. Legacy storage has no author identity or separate publication timestamp; migrated entries belong to the administrator running setup and receive new EmDash revision/publication timestamps. Plugin storage revisions are not reused as EmDash revision tokens.

Public reads continue using the original snapshots until every imported page passes verification. Normal failures release the migration lock and allow setup to be retried; completed mappings are checked and reused. If the process stops abruptly, the durable `locks/migration` record deliberately blocks another run. An operator must verify that no migration is active, inspect the partial imports against the backed-up source, and clear only that lock before retrying. A `locks/create:<slug>` record uses the same fail-closed approach for interrupted page creation. Inspect any created entry and its mapping before clearing it.

After migration, EmDash is the authoritative store. Do not switch back to legacy plugin snapshots after editors have saved new work. Recover through EmDash revisions or a complete database backup containing the current collection, mappings and migration marker. Original records may be removed only as a separate cleanup.

The native header retains Puck's controls and default Publish button. A small header-actions adapter adds Save draft, interactive preview and Templates, and supplies pending/permission state to Publish because Puck 0.23 does not await its callback. Fragment and full-page field dialogs have no independent publication action: their parent entry owns saving and publication.

## Add structured and interactive content

Use **Table** for comparisons, with a caption, column headers and optional first-column row headers. Edit rows and cells with Puck's native arrays. Tables allow 12 columns and 100 rows; cells remain present if the header list becomes shorter, and missing headings receive a numeric label. Keep descriptive headers for accessibility.

Use **Accordion** for expandable answers and **Tabs** for related panels. Both accept up to 20 sections with native rich-text fields and sanitized links. These panels contain rich text; arbitrary nested block slots are not part of this batch. Accordions work with native browser disclosure controls. Tabs support Left/Right arrows, Home/End and right-to-left direction. Without JavaScript, all tab panels remain visible. `PuckContent` loads the small tab enhancement; a direct React `Renderer` mount enhances its own tabs.

Use **Video embed** for HTTPS YouTube or Vimeo video URLs. The renderer constructs a provider-specific player URL, discards unrelated query parameters and rejects other hosts. Frames load lazily and do not autoplay. The editor shows a selectable placeholder; check playback on the published page. Playback availability and third-party consent policies remain the site's responsibility.

**EmDash form** is a prototype adapter. Enter an active form ID or slug and choose a frame height. The same-origin frame reuses the host's registered `emdash-form` Astro component, so definitions, validation, spam protection and submissions remain owned by the EmDash Forms plugin. If that plugin is absent, the form is inactive, or the ID cannot be resolved, visitors see an unavailable message. The local demo does not enable Forms; successful live submissions, uploads and notifications through this adapter still need an integration acceptance pass. Form selection/search and automatic frame sizing are not included.

The block wrappers share the page theme and responsive appearance fields. Embedded players and forms retain their own document styles. Adding these blocks requires no document migration and does not change existing addresses or published revisions.

## Reuse templates and sections

Open **Templates** in the Puck header to insert a Landing page, About page, Feature section or Call to action section. Insertion appends a copy to the current draft and creates fresh IDs for every nested block. The page retains its theme, title, description and URL. Puck's **Undo** removes the entire insertion in one step; **Redo** restores it. Use **Save draft** or **Publish** to persist the page through EmDash.

To save a page layout, enter a **Template name** and choose **Save page template**. To save a section, select its outer block on the canvas before opening the library, then choose **Save selected section**. Nested blocks are included. Saving a library entry captures the current canvas; it does not save or publish the source page. Blocks with native copy restrictions cannot be captured, and read-only editors hide the library.

Saved copies are shared with editors who have `content:edit_any` permission. Choose **Insert copy** to append a saved layout, or **Manage** to rename or archive its library entry. Archiving leaves existing page copies intact. To revise a saved layout, insert and edit a copy, save it under a new name, and archive the old entry. Reopen **Manage** after a revision conflict. The library stores copies in the plugin's `templates` collection; linked global sections are a separate feature.

Fragment fields offer compatible section starters and reject page templates or sections containing page-only blocks such as Hero. Inserting a copy validates the combined document against the same component, nesting and size limits as a normal page. Missing media or unavailable custom components prevent insertion and produce an error; the existing canvas is preserved. **Manage** remains available to archive those entries. Media references retain their EmDash asset IDs, so copies share the underlying assets.

## Verify changes

Run the focused checks from the repository root:

```sh

pnpm --filter @emdash-cms/plugin-puck typecheck

pnpm --filter @emdash-cms/plugin-puck test

pnpm --filter @emdash-cms/plugin-puck build

pnpm --filter emdash-demo typecheck

pnpm --filter emdash-demo build

```

The tests exercise real SQLite storage and the native HTTP policy boundary, including concurrent writes, draft isolation, publication permissions, CSRF, document validation and server rendering. Cloudflare deployment is not part of the local demo verification.

Run browser acceptance against an isolated SQLite backup with `PUCK_NATIVE_TESTS=1` and `PUCK_TEST_DATABASE` set for both the demo server and Playwright. See the [test database setup](MENUS-AND-THEMES.md#host-and-query-behavior). With that isolated demo running, select a test file:

```sh

pnpm exec playwright test --config packages/plugins/puck/playwright.config.ts media.spec.ts

```

This test uploads synthetic fixtures, creates and publishes a temporary visual page, verifies anonymous playback and download, then moves its page to trash. Uploaded fixture assets remain in Media. Run `structured.spec.ts` with the same command to check tables, disclosures, tab keyboard navigation, no-JavaScript fallback, approved embeds and unavailable forms. Run `marketing.spec.ts` with the same command to check feature lists, testimonials, logos, native array edits and responsive publication. Run `composed.spec.ts` with the same command to check Hero, Card and Call to action, including legacy Hero rendering, drafts and responsive publication. See [Native Puck acceptance](NATIVE-ACCEPTANCE.md) for the full suite's development-fixture setup.

See [EmDash menus and global themes](MENUS-AND-THEMES.md) for navigation bindings, theme inheritance, publication review and rollback.

See [full-page draft preview](PREVIEW.md) for authenticated preview, shared-draft selection and custom host layouts.

See [search and sharing](SEO.md) for SEO controls, draft isolation, canonical URLs, sitemap integration and enabling visual-page search.

See [site administration](ADMINISTRATION.md) for page search, duplication, trash recovery, shared dependencies and deletion retention.

See [Stage 2 whole-site acceptance](STAGE-2-ACCEPTANCE.md) for the combined homepage, routing, shared layout, menu, theme, preview and discovery checks, including the isolated homepage host setup.

## Query published entries and adopt fields

Use [Published content](CONTENT-QUERIES.md) for bounded lists of public entries. See [field adoption](FIELD-ADOPTION.md) for article and marketing profiles, host rendering examples, and validated JSON import/export with Apply/Cancel.

See [Stage 3 acceptance](FIELD-ADOPTION-ACCEPTANCE.md) for the completed local field workflow, signed-in Chrome checks and preservation evidence.
