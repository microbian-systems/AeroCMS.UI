# Native Puck acceptance

Target: Puck 0.23.0, the native EmDash plugin, and the local Node/SQLite demo. This ledger records N5 on 2026-10-21. It covers the stable editor surfaces classified in the [native audit](NATIVE-PUCK-AUDIT.md), with explicit integration boundaries below.

## Corrections

- Changing the Lingui locale refreshes native labels, viewport labels and component/field labels without remounting Puck or losing its history.
- Delete and Backspace cannot remove the selected component from the editor's interactive preview. Ordinary text deletion remains available.
- The visual-field host dialog permits component deletion through Puck's action dispatcher and permission check. Inputs, rich text, composition and nested dialogs retain their own keyboard handling. Undo remains Puck history.
- Rich-text toolbar commands focus their owning editor before running. This prevents formatting after Save or another external control from changing only Tiptap's view while Puck retains the preceding document. Dropdown options keep their native portal/focus behavior.

The fixes do not change stored document versions, schemas, content IDs, route mapping or live/draft ownership.

## Acceptance ledger

| Surface                                 | Evidence and disposition                                                                                                                                                                                                                                                                                                                  |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Native shell and navigation             | Default header, Blocks/Outline panels, sidebar visibility and drag resizing, narrow-screen menu, preview and native Publish retained. Direct Puck control fixture checks viewport/sidebar/zoom behavior alongside the wrapper.                                                                                                            |
| Viewports and zoom                      | Native Small/Medium/Large/Full-width controls work in the comparison fixture. The EmDash wrapper intentionally supplies 375/768/1280 presets; iframe inner widths are asserted. Zoom choices follow native available-space limits, including auto zoom.                                                                                   |
| Insert, move, duplicate and remove      | Palette insertion into nested slots; canvas movement between containers; Outline reorder and undo; duplication with unique nested IDs; keyboard deletion, undo/redo and preview shortcut. Moved/duplicated content survives validation and reload. Grid children remain Columns.                                                          |
| Rich-text editing                       | Inline and properties editing; bold, italic, underline, strike, inline code, code block, blockquote, horizontal rule, h1-h6, both list types, all four alignments, soft breaks, safe links and hostile pasted HTML. Browser assertions cover stored/public rendering and reload; parser/SSR tests cover the full enabled markup contract. |
| Plain text and root fields              | Inline Hero/Heading/Text/Quote editing and root theme history remain covered by the N3 browser regression. Theme storage still uses the version-2 envelope. Legacy Text rendering is retained.                                                                                                                                            |
| Native field types and extension points | Text/textarea/number/select/array/slot fields in production components; radio/object/external fields, dynamic data/field/permission resolvers, metadata and a native plugin panel in the registered extension fixture. Shared parsing and rendering verify the server/public boundary.                                                    |
| Permissions and read-only fields        | Native action capabilities, disabled media/layout/appearance/theme controls, blocked keyboard deletion and immutable fields. Runtime tests exercise forged writes, author/editor/publisher permissions and trusted managed values.                                                                                                        |
| Save and publication                    | EmDash draft/live isolation, authenticated writes, revision checks, lifecycle hooks and policy rejection. Browser tests cover network failure/retry, pending controls, one publish request, edits during that request, a simulated expired-session response and a real concurrent-write 409. Unsaved changes remain in the editor.        |
| Parent-owned field workflow             | No independent Save/Publish in the dialog. Text Backspace does not delete a block; block Delete and undo work; Escape closes; edits survive close/reopen and a simulated parent-save failure. Reopening starts a new undo session. The ordinary EmDash entry route is checked separately.                                                 |
| Localization, RTL and style isolation   | Runtime Arabic label switch preserves edits/history. Bilingual content, RTL/narrow-screen editing, editor/public responsive styles and the existing dark/light isolation regressions are retained. English remains the fallback for untranslated strings.                                                                                 |
| Compatibility                           | Version 1/2 upgrades, nested IDs/limits, registered components and existing render behavior remain covered. Original database records and `/visual/test` are compared with a fresh backup after acceptance.                                                                                                                               |

## Native and EmDash boundaries

Outline and canvas have separate native drag providers in Puck 0.23. Reorder in Outline, or move blocks on the canvas; cross-surface Outline-to-canvas dragging is not a restored feature. A rejected slot can fall back to an allowed parent drop zone; a Grid's direct children must still be Columns.

Native history batches edits for 250 ms. Tests observe the recorded history before undoing distinct operations. This history is separate from EmDash's saved revisions and starts fresh when a field dialog is reopened.

EmDash owns metadata, authentication, publication policy, revision conflicts, media selection and the field's parent-entry save. The small header adapter supplies pending/permission behavior and button semantics. Trusted extensions cannot replace that publication header, and arbitrary client transforms are not assumed to execute in public rendering. See [extension registration](EXTENSIONS.md).

Nonempty deprecated `zones` imports still require a mapped migration; experimental flags remain disabled. Expanded media blocks, arbitrary HTML/JavaScript, real-time collaboration, external-package installation and Cloudflare/D1 deployment are outside this local native-editor acceptance pass. This is not an exhaustive assistive-technology or cross-browser certification.

## Reproduce

Run the local demo with `PUCK_NATIVE_TESTS=1` to enable the development-only authenticated route `/_emdash/puck-native-fixture`. Add `?suite=acceptance` for the N5 fixture. Its documents and simulated parent failures stay in React state. The default route provides the trusted extension fixture. Production builds exclude both fixtures.

The repository's verification-retention launcher is required for test/build output. Run the plugin tests, type-aware lint, plugin/demo typechecks, workspace/demo builds and `playwright test --config packages/plugins/puck/playwright.config.ts` through it. Browser publication cases use unique disposable slugs and move those entries to EmDash trash after each case. Stop the demo before workspace builds, then restart with the fixture flag for browser tests. Restore the normal demo without that flag afterward.

The logged-in Chrome session is also exercised through browser UI control. Its original Test page is inspected without saving it.

## Verification result

Completed locally on 2026-10-21:

- Workspace build, demo production build, plugin/demo typechecks and type-aware lint passed. The plugin suite passed all 109 tests; all 18 Chrome browser cases passed, including eight new native acceptance scenarios.
- The logged-in Chrome session separately exercised field-dialog deletion/undo, preview deletion protection, close/reopen, simulated parent-save failure, formatting after Save, runtime Arabic labels and mobile preview. The original Test editor opened with its saved content after restarting the normal demo.
- All 153 original revisions, 299 plugin-storage records and 71 page rows match the fresh SQLite backup exactly. Database integrity is `ok`; `/visual/test` returns identical main HTML. Test remains the only active page; disposable browser-test entries are in trash.
- The first preservation assertion also included the runtime revision-pruning queue. EmDash cleanup consumed its two baseline jobs, both for previously trashed test pages. Inspection confirmed that every original revision remained unchanged. The final check records this maintenance activity separately from content preservation.
- The demo is running without `PUCK_NATIVE_TESTS`; the authenticated fixture route returns 404. No production deployment was performed.

Evidence at the repository root: `.artifacts/puck-n5-final` (builds, types, lint and plugin tests), `.artifacts/puck-n5-browser` (18 Chrome regressions), `.artifacts/puck-n5-proof` (logged-in Chrome screenshots and initial preservation diagnostic), and `.artifacts/puck-n5-preservation-final` (successful preservation and route checks).
