# Independent host installation acceptance

This check installs the native Puck candidate in a new Astro app outside the EmDash workspace. The new host is `D:/proj/microbians/emdash-puck-acceptance`, served at `http://127.0.0.1:4325`. Its SQLite database, uploads, dependency tree and package store are independent. The original demo remains at `http://localhost:4321`.

## Package boundary

The host installs `pnpm pack` archives for the working-tree EmDash core, admin and Puck packages. All other dependencies resolve from the registry. No workspace package links or source aliases are configured. `pnpm pack` resolves workspace/catalog versions, and the host retains a separate lockfile. `output/package-receipt.json` records archive checksums and installed resolution paths under the managed `.artifacts/second-host` run in the new host.

Stock registry `emdash@1.3.1` was tested first and fails the Puck route build because `isPluginRouteError` is not exported. It also predates the native field-editor integration. This acceptance therefore covers the **coordinated core/admin/Puck candidate**, not a Puck-only installation on stock 1.3.1. Release the corresponding host changes together and update version requirements before public distribution.

That failure describes the candidate tested in this record. The subsequent [host compatibility audit](HOST-COMPATIBILITY.md) removes the helper-export dependency and identifies the remaining behavioral requirements. Build compatibility alone does not establish full stock-host support.

## Fixes exposed by installation

- Public `document`, `fields` and `extensions` exports now provide compiled JavaScript and declarations. Native Node consumers previously failed because TypeScript stripping does not operate on files under `node_modules`.
- The Astro integration prebundles the plugin's nested sanitizer and Puck core dependencies. Installed pnpm dependencies previously failed editor hydration with missing CommonJS default exports. Workspace development had masked this boundary.
- Linked Markdown setup and usage guides are included in the archive.

The independent host explicitly registers EmDash's live collection for native post rendering. It configures a public post query source, a fragment-capable post template, a local media directory and root-level Visual Page routing. None of these host settings change the original demo.

## Chrome workflow

In the user's existing Chrome profile, a separate development admin session completed the new account welcome, created **Independent installation**, inserted a landing-page template, saved and published it at `/installation-acceptance`, and opened its public page. A later saved title change appeared only in authenticated full-page draft preview; the public page retained **Independent installation**.

The new host retains that example page and private draft. Automated scenarios use synthetic content and media in this host only. First-login welcome dismissal, a primary menu and media deduplication-aware names make the fixtures independent of the demo's seed data. The packaged default page/preview routes have no host-specific header; shared headers and footers are tested separately.

## Verification results

The managed run is `.artifacts/second-host` inside the independent host. All 19 distinct installed-package browser scenarios pass across the broad run and focused rechecks. The rechecks correct empty-host fixture assumptions, disambiguate the target theme consumer and allow the installed admin to finish hydrating after reload. They retain the behavior assertions.

| Check | Evidence under the managed run |
| --- | --- |
| Workspace build, including compiled public helper entrypoints | `logs/workspace-build.log` |
| Native Node helper imports, extension registration and document round trip | `logs/node-helpers.log` |
| 241 plugin unit/integration tests in 23 files | `logs/plugin-unit.log` |
| Plugin typecheck, targeted lint and formatting | `logs/plugin-types.log`, `logs/package-lint.log`, `logs/package-format.log` |
| 14 browser scenarios in the broad pass | `logs/browser.log` |
| Preview, offline recovery and SEO rechecks | `logs/browser-recheck-fixtures.log` |
| Final media and menu/theme scenarios | `logs/browser-recheck.log` |
| Host typecheck: zero errors, warnings or hints | `logs/host-types.log` |
| Independent production build | `logs/final-host-build.log` |
| Built Node server and Chrome public-page smoke | `output/production.json`, `output/production-page.png` |
| Archive provenance and independent installed paths | `output/package-receipt.json` |
| Original demo comparison | `output/preservation.json` |

The unit suite passes with four workers. Its initial unrestricted run had four import-heavy tests exceed the five-second limit; no assertions failed in the bounded rerun. The production build retains bundle-size advisories.

The production Node server was started separately on port 4326, checked, and stopped. Chrome rendered the published landing page without page errors. Anonymous draft preview returned 401 with no-store, both development authentication/setup endpoints returned 403, and the public title retained the published value despite the saved private draft.

The browser matrix covers media search/upload, image controls, gallery, video/audio playback, download, responsive overflow, templates, recovery/conflicts, revision restore, root routes and redirects, shared publication, native menus, theme rollback, SEO/search/sitemap, native field bindings, Apply/Cancel, contextual entry preview, JSON import/export and published-content queries. Manual Chrome additionally confirms the new-host welcome and landing-page publishing workflow.

## Preservation

The original demo process continued on port 4321. Its 393 visual pages, three shared sections, 999 revisions, 393 SEO records, native entries, schema, bindings, settings, menus and media match the initial SQLite backup. The comparison permits the scheduler completion value, five observed maintenance timing fields in the media-usage cleanup row, and the `/test` 404 hit count/time advanced by the route probe. No content changes are excluded.

SQLite integrity is `ok`. The original `/visual/test` main HTML is byte-identical. `/`, `/visual/test`, `/pages/about` and `/posts` remain 200; `/test` remains 404. The five baseline demo configuration/template files retain their original hashes. No original database was replaced, and the second host uses a separate browser cookie hostname.

Second-host acceptance is complete for the coordinated local Node/SQLite candidate. The independent app, database, uploads, package archives, lockfile and synthetic example page are retained.

## Remaining release checks

This is a local Node/SQLite installation check. Cloudflare/D1/R2 deployment, production sign-in setup and a public registry release remain separate work. The development authentication endpoint is used only for local fixtures and is confirmed unavailable in the production build.

See [installation](INSTALLATION.md) for the coordinated package procedure and [field adoption](FIELD-ADOPTION.md) for optional native content-field setup.
