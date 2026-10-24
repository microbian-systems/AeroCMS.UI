# Adopt Puck fields in an existing content type

Add an optional JSON field to an existing content type and select **Puck visual editor** as its field editor. Keep existing body fields while introducing the visual field. An empty visual field renders nothing; setup does not convert entries or change their URLs.

## Choose a starter profile

In the field's settings, select a starter profile, review its controls, then select **Add Field** or **Update Field**.

- **Article starter profile** allows Heading, Text, Rich text, List, Quote, Image, Button, Published content and Divider. Shared Appearance and Layout overrides are disabled.
- **Marketing starter profile** allows the registered blocks available to that field's component set, with Appearance and Layout controls enabled.

Both profiles initialize new empty values with published global-theme inheritance. Existing field values retain their theme and document. Starter profiles replace only the Puck profile in the field options; unrelated options remain intact. Customize the resulting block selection before saving. See [field profiles](FIELD-PROFILES.md) for restrictions and existing-value conflicts.

## Render in the host template

For an article fragment, use the complete [post route example](FIELD-PREVIEW.md#set-up-the-host-template). Place the field inside the existing article layout:

```astro
<PuckFieldContent
  entry={entry}
  field="visual"
  bindingFields={["title", "excerpt", "featured_image"]}
/>
```

The route loads the entry with EmDash's native loader. Pass only the field names that the host permits blocks to bind to. The renderer uses that selected draft or published entry; it does not load another entry. Keep `protectEntryPreview(Astro)` in the route frontmatter for private preview headers. Call `protectContentQueries(Astro, entry.data.visual)` after applying entry cache hints and before rendering to keep published-content lists fresh.

For a **Puck full page** field, use `PuckContent` at the point where its page document belongs:

```astro
---
import { PuckContent, protectEntryPreview, protectContentQueries } from "@emdash-cms/plugin-puck/astro";

protectEntryPreview(Astro);
// Load entry through the host's existing getEmDashEntry route.
const visual = entry.data.visual;
protectContentQueries(Astro, visual);
---
{visual && <PuckContent document={visual} />}
```

The host still supplies the surrounding page layout, metadata and route. Field values do not create standalone Visual Pages or take over a URL. Pass registered `extensions` to the renderer when using native custom blocks.

## Export and import field JSON

Open a visual field and select **Export field JSON** to download its current validated working copy. The export includes the document, authored binding fallbacks, media references and query configuration. It excludes query results and the parent entry. Read-only fields can export.

To import:

1. Select **Import field JSON** and paste an exported field or a supported raw visual document.
2. Select **Preview import**. Validation checks document size, version, component set, block properties, nesting and the destination editing profile.
3. Inspect the rendered preview, then select **Use imported document** to replace the dialog's working copy.
4. Select **Apply changes** to send that copy to the entry editor. EmDash saves it through its normal entry workflow. Publish the entry separately.

**Cancel**, including after choosing Use imported document, discards the entire unapplied working copy. Preview alone never changes the entry. Read-only dialogs and dialogs whose parent field or settings changed cannot import. Invalid imports show an error and retain the current working copy.

The transfer format is `{ "format": "emdash-puck-field", "version": 1, "document": ... }`. The document remains subject to the 1 MB limit. The `@emdash-cms/plugin-puck/fields` export provides `importField`, `exportField` and `starterFieldProfile` for native host tooling.

This is document transfer, not a site backup. Media IDs, binding field names, query sources and extension blocks must exist on the destination site. Review their rendering before Apply. Import does not upload assets, copy site settings, install extensions or convert Portable Text. The original body field and its renderer remain available while adopting Puck.
