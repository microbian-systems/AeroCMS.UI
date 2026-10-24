# Shared page route acceptance

Verified on 2026-10-24 against the simple demo at `http://localhost:4321`, using the logged-in Chrome profile and Node with SQLite. This is a development cutover; it adds no 301 redirects. The independent installation host at `http://127.0.0.1:4325` was not upgraded.

## Implemented behavior

- Standard EmDash pages and Puck pages share `/pages/<slug>`. The host loads the standard page first and uses the Puck resolver when no published standard page exists.
- New visual pages propose `/pages/<slug>`. Existing explicit root and nested addresses remain available.
- Administrator setup moves legacy live and draft addresses independently. Address conflicts roll back the migration. Publication and scheduling reject collisions across the two page collections.
- The demo renders migrated `/visual/…` addresses with HTTP 200. Search, sitemap and derived canonical URLs use `/pages/…`. Other page-renaming redirect behavior remains unchanged.

The host configuration and setup procedure are documented in [Page identity and host routing](../packages/plugins/puck/ROUTING.md).

## Preservation results

The before/after database comparison retained all 393 Puck records. It moved 378 legacy records, including retained trash, and left 15 records with explicit non-legacy addresses unchanged. All 999 original revisions were byte-for-byte unchanged. Setup added 385 revision snapshots containing address changes only; private drafts were not published.

Standard pages, posts, shared site sections and existing plugin storage records were unchanged. Site options were unchanged apart from the scheduler completion timestamp. Published SEO changes were limited to derived canonical addresses. The independent host's pages, revisions, plugin storage and SEO records were unchanged.

The development database backup and verification evidence are in `.artifacts/shared-pages-20261024/`. `output/demo-before.db` is the pre-cutover backup; `output/second-host-before.db` is the independent host snapshot. The comparison reports are `output/preservation-report.json` and `output/discovery-report.json`.

## Verification

- Workspace build, plugin typecheck, targeted type-aware lint and demo Astro check passed. Astro check reported zero errors, warnings and hints.
- All 249 plugin tests passed. The 74 routing/runtime tests passed again after the final history-preservation and policy refinements. These cover private/live separation, migration rollback, idempotence, explicit canonical overrides, native draft/rename conflicts and setup authorization.
- The demo production build passed. Existing bundle-size and mixed static/dynamic import warnings remain.
- Logged-in Chrome completed setup, opened the existing Test editor, displayed `/pages/test`, rendered the public Test and standard About pages, and opened authenticated full-page draft preview. An unsaved new-page form proposed `/pages/shared-route-check`; that form was discarded.
- Anonymous HTTP checks returned 200 for `/pages/test`, `/pages/about` and `/visual/test`, with redirect following disabled. Search and the Puck sitemap returned `/pages/test`. Anonymous preview and sampled trashed pages remained unavailable.

D1 and PostgreSQL deployment acceptance were not performed. Existing content links are not rewritten by setup; the demo's legacy rendering keeps those links usable. Historical revision restoration stages the historical address, which editors can review before publishing.
