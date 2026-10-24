# Manage visual pages

Use **Visual Pages** to find pages, create independent copies and recover pages from trash.

## Find a page

Enter a title, slug or URL in **Search pages**, choose **Page status**, then select **Apply filters**. Search includes saved draft titles and draft paths. Published pages with unpublished edits remain in the Published filter. Results show the newest page IDs first; **More pages** loads another 50 matches.

The **Shared dependencies** column shows direct header/footer and global-theme references separately for the saved draft and published page. Follow its links to edit the shared resources. A shared header or footer can itself inherit a global theme; inspect its editor for that indirect reference. These indicators describe references, not whether the shared resource has been published.

## Duplicate a page

Select **Duplicate**, enter a copy title and an unused slug, then confirm. The copy uses the saved draft, including page styling, layout and SEO settings. Blocks receive fresh IDs. Media and shared sections remain linked to the existing resources. The canonical override is cleared so the copy can use its own URL.

Copies start as private drafts and use the host's configured path prefix. They have a new page ID and new revision history. They do not copy the source's publication, redirects or historical revisions. Review links inside the copied blocks: authored links are copied unchanged.

## Trash and restore

An administrator selects **Move to trash** and confirms. The page and its redirects stop serving public content. Its saved draft, revisions, SEO and URL reservations remain. Shared headers, footers, themes and media are not deleted.

Choose the Trash filter to see retained pages. An editor or administrator can select **Restore draft**. Restoration keeps the saved content and SEO, returns the page to Draft and clears its publication. Review it and select **Publish** when it should become public again. The original page ID and reserved addresses remain assigned to that page.

The existing editor's **Delete page** button also moves the page to trash. It does not permanently delete it.

## Permanently delete

Only an administrator can permanently delete a trashed visual page. Select **Delete permanently**, review the consequences, and type the displayed slug before confirming. Cancellation leaves the page unchanged.

Permanent deletion removes the entry, its revisions, SEO and associated native CMS metadata through EmDash's deletion handler. It cannot be undone through the editor. Shared resources and media remain available. Slug mappings and URL reservations remain as tombstones; they prevent another page from taking over an old address or exposing legacy plugin content.

Review navigation and authored links before deletion. Menu links and links inside other pages or shared sections are not rewritten automatically. There is no automatic trash expiry or bulk empty-trash operation.

## Retention and concurrent edits

EmDash's existing revision retention keeps the latest 50 revisions and any older current draft or published snapshot. Trash retains that history until permanent deletion. No bulk pruning or migration of existing pages occurs when installing these controls.

Page actions carry the revision shown in the list. If another editor changes the entry, the action fails with a conflict. Refresh the filters, inspect the current page, and retry deliberately. Duplication copies the saved revision; save an open editor's changes before duplicating it.

## Verification scope

Local Node/SQLite acceptance is recorded in [site administration acceptance](ADMINISTRATION-ACCEPTANCE.md). Cloudflare/D1 and PostgreSQL runtime verification remain separate release checks.
