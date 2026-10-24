# Page identity and host routing

Visual Pages have a stable EmDash ID and a separately editable address. Opening an existing page does not migrate its URL, draft or document. The original slug remains available to older clients as a lookup key.

## Change a page address

Save a new page once, then edit **Draft URL path**. Use lowercase letters, numbers and single hyphens in each segment, such as `/about` or `/services/design`. Save the draft to reserve the path. The public page keeps its current address until you select **Publish**.

Publication changes the content and address in the same EmDash revision. Previous published addresses return a 301 redirect directly to the current address, including after multiple renames or a rollback. Query strings are retained. The public renderer uses `Cache-Control: no-store` for pages and redirects so an unpublish or a subsequent rename takes effect promptly.

Draft-only addresses return 404. Unpublish and trash remove both the page and its redirects from public access. Reserved addresses stay assigned to their original page, including addresses from abandoned drafts and retained trash. A failed or interrupted save can leave a reservation; it does not authorize another page to claim that address.

Restoring a revision stages its content and address in a new private draft. Browser recovery and draft export retain the address too. Historical records without an address resolve to the original `/visual/<slug>` path when restored after a rename.

## Configure the host

The integration defaults to the `/visual` prefix. The simple demo shares `/pages/` with standard pages and also accepts explicitly configured root addresses. It supplies its site layout. Use this configuration for a host with the same structure.

```js
puckIntegration({
  routing: {
    basePath: "",
    sharedPages: true,
    delegatedRoutes: ["/visual/[slug]", "/pages/[slug]"],
  },
  pageEntrypoint: fileURLToPath(new URL("./src/puck/VisualRoute.astro", import.meta.url)),
})
```

`basePath` can be empty for root URLs or a path such as `/site`. The editor receives this policy through its capabilities endpoint and uses it to propose addresses for new pages. Nested paths are supported. Requests with a trailing slash redirect to the saved address; uppercase, encoded, empty-segment, query-bearing and fragment-bearing saved paths are rejected.

The integration injects a fallback route. Explicit Astro pages take precedence, and their resolved route patterns are reserved in the editor and API. `reservedPaths` reserves additional paths and their descendants. The CMS, API, assets, pages, posts, blog, search and taxonomy namespaces are protected. `sharedPages: true` permits children of `/pages/`; the bare `/pages` path stays reserved. Existing standard pages and blog routes retain their current behavior.

`delegatedRoutes` identifies host routes that already call the Puck resolver. Its compatibility default is `/visual/[slug]`. Only list a route if its handler delegates to Puck; removing a route from collision validation does not change Astro's route precedence.

The existing demo homepage is reserved and remains the blog homepage. On a host without an explicit index route, `allowHomepage: true` with `basePath: ""` permits a Visual Page at `/`. A host with an index route must explicitly delegate that route to the resolver before listing `/` in `delegatedRoutes`. An explicit index route remains protected even when `allowHomepage` is true.

Root support does not move existing pages automatically. Change and publish each desired address deliberately. The integration retains a `/visual` fallback when another prefix is configured. If the host already has an explicit `/visual/[slug]` handler, keep it and use `resolveVisualPage` there so it returns redirects; explicit host handlers take precedence over the fallback.

## Share `/pages/` with standard pages

This opt-in setup requires a host handler at `src/pages/pages/[slug].astro` that first loads the published standard page with `getEmDashEntry("pages", slug)`. When that lookup has no entry, call `resolveVisualPath(Astro.locals, Astro.url)` and render the returned visual page. Delegate the route in the integration configuration above. The simple demo implements this dispatch and retains each editor's existing rendering and storage.

Back up the database, enable `sharedPages`, restart the host, and open **Visual Pages** as an administrator. Select **Set up shared /pages/ addresses** after EmDash publishing setup. The operation moves live and draft `/visual/…` addresses to `/pages/…` independently. New editor-created pages propose `/pages/<slug>`. Explicit root addresses and other prefixes stay unchanged.

Setup retains content, IDs, publication status and original revisions. It creates new address snapshots without publishing private changes. Derived published SEO canonicals follow the new live address; explicit canonical overrides remain unchanged. A destination conflict rolls back all address changes and reports the occupied path. Resolve the conflict before retrying. Repeating a completed setup makes no further changes.

Standard pages, saved drafts and retained trash reserve their addresses. Puck saves reject a conflicting standard address. A standard draft created later may use an already reserved Puck slug, but EmDash rejects publishing or scheduling it until the slug changes. Both editors must keep the native Puck plugin enabled for these publication checks.

The development demo keeps migrated `/visual/…` URLs rendering with HTTP 200 and the new canonical address; this setup adds no 301 redirects. Its two visual route wrappers implement that choice. Other hosts using the generic resolver retain its existing alias redirect behavior unless their wrappers make the same choice. Ordinary page-renaming redirects are separate from this setup.

Revision restoration continues to stage the exact saved address, including an old `/visual/…` address. Review **Draft URL path** before publishing a historical revision. The setup is covered on Node with SQLite; D1 and PostgreSQL deployment acceptance is separate.

## Render through the resolver

A custom `.astro` entrypoint should return redirects before rendering and return 404 for unavailable pages. The demo adds its `Base` layout around this pattern.

```astro
---
import { resolveVisualPath, PuckContent } from "@emdash-cms/plugin-puck/astro";
const { page, redirect } = await resolveVisualPath(Astro.locals, Astro.url);
if (redirect) {
  const response = Astro.redirect(redirect, 301);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
Astro.response.headers.set("Cache-Control", "no-store");
if (!page) Astro.response.status = 404;
---
{page ? <PuckContent document={page.document} /> : <h1>Page not found</h1>}
```

The resolver uses EmDash's public plugin dispatcher and checks activation and publication state. Legacy public reads retain their previous query count. Address lookups add a reservation lookup and resolve its owner through the existing slug mapping; those reads are needed to distinguish private reservations from published addresses and redirects.

## API and storage compatibility

Authenticated `page`, `save`, `publish`, `unpublish`, `delete`, `history`, `revision` and `restore-revision` operations accept `id`. Older clients can still send the original `slug`. If both are supplied, `id` is authoritative. New IDs are assigned by EmDash; clients cannot choose them.

Send `draft.path` to stage an address. A creation request that omits it keeps the legacy `/visual/<slug>` default, preserving the older API contract. New editor-created pages send the host's proposed path. An update that omits the path keeps the saved draft address.

The first address change adds a nullable `routing` JSON field through EmDash's schema registry. Existing rows receive an empty field; saved documents and historical revisions are not rewritten. Routing metadata and aliases are stored with the content revision. Plugin storage holds conditional path reservations, including tombstones. Concurrent saves still use EmDash's revision fence, and publication policies can reject publishing without changing the live address.

Custom API entrypoints must pass the host policy alongside their extensions.

```ts
import { routing } from "virtual:emdash-puck-routing";
import { createPuckApi } from "@emdash-cms/plugin-puck/api";
export const ALL = createPuckApi(extensions, routing);
```

Back up the database before upgrading. Retain the additive schema and reservation records during rollback; an older renderer does not understand newly published addresses. Use the current editor to publish the desired legacy address before reverting application code. This local implementation has SQLite coverage; deployment-specific D1 and PostgreSQL acceptance remains separate.
