# Task 23 field profile acceptance

Verified locally on 2026-10-23 with the Node/SQLite demo. Task 23 adds per-field editing profiles; Task 24 Apply/Cancel is not included. See [configure a field profile](FIELD-PROFILES.md).

## Delivered behavior

- Content Types can select a native Puck field editor and configure allowed blocks, shared Appearance/Layout controls and initial global-theme inheritance.
- Restrictions apply to the palette and nested slots. Existing documents are retained and conflicting values display an error. The server rejects incompatible saves, publication and scheduling, including API writes.
- Null or missing values can initialize with the site theme. Existing documents retain their theme. Unrelated field options survive profile changes.
- EmDash owns entry saves, autosave, revisions and publication. Its native field contract passes required, options and read-only state. Read-only views cannot emit entry changes.
- Navigation's orientation remains usable when responsive Layout overrides are disabled. Native extensions keep their own component-specific controls and can expose their blocks through extension-aware field settings.

## Verification

The managed run is `.artifacts/puck23`; its `logs` and `output` directories contain the evidence.

| Check                                               | Result                                                                                                      | Evidence                                                                           |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Workspace build                                     | Passed                                                                                                      | `logs/final-build.log`                                                             |
| Plugin unit/integration tests                       | 224 passed in 19 files                                                                                      | `logs/final-puck-tests.log`                                                        |
| Admin FieldEditor and ContentEditor component tests | 248 passed                                                                                                  | `logs/admin-regression.log`                                                        |
| Plugin and admin typechecks                         | Passed, including the new native read-only contract test                                                    | Final-check and admin-component job logs                                           |
| Targeted type-aware lint and formatting             | Passed                                                                                                      | `logs/target-lint.log`, `logs/final-format.log`, admin-test and documentation logs |
| Browser regression                                  | 42 of 43 passed in the full run; the remaining scenario passed in the focused rerun                         | `logs/browser-regression.log`, `logs/final-browser.log`                            |
| Focused final browser run                           | Six passed: profile setup, parent publication, root/inline history, extensions/read-only and theme behavior | `logs/final-browser.log`                                                           |
| Original content and route preservation             | Passed, excluding one scheduler runtime timestamp                                                           | `output/preservation.json`                                                         |

The full browser run timed out while taking the existing theme scenario's screenshot. Its behavior assertions had passed. That scenario passed in the final rerun with a longer test timeout. All 43 distinct scenarios have passing results across the two runs; this is not a claim of a single uninterrupted 43-test green run.

The admin component runner initially lacked its required Chromium headless binary. Installing that pinned test dependency allowed all 248 tests to run and pass. No test assertion was disabled to obtain a pass.

The profile integration test uses the real runtime to tighten a profile after saving a draft. Disallowed saves, publication and scheduling fail without changing the entry or its revisions. Relaxing the profile permits publication. Unit tests cover recursive slots, malformed profiles, existing themes, extension names, appearance restrictions and the distinction between responsive Layout and Navigation orientation.

## Signed-in Chrome workflow

Using the existing signed-in Chrome session against a disposable database copy:

1. Opened the content-type field settings and verified the saved profile.
2. Allowed Container, Heading and Text, with shared Appearance and Layout overrides disabled and the site-theme default enabled.
3. Opened the entry's native Puck field and verified the restricted palette and hidden shared style controls.
4. Changed the heading to `Verified in signed-in Chrome`, returned to the owning entry and confirmed the saved value survived a reload.
5. Published through EmDash's **Publish now** action and confirmed **Live version**.

Screenshots: `output/chrome-profile-settings.png`, `output/chrome-profile-limits.png` and `output/chrome-published-field.png`. The test content type has no public Astro template; this check verifies parent-entry publication, not a newly generated public template route.

## Preservation

The normal demo was restored after testing. Across 17 protected tables, 3,851 content/configuration rows match the backup exactly, including 393 visual pages, three shared site sections, 999 revisions, 393 SEO records, 1,999 plugin-storage records, media, menus, native entries and schema definitions. SQLite integrity is `ok`.

One operational option, `system:scheduler:last_completed_at`, advanced while the original server was running. It is explicitly excluded from the row comparison; no authoring or site setting was excluded.

The original `/visual/test` main HTML is byte-identical. `/`, `/visual/test`, `/pages/about` and `/posts` return 200. `/test`, both temporary `/studio/` paths and the disabled native fixture route return 404. Test collection declarations were removed by normal-host type generation. The disposable profile collections were never added to the original database.

## Boundaries

Profiles control shared block styles, not every design decision: root theme fields, rich-text formatting, block variants and extension-owned controls remain available. At this checkpoint, closing a field dialog retained emitted edits. See [field profiles](FIELD-PROFILES.md) for the current dialog workflow; contextual entry-template preview remains Task 25.

This pass covers local Node/SQLite and Chromium. Cloudflare/D1, PostgreSQL, production deployment, cross-browser acceptance and installation into a second host remain separate checks.
