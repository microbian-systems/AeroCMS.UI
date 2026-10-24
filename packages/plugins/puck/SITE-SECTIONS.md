# Shared headers and footers

Use **Site sections** in the EmDash admin to edit one shared header and one shared footer with Puck. Each section has its own private draft, published version and revision history. Pages opt into these sections through **Page layout**.

## Choose a page layout

Save a visual page once, then select its **Page layout**.

| Layout | Public behavior |
| --- | --- |
| Current host layout | Uses the host's existing header, footer and layout. This is the default for existing and new pages. |
| Shared header and footer | Uses the published Puck header and footer. An unpublished region is empty. |
| Blank canvas | Renders the page without the host or shared header/footer. The document head and CMS contributions remain available. |

Save to stage the choice, then publish the page to apply it. Changing a layout does not change its URL. Restoring a page revision also restores its layout into a private draft; older revisions without a choice use the host layout.

## Publish a shared section

1. Open **Site sections** and choose **Header** or **Footer**.
2. Compose the section with layout, text, image and link blocks. The editor supports native Puck fields, responsive controls and section-specific theme controls. Header and footer documents use a restricted fragment palette; page Heroes, forms, embeds and interactive content blocks are unavailable.
3. Select **Save draft** to retain private changes. Unsaved changes must be saved or discarded before switching sections. **Export section draft** downloads the current working copy, including unsaved changes.
4. Select Puck's **Publish** button. This saves the current section draft and opens a list of affected published pages. Cancel leaves that draft saved and the published section unchanged.
5. Select **Confirm section publication** to publish. Every currently published page using the shared layout renders the section's published version on its next request.

The review list is paginated and includes the currently published address of each affected page. Pages with only a draft change to the shared layout are excluded until published; pages with a draft change away from it remain included. Authors can change page membership while the review is open.

Header and footer publication are independent. Publishing a shared section does not create page revisions, publish private page edits or move page addresses. EmDash publication policies can reject the operation; the saved section draft remains available for review.

Use **Review unpublish** to review the affected pages before removing a published section. Confirming leaves that region empty and retains its saved draft. The host's header or footer is not inserted as a fallback for an unpublished shared section.

## Restore a section revision

Open **Section revision history**, choose a saved revision, and select **Restore section to draft**. The editor loads it as a new private draft. Review and publish separately to change the live section. History lists up to 50 recent records and follows EmDash's revision retention. Restore requires the current section revision and a revision belonging to that same section.

Concurrent saves or publication attempts reject stale revisions. Export local changes before using **Discard local changes and reload**. Shared section editing uses explicit saves; the standalone page recovery/autosave workflow does not apply to these editors.

## Integrate a host layout

The simple demo supports all three layout choices. Its default `Base` layout remains unchanged for pages that use the host layout. A host that supplies a custom Puck route must pass the published page's `shell` choice to its layout and render shared sections outside the page's main landmark.

The following example reads published sections only for a page using the shared layout.

```astro
---
import { getSharedSiteSections, PuckContent } from "@emdash-cms/plugin-puck/astro";
const { page } = Astro.props;
const sections = page.shell === "shared"
  ? await getSharedSiteSections(Astro.locals, Astro.url)
  : null;
Astro.response.headers.set("Cache-Control", "no-store");
---
{sections?.header && <header><PuckContent document={sections.header} /></header>}
<main><PuckContent document={page.document} /></main>
{sections?.footer && <footer><PuckContent document={sections.footer} /></footer>}
```

Use the host's normal layout when `shell` is absent or `host`, and omit both section regions for `blank`. Keep the existing redirect and 404 handling described in the [routing guide](ROUTING.md). Pass the same trusted extensions to the resolver and renderer when a host configures extensions.

Host-layout pages add no shared-section queries. Shared-layout pages read two section mappings and their published EmDash entries through the activation-aware public plugin API. These additional reads keep publication and unpublication authoritative; the routes use `no-store` until shared-content cache invalidation is supported by the host. Renderers resolve media through the existing public-media boundary and do not load the Puck editor bundle.

## Storage and compatibility

The first shared-section save creates the hidden `puck_site_sections` EmDash collection with draft/revision support. Its fixed header/footer entries use the core content handlers for saving, publishing, unpublishing, actor attribution and revision fences. Plugin storage records their stable IDs. Setup refuses an existing collection that is not owned by this feature and retains interrupted setup state for inspection.

The first explicit page-layout save adds a nullable `site_shell` field to visual pages. Existing rows and saved documents are not rewritten. Older API clients that omit `draft.shell` preserve the current saved draft choice. Shared documents are validated on save, restore and public read, including nested slots and media references. Authenticated routes require editor access, mutations require CSRF protection, and publication requires EmDash's publication permission.

This implementation covers one shared header/footer pair for visual pages. [EmDash menu bindings and global theme publication](MENUS-AND-THEMES.md) are implemented in Task 19; [authenticated full-page draft previews](PREVIEW.md) are implemented in Task 20. Standard pages, blog templates and their host layouts remain unchanged. Cloudflare/D1 and PostgreSQL deployment acceptance are separate from the local Node/SQLite verification.
