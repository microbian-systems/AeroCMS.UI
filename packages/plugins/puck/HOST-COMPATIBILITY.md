# Puck host architecture and compatibility

The complete native Puck plugin requires the coordinated EmDash core and admin candidate. Stock `emdash@1.3.1` is not a supported full-feature host. A successful bundle or TypeScript check does not establish publication, concurrency or admin compatibility.

This record separates the implementation boundary from the remaining release requirements. See [installation](INSTALLATION.md) for the working candidate setup and [second-host acceptance](SECOND-HOST-ACCEPTANCE.md) for the earlier installed-package workflow.

## Ownership and publication

Puck owns the editor interaction model. The plugin owns component definitions, document validation, themes, templates, recovery, shared sections, routing policy and rendering. Astro supplies the route configuration and deployment adapter. EmDash owns accounts, permissions, persisted content, revisions, publication, media and menus.

The plugin uses EmDash's managed `puck_pages` and `puck_site_sections` collections, native content handlers and plugin storage. The adapter does not introduce a new database, document format, publication engine or route scheme. Existing IDs, mappings, legacy snapshots and revisions remain in place.

The publication flow is:

1. The plugin checks permission and CSRF protection, validates the document, resolves media and checks the intended path.
2. EmDash saves a private draft against the supplied revision. A save alone does not publish it.
3. `EmDashContentAdapter.publish` passes the acknowledged revision, actor, origin and page SEO to the host publication handler.
4. EmDash runs publication policy checks and applies publication and SEO through its transaction abstraction. A veto or revision conflict retains the draft and previous publication.
5. Public rendering reads the published document; preview uses authenticated draft access with private cache behavior.

The adapter preserves calls on the runtime instance so host hooks and bookkeeping execute. It must not substitute direct SQL updates for publishing, trash or permanent deletion. A plugin lock cannot protect against writes through the native admin or another plugin. Separate preflight reads cannot replace host revision preconditions.

## Adapter boundary

`src/host/content.ts` defines the required content contract and groups the publication, trash, restore and permanent-delete operations. Standard content reads and saves continue through existing EmDash APIs. `ContentHost` remains re-exported from its previous module for existing internal consumers.

The revision encoder in that module matches the EmDash 1.3.1 wire format for persisted version and timestamp values. This is a version-specific compatibility assumption, not a new public EmDash API. Runtime tests compare it to tokens returned by the host and exercise stale writes, trash and restore. Recheck that contract when upgrading EmDash.

`src/host/errors.ts` recognizes native structured errors across separately loaded development modules. Neither helper requires an additional core export. Native field widgets continue to receive optional host props; absent props do not imply that the full field workflow is supported.

## Inventory of host changes

Paths below are relative to `packages/`. Each row states whether the current behavior can move into the plugin without reducing functionality.

This inventories the local core/admin changes against the repository baseline. That baseline also contains an unrelated content search-column fix beyond registry 1.3.1; the installed stock probes below use the actual registry archives. The verification receipt records this difference separately.

| Change and source | Stock capability or alternative | Disposition |
| --- | --- | --- |
| `core/src/index.ts`: route-error predicate export | Stock exports the error class. A plugin-local guard can recognize separately loaded instances. | Removed the added export; plugin owns the guard. Core's internal predicate remains intact. |
| `core/src/api/route-utils.ts` and `api/rev.ts`: revision encoder export and partial-item signature | Stock returns revision tokens from content reads, but the bounded page list also includes trashed rows. Per-row reads would add queries and do not supply the same list operation. | Removed both core changes. Isolated the existing wire format in the plugin adapter and test it against real host tokens. |
| `core/src/api/handlers/content.ts`, `database/repositories/content.ts`, `emdash-runtime.ts`, `astro/types.ts`: revision preconditions for trash and permanent deletion | Stock deletion accepts no caller revision. A plugin preflight check leaves a race before the host write. | Retain as a general host concurrency capability. Review separately from Puck components. |
| `core/src/astro/types.ts`: revision option for restore | The runtime and handler already accept the revision; the public interface omitted it. | Retain the public type correction. This is not a new restore implementation. |
| `core/src/api/handlers/content.ts`, `emdash-runtime.ts`, `astro/types.ts`: SEO supplied at publication | Stock supports SEO writes, but its publish operation does not consume this SEO option. An after-publish hook or separate SEO request cannot provide the same transaction boundary. | Retain as a general publication capability. Do not expose draft metadata early or report success after an ignored option. |
| `core/src/api/handlers/seo.ts`, `astro/routes/sitemap-[collection].xml.ts`, `seo/media-url.ts`: canonical destinations in sitemaps | Stock sitemap infrastructure already filters noindex entries. The added behavior carries canonical destinations into sitemap URL resolution and omits offsite canonical destinations. | Retain pending a general discovery integration design. A plugin-only sitemap would require host configuration and a duplicate-entry policy. |
| `core/src/search/query.ts`, `search/types.ts`, `components/live-search-routing.ts`, `seo/media-url.ts`: noindex filtering and result URLs | Stock search and LiveSearch can use collection route templates. A single template cannot express each page's independent nested or homepage path. | Retain for current whole-site discovery. Review result URL resolution separately from canonical SEO, since preferred canonical destinations and navigable site routes can differ. |
| `admin/src/components/ContentEditor.tsx`: entry context, sibling values and read-only state | Stock field widgets receive their own value/options. Existing editor panels and draft request APIs provide a different interaction model; they do not pass live sibling values directly to the field widget. | Retain additive generic field props and the guarded change callback. Replacing the field UI with a panel would require a separate UX decision. |
| `admin/src/components/FieldEditor.tsx`, `lib/plugin-context.tsx`: field settings registration and widget selection | Stock schema configuration can carry widget/options values. The generic field settings UI is missing. | Retain for the native Content Types workflow. A plugin-owned settings page is possible but changes the agreed workflow. |

