---
"@emdash-cms/plugin-puck": minor
---

Adds authenticated full-page previews of saved visual-page drafts, including the selected page layout, EmDash menus and published shared sections and theme. Authors can explicitly include saved header, footer and theme drafts without publishing them. Preview responses are private, uncached and excluded from indexing.

Hosts with a custom public page layout can supply `previewEntrypoint` to `puckIntegration` and reuse that layout with `resolveVisualPreview`. Existing pages and public URLs retain their behavior.
