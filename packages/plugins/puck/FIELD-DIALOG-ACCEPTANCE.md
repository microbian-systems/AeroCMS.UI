# Task 24 field dialog acceptance

Task 24 adds an explicit working copy to native Puck fragment and full-page fields. See the [field dialog workflow](FIELD-PROFILES.md#save-and-publish-with-emdash) for authoring instructions.

## Behavior checked

- Cancel and Escape discard unapplied changes. The real-entry test waits beyond EmDash's two-second autosave delay, observes zero update requests and compares the stored entry with its original value.
- Apply validates the document and profile, emits one changed value to the parent and closes the dialog. EmDash autosaves the value, which survives reload. Applying an unchanged document emits nothing.
- A rejected parent save leaves the applied value in the entry editor and displays the server error. Retrying through EmDash saves it successfully.
- External changes to the parent value or profile disable Apply. Reopening uses the latest parent state. Switching to read-only removes Apply and blocks writes.
- Escape works inside the iframe's inline text editor. Escape in the nested template library closes that library while preserving the field dialog. Closing the field returns focus to its opener.
- Arabic action labels and right-to-left dialog direction are checked with an Arabic fixture catalog. Production catalog extraction remains the repository's localization workflow.

The iframe Escape test exposed an event-boundary issue: canvas keyboard events do not reach the outer native dialog. The field now forwards Escape through the dialog's cancellation path when no nested overlay is open. Cancellation events from nested dialogs are ignored by the outer field.

## Verification evidence

The managed run is `.artifacts/puck24`. Verification covers local Node/SQLite and Chrome.

| Check                                          | Evidence                                    |
| ---------------------------------------------- | ------------------------------------------- |
| Workspace build                                | `logs/build.log`                            |
| 224 plugin tests in 19 files                   | `logs/unit-limited.log`                     |
| Plugin typecheck and targeted type-aware lint  | `logs/last-types.log`, `logs/last-lint.log` |
| Ten existing page-editor browser scenarios     | `logs/final-browser.log`                    |
| Seven field workflow/profile browser scenarios | `logs/last-dialog-acceptance.log`           |
| Original database, HTML and route comparison   | `output/preservation.json`                  |

The ten existing scenarios cover rich text, responsive styles and layouts, page theme preview, metadata, nested dragging, native history, entry-owned publication and extension/read-only behavior. The seven focused scenarios include the new field workflow and existing profile setup.

Four tests in the initial unit run exceeded the five-second timeout during concurrent rendering. All 224 passed with four workers and the same timeout. Early browser attempts needed explicit cold-start readiness waits and a locator that enters Puck's inline-edit mode before typing. Those test setup corrections retained the behavioral assertions. The final focused rerun includes the canvas Escape fix and nested-dialog check.

## Signed-in Chrome

The existing Chrome session was used against a disposable database copy. The authoring flow used the `Dialog acceptance` content type and `dialog-check` draft:

1. Entered `Cancel must discard this edit`, left the dialog open beyond the autosave delay, then cancelled. The entry still showed `Original field` and **Saved**.
2. Reopened, entered a separate edit and pressed Escape. The original value remained and focus returned to **Open visual editor**.
3. Applied `Applied in signed-in Chrome`, waited for EmDash autosave and reloaded. The applied heading remained in the saved draft.
4. Reopened and cancelled a later edit. The previously applied value remained.

Screenshots are `output/chrome-unapplied.png` and `output/chrome-applied-reloaded.png`, captured in the signed-in Chrome desktop viewport with the dark admin theme and English UI. Test content was created only in the disposable copy.

## Preservation

The normal demo was restored after testing. All 3,851 protected content/configuration rows across 17 tables match the backup, including 393 visual pages, three shared site sections, 999 revisions, 393 SEO records, menus, media, native entries, schema definitions and site settings. The operational scheduler timestamp is excluded from this count and was also unchanged at verification. SQLite integrity is `ok`.

The original `/visual/test` main HTML is byte-identical. `/`, `/visual/test`, `/pages/about` and `/posts` return 200; `/test`, the temporary `/studio/` routes and the disabled native fixture return 404. Normal-host type generation removes the disposable collection declarations. No original authoring rows or URLs were changed.

## Boundaries

Apply updates the parent entry; it does not publish it. Media uploads and explicit library saves retain their separate results when the field working copy is cancelled. Server revision checks still own conflicts with other browser sessions. Unapplied working copies are not persisted as draft recovery records.

Cloudflare/D1, PostgreSQL, other browsers, production deployment and second-host installation remain separate acceptance work. Contextual entry-template rendering is Task 25.
