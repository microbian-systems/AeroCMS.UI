---
"@emdash-cms/plugin-puck": minor
---

Adds explicit Apply changes and Cancel actions to native Puck field dialogs. Edits stay inside the dialog until Apply validates them and updates the owning EmDash entry. Cancel and Escape discard unapplied changes without triggering entry autosave.

Previously, closing the dialog retained edits already sent to the entry. Editors must now select Apply changes to keep their work. EmDash can autosave after Apply; publication still uses the entry's Publish action. Existing field values, drafts and profiles are preserved. Changes to the parent field or its settings while the dialog is open block Apply until the editor is reopened.
