# Task 25B entry field binding acceptance

Task 25B adds explicit bindings from supported fragment-block properties to the owning EmDash entry. See the [binding guide](FIELD-BINDINGS.md) for host setup and supported source types.

## Behavior checked

- Binding controls use Puck's native selects and read-only field state. Saved bindings are initialized with the same read-only metadata as newly selected bindings, including nested slot content.
- Changing a binding changes the rendered value without overwriting the authored fallback. Removing it restores that fallback. Cancel discards the working copy before it reaches native autosave.
- The host template explicitly exposes source fields. Documents cannot expand that list, traverse nested paths or query another entry. Missing, incompatible, oversized and unsafe values retain the fallback; zero and empty text remain valid values.
- Bound images resolve through EmDash's existing media lookup on public output. The editor uses native image preview metadata, including local media without a stored source URL.
- Native entry saving and publication remain authoritative. A changed draft title or link appears in saved preview while the public entry retains the published values. Publishing the entry updates the public output.
- Arabic binding labels and right-to-left layout are covered by the browser fixture. Production translation catalogs retain the repository's normal extraction workflow.

## Scope

This slice supports top-level fragment fields and the supported built-in block properties, including blocks nested in layout slots. It does not add entry bindings to standalone pages, full-page fields, shared sections, repeater subfields or component packs. The canvas can offer compatible fields that the host template does not expose; authors must check saved preview before publishing.

Task 25C published-content query blocks and Task 26 field-adoption tools remain, followed by Stage 3 acceptance. Cloudflare/D1, portable installation and production deployment remain separate release checks.

## Signed-in Chrome

The existing Troy Robinson session was used against a disposable copy of the database:

1. Opened a saved bound fragment. Its canvas showed the entry title while the native Text field retained `Authored fallback` and was read-only.
2. Removed the binding. The canvas restored the authored value. Cancelled and reopened the dialog; the saved title binding and read-only fallback remained.
3. Changed the owning entry title to `Chrome bound draft`, waited for **Saved**, and reloaded. The fragment preview and editor canvas followed the new title; the bound local image loaded.
4. Opened **Preview saved entry** and verified `Chrome bound draft` inside the actual post template. The normal public URL still showed `Published entry title` and `/published-target`.

`output/chrome-field-bindings.png` records the editor. The temporary article, schema field and draft edits exist only in the disposable database. Signed preview tokens are not reproduced here.

## Verification evidence

The managed run is `.artifacts/puck25b`, using local Node/SQLite and Chrome.

| Check                                          | Evidence                                             |
| ---------------------------------------------- | ---------------------------------------------------- |
| Workspace build                                | `logs/build-last.log`                                |
| 235 plugin tests in 22 files                   | `logs/unit-last.log`                                 |
| Plugin and admin typechecks                    | `logs/types-last.log`, `logs/admin-types-last.log`   |
| Demo typecheck after restoration               | `logs/demo-types-restored.log`                       |
| 184 ContentEditor component tests              | `logs/admin-tests-last.log`                          |
| Targeted type-aware lint                       | `logs/lint.log`                                      |
| Browser regressions and focused binding checks | `logs/browser-last.log`, `logs/bindings-browser.log` |
| Original database, rendered HTML and routes    | `output/preservation.json`                           |

The checks cover ten existing page-editor scenarios, six field-dialog scenarios, two contextual-preview scenarios, a field-profile scenario and two binding scenarios. Initial new assertions were corrected for Puck's native option values, hidden responsive field panel and editable canvas roles. The final image check verifies decoded image dimensions in both the canvas and public output.

The entry-binding browser workflow creates a test article, selects a binding, cancels it, applies it, publishes through the native entry endpoint, stages changed title/link values, verifies private preview versus public output, removes and cancels the binding, and publishes the updated entry. The Arabic fixture checks localized labels, right-to-left direction, native selection and cancellation with zero emitted changes.

## Preservation and result

All 21 distinct browser scenarios pass across the final regression run and corrected focused binding run. The final workspace build, 235 plugin tests, 184 native editor tests, plugin/admin typechecks and targeted lint pass.

The normal demo is restored. All 3,851 original content/configuration rows in 17 protected tables match the backup, including 393 visual pages, three shared sections, 999 revisions, 393 SEO records, menus, media, native entries, plugin storage and schema definitions. SQLite integrity is `ok`. Only the operational scheduler timestamp changed and is excluded from the content comparison.

The original `/visual/test` main HTML is byte-identical. `/`, `/visual/test`, `/pages/about` and `/posts` return 200; `/test`, the temporary `/studio/` routes and the disabled native fixture return 404. The test database remains isolated. No original pages, drafts, headers, footers, SEO settings or URLs were migrated.
