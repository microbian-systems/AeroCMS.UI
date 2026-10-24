# Configure a Puck field editing profile

Administrators can restrict the blocks and shared style controls available in a Puck JSON field. Each field has its own profile. The native Puck plugin must be enabled, and the administrator must have permission to manage content types.

## Configure the field

1. Open **Content Types**, select a content type, then add or edit a **JSON** field.
2. Under **Field editor**, select **Puck visual editor** for a fragment or **Puck full page** for the page component set.
3. Enable **Use an editing profile**. Select the allowed blocks and choose whether editors can use shared **Appearance** and **Layout** overrides.
4. Enable **New field values use the published global theme** if empty field values should start with site-theme inheritance.
5. Select **Add Field** or **Update Field**. Open an entry and select **Open visual editor** to check the resulting palette.

Apply these profiles to fields in your own content types. Managed Visual Pages and Shared site sections use their dedicated editors.

Profiles restrict blocks at every nesting level. A slot can impose additional rules: for example, Grid still accepts only Column children. Selecting no blocks produces an empty palette. The template library is disabled for a restricted field because templates can contain blocks outside its profile.

The style switches control built-in shared Appearance overrides and the responsive Layout overrides on Container, Stack, Row, Grid and Column. Root theme controls, rich-text formatting, block variants and Navigation's horizontal/vertical setting remain available. A profile is not a complete design-token lock. Native extension controls remain the responsibility of their extension.

## Save and publish with EmDash

The field dialog keeps a working copy while you edit. Select **Apply changes** to validate it and update the owning entry. EmDash can then autosave that value; its Save, revisions, publication and scheduling workflow remains in charge. Apply does not publish the entry.

Select **Cancel** or press **Escape** to discard unapplied dialog edits. They do not reach entry autosave. Reopening starts from the entry's current value with a fresh undo history. Cancelling a later dialog does not undo an earlier Apply or changes to other entry fields.

If a nested dialog or picker is open, Escape closes that first. Escape from the canvas or field sidebar closes the field dialog and discards its working copy.

Separate actions, such as uploading a media asset or saving a library template, keep their own results. Cancel discards the field's working copy; it does not remove those assets or library entries.

If the field value or its settings change in the parent entry while the dialog is open, Apply is disabled. Cancel and reopen to use the latest value. EmDash's server revision checks still handle writes from another browser or editor.

An invalid document or profile conflict keeps the dialog open and shows an error. If EmDash rejects a save after Apply, the entry editor keeps the applied value and displays its save error. Correct the problem or retry saving there. Read-only fields offer **Close visual editor** and cannot apply changes.

The server checks the profile on content saves, publication and scheduling. A direct API request cannot bypass the block or shared-style restrictions. The parent entry editor retains required-field validation and save-error presentation. Read-only entry views open a read-only Puck editor.

Render the field in the entry's template as described in [Add a visual field](README.md#add-a-visual-field-to-an-existing-content-type). Field setup does not replace the template.

For a saved entry, use **Preview saved entry** after EmDash shows **Saved** to check the field in its host template. See [Preview a visual field](FIELD-PREVIEW.md) for template setup and draft-link behavior.

Supported blocks can use [entry field bindings](FIELD-BINDINGS.md). Binding changes follow the same Apply/Cancel workflow and retain their authored fallback values.

## Existing values and profile changes

Fields without a profile keep their existing behavior. Enabling or changing a profile does not rewrite stored entries or revisions. The global-theme setting applies only when initializing a null or missing value; an existing document retains its theme.

If a tighter profile conflicts with an existing document, the editor retains the document and displays the conflict. Saving or publishing the conflicting value fails. Remove disallowed blocks or relax the profile. To clear existing style overrides, temporarily enable the corresponding controls, clear the overrides, save the entry and then tighten the profile again. Disabling **Use an editing profile** removes the restrictions while preserving other field options.

Malformed profiles fail validation. Administrators can use **Reset editing profile** in field settings to remove an invalid profile. A native extension block must remain registered on both the server and client to appear in a valid allowlist.

## Stored options

The profile lives in the JSON field's existing `options.puckProfile` object. This example permits headings inside containers and sets site-theme inheritance for new values.

```json
{
	"puckProfile": {
		"version": 1,
		"allowedBlocks": ["Container", "Heading"],
		"allowAppearance": false,
		"allowLayout": false,
		"defaultTheme": "site"
	}
}
```

Block names are registered component identifiers. Unknown names, duplicate names, unsupported versions and unexpected profile properties are rejected. `defaultTheme` accepts `local` or `site`.

Native admin modules can export `fieldSettings`, keyed by widget name. Each entry supplies a label, supported field types and a settings component receiving `options`, `onChange` and `disabled`. Puck exports these settings alongside its `fields`. Hosts using `createPuckAdmin(extensions)` must export its `fieldSettings` as well as `pages` and `fields` to expose extension-aware profiles.
