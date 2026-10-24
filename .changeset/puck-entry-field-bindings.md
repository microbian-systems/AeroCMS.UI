---
"@emdash-cms/plugin-puck": minor
"@emdash-cms/admin": minor
---

Adds entry field bindings to native Puck field editors. Authors can connect supported block text, links and images to fields on the owning EmDash entry while retaining authored fallback values. Apply/Cancel and entry-owned saving and publication continue to control changes.

Host templates opt into public rendering with `PuckFieldContent`'s `bindingFields` allowlist, for example `bindingFields={["title", "excerpt", "featured_image"]}`. Existing templates and documents keep their authored rendering unless bindings are selected and the host exposes their sources. Native field widgets receive compatible parent-entry field descriptors and current values through the additive `entryFields` prop.
