# Preview a visual field in its entry template

Use **Preview saved entry** below a Puck field to open the saved EmDash entry in its site template. The template controls the article layout, header, footer and placement of the fragment. This is the native plugin's content-field workflow.

## Set up the host template

The collection's URL pattern must point to a working Astro route. That route selects the template and loads the entry with `getEmDashEntry`. Place `PuckFieldContent` where the fragment belongs, inside the existing layout.

The following example renders a `visual` JSON field on a post. Configure that field with the `plugin-puck:visual` widget. Keep any existing body renderer alongside it if the post also uses Portable Text.

```astro title="src/pages/posts/[slug].astro"
---
import { decodeSlug, getEmDashEntry } from "emdash";
import { PuckFieldContent, protectEntryPreview, protectContentQueries } from "@emdash-cms/plugin-puck/astro";
import Base from "../../layouts/Base.astro";

protectEntryPreview(Astro);
const slug = decodeSlug(Astro.params.slug);
if (!slug) return Astro.rewrite("/404");
const { entry } = await getEmDashEntry("posts", slug);
if (!entry) return Astro.rewrite("/404");
protectContentQueries(Astro, entry.data.visual);
---

<Base title={entry.data.title}>
  <article>
    <h1>{entry.data.title}</h1>
    <PuckFieldContent entry={entry} field="visual" />
  </article>
</Base>
```

`PuckFieldContent` reads the named field from the loader-selected entry. A null or missing field renders nothing. It validates fragment documents and uses the existing Puck renderer for media, menus, styles and published global-theme inheritance. It adds no header, footer or entry lookup. Page documents are rejected in this fragment slot; use the existing page renderer for standalone pages.

Pass `extensions` when the field uses a registered component pack, and pass `theme` to supply an explicit theme override. Otherwise, the document's existing local/site theme selection applies. Site-theme lookup occurs only for fields that opt into it, and is shared within the request.

Call `protectEntryPreview(Astro)` in page frontmatter before rendering. Requests carrying `_preview` receive private/no-store, noindex and no-referrer headers, and opt out of Astro route caching. The helper does not authenticate a request or load a draft: EmDash's token validation and entry loader perform those checks. Keep draft access in that native loader.

The simple demo includes this integration in its existing post route. Add the optional `visual` field to Posts to use it; installing the plugin does not alter the collection schema or existing posts.

## Preview and publish

1. Edit the field and select **Apply changes**.
2. Wait for EmDash to show **Saved**. Resolve any save error before continuing.
3. Select **Preview saved entry**. The saved entry opens in a new tab at the collection's configured URL. If the browser blocks the tab, select **Open saved preview**.
4. Return to EmDash and publish the entry when ready.

Preview generation does not save or publish. Cancelled dialog edits never enter the preview. Unsaved parent edits are excluded until EmDash saves them. Existing draft/publication permissions and locale-aware URL resolution apply. The shortcut appears for saved top-level fields; new entries must be saved first. Repeater subfields retain their existing editor behavior.

EmDash preview links are signed, scoped to one entry and expire after the native default of one hour. Anyone possessing a valid link can view that entry's draft until expiry; use the link as a private preview link. Normal visitors continue to receive the published snapshot. Read-only historical views still preview the latest saved entry, not the selected historical revision.

The host route determines the template. This workflow does not add an author-selectable template catalog or live preview of an unapplied dialog working copy. See [entry field bindings](FIELD-BINDINGS.md) to connect blocks to entry values. Use [published-content blocks](CONTENT-QUERIES.md) to display configured collections, or [field adoption tools](FIELD-ADOPTION.md) to transfer a visual field.

## Troubleshooting

If the preview returns 404, check the collection URL pattern and its Astro route. If the entry appears but the fragment is missing, ensure the template renders the correct field with `PuckFieldContent` and the saved entry contains a value. An unsupported block or page document produces a validation error instead of silently replacing stored content.

Preview API errors appear beside the field. The shortcut does not fall back to a public page when permission checks fail. After an expired link, generate another preview from EmDash.