The accompanying host regression tests are in `core/tests/unit/database/repositories/content.test.ts`, `core/tests/unit/components/live-search-routing.test.ts`, `core/tests/integration/seo/sitemap-route.test.ts` and `admin/tests/components/ContentEditor.test.tsx`. Plugin runtime tests cover publication SEO, policy vetoes, discovery, permissions and page administration together.

## Feature compatibility

This table distinguishes API availability from acceptance of the complete installed product.

| Feature | Stock 1.3.1 boundary | Coordinated candidate |
| --- | --- | --- |
| Puck editor, blocks, themes, templates and renderer | Plugin-owned; no Puck-specific host patch required for these components | Covered by local and second-host acceptance |
| Media, menus, content reads, draft saves, revisions and preview links | Existing EmDash interfaces; app configuration is still required | Covered by acceptance |
| Full visual-page publication and deletion guarantees | Missing publication SEO and revision-checked delete contracts | Supported and tested on Node/SQLite |
| Root paths, aliases and public page metadata | Plugin/Astro configuration; discovery integration is a separate row | Covered by acceptance |
| Search and collection sitemap integration for arbitrary page paths | Missing current result URL/canonical behavior and search noindex policy | Supported by the host changes |
| Basic JSON field widget | Existing extension mechanism | Supported |
| Complete native field bindings, contextual preview, read-only behavior and settings UI | Missing field props/settings integration | Supported by admin changes |

Do not present an editor loading successfully on stock EmDash as full compatibility. Keep stock experiments in an isolated app and database. Production installation remains the coordinated candidate until the required host capabilities are released and accepted together.

## Release path

The next release decision concerns host capabilities, not more page-builder blocks:

1. Review the retained core concurrency, publication and discovery changes as independent EmDash changes. Keep existing behavior tests, add dialect coverage before claiming Cloudflare/D1 or PostgreSQL support, and review the global effect of search/canonical policy.
2. Review the generic admin field context and settings contracts for upstream suitability. These interfaces must not name Puck or depend on its document schema.
3. If upstream accepts the capabilities, require the first released EmDash/admin versions containing them and rerun installed-package acceptance. Until then, distribute clearly identified coordinated candidate archives with checksums; the shared `1.3.1` development version is not sufficient provenance.
4. If upstream does not accept a required capability, choose explicitly between a maintained host distribution and a reduced-integration product. No reduced mode is enabled by this refactor.

No upstream submission, public package publication, migration of an existing host database or production deployment is performed by this audit.

## Installed-host verification

The audit uses two isolated apps under `.artifacts/host-boundary-20261024/output`: stock registry EmDash/admin 1.3.1 and the coordinated working-tree candidate. Both install a packed Puck archive, with separate databases and dependency trees. Registry archive integrity, local archive checksums and resolved installed paths are retained with the results.

Both hosts build and load the native editor. Behavioral probes distinguish the remaining host requirements:

| Probe | Stock 1.3.1 | Coordinated candidate |
| --- | --- | --- |
| Draft SEO stays private | Pass | Pass |
| Publication applies supplied SEO | Fails: ignored | Pass |
| Stale trash request is rejected | Fails: accepted | Pass |
| Trash advances the content revision | Fails: unchanged | Pass |
| Stale restore request is rejected | Pass | Pass |
| Stale permanent deletion is rejected and content remains | Fails: accepted and content removed | Pass |

These probes use synthetic content in the isolated databases. They do not authorize or exercise deletion in the existing demo or previous second host.

The fresh-host preview scenario also exposed a plugin bug: creating the first explicit page path added the routing field after EmDash had cached writable fields for the request. The plugin now provisions that field before the initial write, keeping path assignment behind its existing ownership checks. A regression test enables request-scoped caching and checks live routing data and both public path lookups. No extra core change is needed for this fix.

Verification passed for the workspace build, 245 plugin tests in 24 files, plugin typecheck and targeted type-aware lint. Both installed apps pass production builds. Twelve coordinated-host Chrome scenarios cover publication, administration, native bindings and Cancel, contextual preview, full-page preview, recovery/conflicts and SEO/search/sitemaps. A thirteenth Chrome scenario starts with an empty database, publishes the first root page, verifies its legacy 301 redirect and confirms a later draft stays private. The separate stock Chrome probe passes its expected incompatibility assertions; it is not full stock acceptance.

Chrome ran through the installed browser test suite in isolated sessions. The existing-profile automation connection was unavailable during this audit. Evidence includes `logs/candidate-browser-fixed.log`, `logs/candidate-browser-first-root.log`, `logs/stock-browser-fixed.log`, `output/host-patch-inventory.json` and both `output/*-contract.json` files in the managed run.

The host search template also provides a compile-time compatibility check. Stock 1.3.1 reports that `SearchResult.url` does not exist; this is an expected unsupported contract, not a successful stock typecheck. The candidate host typecheck passes with zero errors, warnings or hints. Both hosts can import the plugin's compiled document, field-transfer and extension helpers directly in Node.

The original demo and previous independent host retain their schemas and content. The database comparison allows only scheduler completion and five media-cleanup timing fields; it excludes no content changes. Both SQLite integrity checks pass. The demo's `/visual/test`, `/pages/about` and `/posts`, and the previous host's `/installation-acceptance`, return 200. Reloading the demo's unchanged Astro configuration cleared stale build-module paths after the workspace build. No stored URL or page was changed.
