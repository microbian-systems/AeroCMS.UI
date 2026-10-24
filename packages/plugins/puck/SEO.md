# Search and sharing

Visual pages use EmDash's SEO metadata, sitemap and full-text search. Puck supplies the editor; the plugin connects its saved pages to those EmDash services.

## Set page metadata

Open **Visual Pages**, select a page and use **Search and sharing**:

- **SEO title** overrides the page title in browser tabs and sharing metadata. Leave it empty to use the page title.
- **SEO description**, above this panel, supplies the description for search engines and sharing.
- **Canonical URL** identifies the preferred version of a page. Leave it empty to follow the page's published address. An override accepts an HTTP(S) URL or root-relative path; it does not move the page or create a redirect.
- **Social sharing image** selects an image from EmDash Media. Saving validates the reference and resolves EmDash's public storage URL so sharing crawlers can fetch the image without an editor session.
- **Exclude from search engines, sitemap and site search** publishes `noindex` metadata and removes the page from EmDash discovery results. It does not restrict access to a published page by URL.

**Save draft** keeps these changes private. **Publish** applies the saved content, address and metadata together through EmDash's publication handler. A refused publication leaves the live SEO values unchanged. Revision restore and browser recovery preserve the SEO fields with the rest of the draft. Restoring an older revision without SEO fields clears later overrides in the restored draft.

Authenticated full-page preview shows the saved draft's metadata. It always sends noindex metadata and private/no-store response headers, even when the draft is intended for indexing.

## Enable site search

An administrator selects **Enable visual page search** on the Visual Pages list once. Setup adds a derived search-text field, indexes existing content and enables EmDash's FTS index for the `puck_pages` collection. It processes pages in batches of 50 and can be retried after a reported failure. Existing content, drafts and revision pointers remain in place.

Setup also records an existing published page's custom path as its default canonical address when no override exists. It does not rename pages or change their routes.

Search matches page titles, descriptions and text extracted from nested blocks. It excludes markup, IDs, URLs, style settings and external menu, form and embed contents. Shared headers and footers are not repeated in every page's search text. Custom component fields are indexed only when they use a recognized text property; inspect `core/search-text.ts` when adding a component pack with other property names.

Only published, indexable pages appear in public results. Draft saves keep the live index unchanged. Publication updates the indexed text; unpublish, trash and noindex remove the page from public results. Search uses EmDash's SQLite FTS5 support. PostgreSQL search is not provided by this adapter.

## Connect a host site

The simple demo includes visual pages in its header search and full search page. Other hosts must include `puck_pages` in their search collection list. Search results expose an optional `url`; use it before a collection route template. EmDash's LiveSearch component does this automatically. Keep `/visual/:path` as the fallback route for older visual pages without an explicit canonical address.

EmDash's existing sitemap index includes the SEO-enabled visual-page collection. `/sitemap-puck_pages.xml` uses published canonical addresses, excludes noindex pages and omits canonical destinations on another origin. Old redirect aliases are not separate entries. Configure the normal EmDash site URL for the deployment domain.

Custom public and preview layouts can call `visualSeo(page, Astro.url, isPreview)` from `@emdash-cms/plugin-puck/astro`. It uses EmDash's `getSeoMeta`. Pass the returned title, description, canonical, robots and sharing values into the host's head renderer; the simple demo uses `EmDashHead`. Keep the preview response protections from [the preview guide](PREVIEW.md).

## Storage and publication

Optional `page_seo` JSON stores draft metadata in the EmDash content revision. The plugin supplies its published values to `handleContentPublish` through an optional server-side `seo` argument. The core handler checks the revision and writes live metadata to `_emdash_seo` within its existing publication transaction. Other callers can omit the argument and retain their existing behavior.

The `search_text` column is derived from the page document. Setup backfills it without creating authored revisions. Subsequent visual-page saves include it in the same content snapshot as the document, so existing EmDash FTS triggers follow publication. The plugin does not maintain a separate search engine or sitemap.

Public search and suggestions join the SEO table in their existing queries to apply noindex and return a safe canonical destination. They do not add per-result database lookups.

## Verification boundaries

See [SEO acceptance](SEO-ACCEPTANCE.md) for local results. Cloudflare/D1, PostgreSQL and production deployment require separate acceptance. This feature supplies metadata and discovery integration; it does not include keyword scoring, search-engine submission, a schema.org editor or SEO ranking guarantees.
