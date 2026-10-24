# Bind blocks to entry fields

Use **Entry field bindings** inside a native Puck fragment field editor (`plugin-puck:visual`) to display values from the owning EmDash entry. For example, bind a Heading's Text to the post's Title. Editing the title updates the canvas, and publishing the entry updates the public heading.

## Expose fields in the host template

Add `bindingFields` to the [entry-template renderer](FIELD-PREVIEW.md#set-up-the-host-template). List only fields intended for display. The adapter reads those fields from the entry already selected by EmDash's public or preview loader.

The simple demo exposes the post title, excerpt and featured image.

```astro title="src/pages/posts/[slug].astro"
<PuckFieldContent
  entry={post}
  field="visual"
  bindingFields={["title", "excerpt", "featured_image"]}
/>
```

Omitting `bindingFields` uses authored fallback values. The allowlist belongs in host code; saved document JSON cannot expand it. Bindings add no entry queries. Bound images use the existing media lookup, including its validation and request-local deduplication.

## Choose a binding

1. Open the visual field editor and select a supported block.
2. In **Entry field bindings**, choose the entry field for the block property.
3. Check the canvas. The bound property is read-only; edit its source in the EmDash entry editor.
4. Select **Apply changes**, wait for EmDash to save, then use **Preview saved entry** to check the real template.
5. Publish through EmDash when ready.

Select **Use authored value** to remove a binding and edit the original fallback. Cancelling the dialog discards binding changes along with other unapplied edits. The stored document retains the source field name and the authored fallback; it does not copy resolved entry values into the fallback.

The canvas uses current parent-entry values, including unsaved edits. Saved preview uses the saved draft; normal public requests use the published entry. The host template's allowlist applies to both public output and saved preview. The canvas can offer a field that the host does not expose, so check the saved preview before publishing.

## Supported properties

These built-in fragment blocks support direct, top-level entry fields. Existing palette and field-profile restrictions still apply; the page-only Hero remains outside the fragment palette.

| Block         | Bindable properties                |
| ------------- | ---------------------------------- |
| Heading, Text | Text                               |
| Card          | Title, text, image and alt text    |
| CTA           | Title and text                     |
| Button        | Link text and URL                  |
| Image         | Image, alt text and caption        |
| Quote         | Text, attribution and citation URL |

Text targets accept string, number, select and datetime fields. Numbers use their plain string representation; datetime strings retain their stored format. URL targets accept string and URL fields and validate the resulting link. Image targets accept native EmDash image fields with a media ID; the ID is resolved through EmDash rather than trusting a stored source URL. Bind alt text and captions separately when needed.

Missing, null, incompatible, oversized or unsafe URL values use the authored fallback. Empty text is an intentional empty value, and zero renders as `0`. A removed field remains identified as unavailable in the binding control. A media ID referring to a deleted or non-image asset follows the renderer's existing media error behavior.

Bindings are available in top-level native fragment fields. Standalone Visual Pages, full-page fields, shared site sections, repeater subfields and component packs retain their existing controls. If a bound fragment is copied into a context without entry values, its authored fallbacks render. Portable Text, rich HTML, relationships, nested paths, array items and content-list queries are outside this binding contract. See [published-content query blocks](CONTENT-QUERIES.md) for configured collection lists.
