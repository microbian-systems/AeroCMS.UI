# Stage 1 page-builder acceptance

Stage 1 landing-page acceptance passed locally on Node/SQLite on 2026-10-22. Routing remains a separate stage; the existing `/visual/` addresses are preserved.

## Landing-page workflow

The signed-in Troy Chrome profile created the disposable **Field Notes Studio** page at `/visual/puck-stage1-acceptance`. The page was composed through the editor UI, starting from the Landing page template.

| Check                 | Observed result                                                                                                                                                                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Theme and composition | Forest theme, custom Hero eyebrow/title/copy, Hero action and CTA action rendered in the editor and on the published page.                                                                                                                              |
| Independent columns   | Grid contained two separate Columns: a Card with a Gallery in its content slot, and a native Rich text block in the other Column.                                                                                                                       |
| Rich text             | Native bold formatting persisted in the saved document and public HTML.                                                                                                                                                                                 |
| Media                 | EmDash search selected an existing image. Alternative text, caption, image duplication and a two-column Gallery persisted. Both public images loaded.                                                                                                   |
| Responsive layout     | The two-column Grid became one column on mobile. Editor and public mobile checks found no horizontal overflow.                                                                                                                                          |
| Saved sections        | Saving the CTA created a shared library entry. Inserting it produced a second independent CTA; native Undo removed the inserted copy. The original section remained intact.                                                                             |
| Publishing            | The visible public URL served the completed page. Saving a different SEO description changed only the draft; anonymous HTML retained the published description.                                                                                         |
| Interrupted editing   | An offline save failed visibly and paused autosave. After reload, the recovery panel restored the retained edit, which could then be saved without publishing.                                                                                          |
| Revision restore      | Cancel left the draft unchanged. Confirming an older revision created a new draft with the selected title and description. The published description and URL stayed unchanged.                                                                          |
| Keyboard workflow     | A second page used the saved whole-page template through keyboard activation. Creation, insertion, Publish, Save draft, revision selection/confirmation and recovery worked. Native rich-text formatting and public link focus were checked separately. |
| Public rendering      | Anonymous HTML and the signed-in public DOM contained no Puck editor entry or `@puckeditor` script. The site and small public interaction scripts remain expected.                                                                                      |

The keyboard replay used `/visual/puck-stage1-keyboard`. When Chrome automation lost access to that tab after reload, a fresh signed-in tab displayed its recoverable draft and saved it successfully. This checks recovery across tabs as well as the first page's same-tab reload recovery. It does not certify keyboard-only freeform palette dragging or every assistive technology.

## Drag verification

Early automated drops were released while native drop-target activation or canvas positioning was still changing. Holding the pointer until the intended nested slot was enabled and highlighted allowed Card, Rich text, Gallery and Button insertion in the logged-in browser.

The first complete regression run passed 33 of 34 cases. The empty-canvas palette-drag test failed to insert its first Container. Its interaction sequence now saves the initial metadata before dragging and checks that the enabled, highlighted drop target has stable bounds before releasing. It still requires every inserted block to occupy the expected nested slot and verifies the entire hierarchy in the published document. The production editor and stored document format were not changed for this test adjustment.

## Evidence and remaining scope

Manual evidence is in `.artifacts/puck-stage1-manual/output`: the pre-test SQLite backup and row snapshot, the composed page document, anonymous HTML, and desktop/mobile screenshots. The first complete regression run is retained in `.artifacts/puck-stage1-check2`; the focused drag repetitions are retained separately.

The plugin suite passed all 161 unit/integration tests in `.artifacts/puck-stage1-check2`. The corrected drag test passed three traced repetitions in `.artifacts/puck-stage1-focused2`, then all 34 Chrome cases passed together in `.artifacts/puck-stage1-final-browser`. Plugin typechecking, type-aware lint and formatting also passed. Application source did not change in this pass; the workspace and demo build results remain those recorded for Task 15.

Final preservation evidence is `.artifacts/puck-stage1-final2/output/preservation.json`: all 613 original revisions, 1,196 plugin-storage records, 263 page rows and 11 media rows match the pre-test snapshot. The original `/visual/test` main HTML is byte-identical, its live revision and draft state are unchanged, and SQLite integrity is `ok`. Both manual acceptance pages were moved to EmDash trash and their shared templates archived. Test is the only active visual page. The normal demo runs on port 4321 with the authenticated native test fixture returning 404.

This pass covers the local page-builder workflow. Cloudflare/D1/R2 deployment acceptance, successful Forms submissions, whole-site routing and shared layouts, and deeper parent-content integration remain separate work. See the [implementation plan](IMPLEMENTATION-PLAN.md) and [native acceptance boundaries](NATIVE-ACCEPTANCE.md#native-and-emdash-boundaries).
