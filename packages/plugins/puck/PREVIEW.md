# Preview a saved draft in the site layout

Full-page preview requires a signed-in account with visual-page editing permission and an active Puck plugin. Open a visual page, save the draft, then select **Open full-page draft preview**. Resolve save conflicts before opening it. The preview opens in a separate tab, leaving native Puck history available in the editor.

The preview renders the latest saved page draft with its selected host layout, shared header/footer or blank canvas. A banner identifies the page as a saved draft preview. The existing **Preview draft** button continues to switch the Puck canvas into interactive mode for unsaved work.

By default, the full-page preview uses published shared sections and the published global theme. Select **Include saved header, footer and theme drafts** to compose the page with those saved drafts instead. A shared section that has never been saved remains absent. Each document still controls whether it inherits the global theme; local themes and block overrides continue to apply. EmDash menus always use their current items because menus have no separate Puck draft.

Opening or refreshing a preview does not save a revision, publish content, reserve an address or change redirects. Refreshing reads the latest saved drafts; the URL is not a frozen revision snapshot. Navigation links use their ordinary destinations and do not carry preview access to other pages. Interactive forms and embeds retain their normal host behavior.

## Configure a custom host layout

The integration mounts `/_emdash/puck-preview/[id]`. It uses stable page IDs, so an unpublished draft path does not need a public route. Existing public routes and legacy URLs remain unchanged.

The default preview uses the plugin's default HTML shell. A host with a custom public `pageEntrypoint` also supplies `previewEntrypoint` to render its actual layout. The simple demo shares `src/puck/PageShell.astro` between its public and preview entrypoints:

```js title="astro.config.mjs"
import { fileURLToPath } from "node:url";
import { puckIntegration } from "@emdash-cms/plugin-puck/integration";

puckIntegration({
  pageEntrypoint: fileURLToPath(new URL("./src/puck/VisualRoute.astro", import.meta.url)),
  previewEntrypoint: fileURLToPath(new URL("./src/puck/PreviewRoute.astro", import.meta.url)),
});
```

In the preview entrypoint, call `resolveVisualPreview(Astro, extensions)` from `@emdash-cms/plugin-puck/astro`, using the same component extensions as the editor. If it returns a `Response`, return it immediately. Otherwise pass its `page`, `sections` and `theme` into the host shell. Pass the theme override to every `PuckContent` instance and render `PreviewNotice` to identify the selected composition. The demo shows this complete wiring.

## Privacy and caching

The resolver checks the same activation and `content:edit_any` permission boundary as native page editing. It supports GET and HEAD; unavailable or trashed pages are rejected. Every resolver response uses private, no-store cache headers, `Vary: Cookie`, a no-referrer policy and a noindex/nofollow/noarchive robots header. The supplied preview shells also include a robots meta tag. The resolver opts out of Astro route caching, and EmDash middleware keeps authenticated or private responses out of the shared route cache after the layout renders.

Preview links require the recipient's own authorized session. Anonymous share tokens are not included in this batch. Previewing adds reads only to the authenticated preview route; public renders gain no additional database queries.
