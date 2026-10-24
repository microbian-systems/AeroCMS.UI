# EmDash menus and global themes

## Add navigation

Create or edit a menu under **Manage → Menus** in EmDash. Add a **Navigation** block to a visual page, shared header or shared footer, then choose **EmDash menu** in its fields. Use **Refresh menu list** after creating a menu in another tab. **Refresh menus and global theme** refreshes the editor canvas without replacing its document or undo history.

The block stores a menu name, accessible name, mobile button label and layout. EmDash remains the source of menu items and nested relationships. Editing an EmDash menu takes effect on every reference, including published pages, without republishing those pages. A page draft does not create a private draft of its menu. Use custom URL items for Puck page addresses; EmDash's standard content-reference resolver does not know the Puck address registry.

Horizontal and vertical layouts support nested lists. Below 768px the menu button expands the links. Enter and Space activate it, Tab moves through ordinary links, and Escape closes it and returns focus to the button. Links remain available without JavaScript. A missing menu renders no links. The renderer limits nesting to nine list levels and each list to 200 items. Unsafe URLs render as text; external new-tab links receive `noopener noreferrer`.

## Publish a global theme

Open **Plugins → Global theme**, expand **Page theme**, then select a preset or adjust colors, fonts and content width. **Save draft** stores a private EmDash revision. The sample preview updates while editing; incomplete color input keeps the form available and asks for a complete value.

In a page or shared section's native Puck root fields, select **Use published global theme** and publish that document. Existing documents retain their local theme until they explicitly opt in. Their local values remain stored as fallback values. Block appearance overrides continue to apply.

Select **Review theme publication** to save the theme draft and list affected published pages. **Preview with theme** renders the selected page's published body and any published shared sections against the proposed theme. Local-only regions retain their own theme. To include the host layout and saved page drafts, use [full-page draft preview](PREVIEW.md). Page drafts and unpublished sections are excluded from the impact calculation.

Confirm publication to make the theme available to opted-in documents. A shared header or footer can inherit independently of its page body. Shared sections and the global theme are site-wide, across locales; menu resolution follows EmDash's request locale and fallback rules.

## Roll back

Open **Theme revision history**, choose a saved theme revision and select **Restore theme to draft**. Review and publish it to roll back the live theme. Restoring alone never changes the live theme. **Review unpublish** removes the global theme from public use; each document falls back to its saved local values. The theme draft and history remain available.

Theme writes use EmDash content handlers, publication permissions and policy hooks. Revision fences reject stale saves and restores. Headers, footers, page documents, private drafts and URL claims are not rewritten when the theme changes.

## Host and query behavior

`PuckContent` resolves only referenced menus through EmDash's request-cached `getMenu`. A document using local theme values and no Navigation blocks adds no Task 19 database reads. An inherited theme requires its plugin mapping and published content reads; a request-scoped WeakMap on `globalThis` shares that result across page, header and footer renders. Resolved menu items and theme values are React runtime context, never persisted into Puck block props.

The admin impact review scans live page rows in batches of 100, keeping at most 51 affected rows for each response. It intentionally covers all locales because the global theme is site-wide. Public renderers never perform this scan.

For isolated acceptance tests, the demo accepts `PUCK_TEST_DATABASE` only with `PUCK_NATIVE_TESTS=1`. Point this at a SQLite backup copy. The suite edits shared entries and must not run against an author's database. Normal demo startup continues to use `demos/simple/data.db`.
