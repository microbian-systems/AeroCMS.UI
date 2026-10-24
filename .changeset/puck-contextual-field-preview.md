---
"@emdash-cms/plugin-puck": minor
"@emdash-cms/admin": minor
---

Adds **Preview saved entry** to saved Puck fields and exposes entry identity to trusted native field widgets. The shortcut uses EmDash's signed preview links and displays permission or server errors beside the field. Previewing does not save, apply or publish edits.

Hosts can render fragments in their existing entry templates with `PuckFieldContent` and set preview response headers with `protectEntryPreview`, both exported from `@emdash-cms/plugin-puck/astro`. Use the native EmDash entry loader and configure the collection URL pattern to match the route. Missing field values render nothing; existing documents and URLs are preserved. See the plugin's field preview guide for setup and private-link behavior.
