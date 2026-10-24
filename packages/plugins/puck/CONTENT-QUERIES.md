# Display published content

Add **Published content** to a page or visual field to show a bounded list of published EmDash entries. Choose a source, an entry limit from 1 to 12, newest or oldest publication order, and a list or grid layout. The optional heading and empty-state text belong to the block.

The host registers the available sources. Installing the plugin does not expose every collection. A source fixes its collection, locale, public route prefix and public text fields. Editors can choose among these sources but cannot supply arbitrary filters or field names.

## Register a source

Create a native plugin module:

```ts title="src/puck/plugin.ts"
import { createPlugin as createPuckPlugin } from "@emdash-cms/plugin-puck";

export function createPlugin() {
	return createPuckPlugin({
		querySources: [
			{
				id: "posts",
				label: "Blog posts",
				collection: "posts",
				locale: "en",
				pathPrefix: "/posts/",
				titleField: "title",
				summaryField: "excerpt",
			},
		],
	});
}
```

Pass that module as the plugin descriptor's `entrypoint` in the host's Astro configuration:

```ts
import { fileURLToPath } from "node:url";
import { puckPlugin } from "@emdash-cms/plugin-puck";

const visualPages = puckPlugin({
	entrypoint: fileURLToPath(new URL("./src/puck/plugin.ts", import.meta.url)).replaceAll("\\", "/"),
});
```

Add `visualPages` to the EmDash integration's `plugins` array. Keep existing extension registration in the same native module when using a component pack. The simple demo registers its English Posts source this way.

Only configure fields and collections intended for public display. Responses contain entry IDs, the selected title and optional summary, and a URL. They exclude other entry fields. Titles and summaries render as plain text. Each source has an explicit locale; register another source for another locale.

`pathPrefix` must be a local path starting and ending with `/`. The renderer appends the URL-encoded entry slug. The host must supply a matching route. This contract does not infer custom visual-page paths, locale routing or per-entry canonical URLs. Use it for collections with a stable prefix-and-slug route, such as the demo's Posts.

## Publication and refresh

Both editor previews and public rendering query published, non-trashed entries through EmDash. An unpublished draft never appears. Draft changes to a published entry remain hidden until that entry is published again. Unpublishing removes it from subsequent results. The editor's **Refresh published content and site data** button reloads the results.

Saved documents contain query settings, not result snapshots. Changing the source's published entries changes the list without republishing the page containing it. Imported documents retain source IDs; the destination host must register those sources. An unavailable source shows an editor notice and renders the configured empty state publicly.

The existing `PuckContent` and `PuckFieldContent` Astro renderers supply results. A direct React `Renderer` consumer must supply the corresponding runtime context; it does not query EmDash itself.

## Query and cache limits

Each document permits at most five distinct queries, and each query returns at most 12 entries. Identical queries share a result within an Astro request. The combined request also admits at most five distinct queries across rendered documents; additional queries render unavailable. Pages without this block perform no content-query lookup.

In a host entry route, call `protectContentQueries(Astro, entry.data.visual)` in page frontmatter after applying the entry cache hint and before rendering. The helper sets `Cache-Control: no-store` and disables Astro route caching only when that field contains queries. Child components cannot set the page response headers. Built-in standalone Visual Page routes already disable caching. Hosts must also avoid caching those responses in an external CDN. Other theme and media lookup behavior is unchanged. This block does not provide pagination, arbitrary search, related-content inference or filtering by taxonomy.
