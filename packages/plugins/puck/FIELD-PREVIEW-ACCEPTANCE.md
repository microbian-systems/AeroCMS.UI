# Task 25A contextual field preview acceptance

Task 25A renders a saved Puck fragment inside its owning EmDash entry template and adds a native preview shortcut. See the [preview guide](FIELD-PREVIEW.md) for host setup and authoring.

## Behavior checked

- The top-level field receives the saved entry's collection and ID. **Preview saved entry** uses EmDash's existing preview endpoint, CSRF handling, permission checks and signed entry URL. No plugin save or publish endpoint is involved.
- The Astro adapter renders the fragment selected by the native entry loader. It adds no site chrome, preserves the stored value, renders nothing for absent fields and rejects page documents or unsupported blocks in the fragment slot.
- The post template retains its header, main landmark, footer and Portable Text renderer. The optional visual field does not require a schema change for existing posts.
- Unpublished entries remain unavailable publicly. Saved drafts appear through valid native preview links; normal and invalid-token requests cannot reveal them. Preview responses use private/no-store, noindex and no-referrer headers.
- Cancelled and unapplied dialog edits do not reach preview or autosave. Applying a change and waiting for the owning entry to save makes that change available in preview; publication remains an explicit EmDash action.
- Preview failures show an inline error without falling back to a public URL. A successful preview also provides an explicit link for browsers that block the new tab.
- Arabic fixture labels, right-to-left layout and keyboard focus are checked. Production translation catalogs still use the repository's extraction workflow.

## Verification evidence

The managed run is `.artifacts/puck25a`, using local Node/SQLite and Chrome.

| Check                                       | Evidence                                                                     |
| ------------------------------------------- | ---------------------------------------------------------------------------- |
| Workspace build                             | `logs/build.log`                                                             |
| 229 plugin tests in 21 files                | `logs/final-unit.log`                                                        |
| Plugin, admin and demo typechecks           | `logs/final-plugin-types.log`, `logs/admin-types.log`, `logs/demo-types.log` |
| Targeted type-aware lint                    | `logs/lint.log`                                                              |
| 184 ContentEditor component tests           | `logs/admin-tests.log`                                                       |
| Nine field browser scenarios                | `logs/browser.log`                                                           |
| Original database, rendered HTML and routes | `output/preservation.json`                                                   |

The nine browser scenarios include six dialog regressions, one field-profile scenario and two new contextual-preview scenarios. The contextual test creates a post, publishes its initial fragment, stages a private draft, cancels another working copy, previews the saved entry, applies a new fragment, publishes through EmDash and checks permission-error handling.

The demo typecheck exposed an overly restrictive adapter signature: generated collection data interfaces do not have an index signature. The adapter now accepts typed entry objects while retaining runtime document validation. The affected plugin tests and plugin/admin/demo checks passed after that correction.

## Signed-in Chrome

The existing signed-in Chrome session was used against a disposable database copy:

1. Opened the test article's visual field, changed its heading to `Cancelled Chrome fragment` and cancelled. **Preview saved entry** still showed the saved `Applied contextual fragment` in the actual post template.
2. Reopened the field, applied `Saved preview from logged-in Chrome`, waited for **Saved**, then reloaded the preview. The new saved heading appeared.
3. Opened the public article separately. It still showed `Applied contextual fragment`, confirming that the saved private draft had not been published.

`output/chrome-context-preview.png` records the saved draft inside the real post template. The test article and temporary schema field existed only in the disposable copy. Signed preview tokens are not reproduced in this record.

## Preservation

The normal demo is restored after testing. All 3,851 original content/configuration rows in 17 protected tables match the backup, including 393 visual pages, three shared sections, 999 revisions, 393 SEO records, menus, media, native entries and schema definitions. SQLite integrity is `ok`. Only the operational scheduler timestamp changed and is excluded from that comparison.

The original `/visual/test` main HTML is byte-identical. `/`, `/visual/test`, `/pages/about` and `/posts` return 200; `/test`, the temporary `/studio/` routes and the disabled native fixture return 404. Normal-host type generation removed the disposable collection/field declarations. No original authoring records, drafts, settings or URLs were migrated by this feature.

## Boundaries and next work

The host's collection route selects the template; this slice does not add an author-selectable template catalog. The shortcut previews the latest saved entry, including from a historical read-only view, rather than a selected old revision. New entries must be saved first; repeater subfields retain their current editor behavior.

Native EmDash preview links are bearer links with the native one-hour expiry. Generating a link requires the entry's normal access, but possession of a valid link permits reading that draft until expiry. The protection helper sets response/cache policy; authentication and draft selection remain in EmDash's middleware and loader.

Next are Task 25B field bindings, Task 25C bounded published-content query blocks, Task 26 adoption tools and Stage 3 acceptance. Cloudflare/D1, other database adapters, second-host installation and production deployment remain separate release checks.
