# Page and blog routing changes

Status: updated 2026-10-24. The immediate decision is to share `/pages/<slug>` between standard pages and Puck pages. The demo opts into shared routing and provides an administrator setup action to move legacy `/visual/` addresses. Explicit root addresses remain supported and unchanged. See the [routing guide](../packages/plugins/puck/ROUTING.md).

The project is not in production, so this migration does not add 301 redirects. Legacy visual paths continue rendering in the demo; generated canonical addresses use `/pages/`. Standard pages stay at `/pages/<slug>` and blog posts stay at `/posts/<slug>`. The root-level mappings below remain a possible later direction, not the current cutover target. Reassess redirect requirements before changing addresses on a production site.

## Earlier root-level direction (deferred)

Serve core pages at the site root, regardless of whether they use the standard EmDash editor or the Puck visual editor. Remove the generic `/pages/` and `/visual/` prefixes from their canonical public URLs.

Examples of the intended mapping:

| Content | Current route | Desired route |
| --- | --- | --- |
| Standard About page | `/pages/about` | `/about` |
| Visual Pricing page | `/visual/pricing` | `/pricing` |
| Existing visual Test page | `/visual/test` | `/test` |
| Blog post | `/posts/<slug>` in the simple demo | Decide during routing design; `/blog/<slug>` is a candidate |

Review blog routing in the same phase. A meaningful grouping such as `/blog/` can remain part of the design; removing generic page prefixes does not imply putting every post at the root. Confirm the blog index, post, archive and pagination patterns before implementation.

## Motivation

The requested direction favors readable, shareable URLs for About, Pricing, Contact and other core pages. Public addresses should reflect the site's content hierarchy rather than the editor used to author a page. Meaningful sections such as `/services/` can still express that hierarchy.

Record this as an information-architecture and usability preference, without promising a ranking improvement or treating fewer URL segments as proof of higher crawl priority. Include SEO continuity in the migration: stable destinations, redirects, canonical URLs and updated discovery links.

## Requirements for a future production root-level migration

- Define one public-path policy for standard pages, visual pages and posts. Use it for route resolution and every generated link, including admin View/Copy URL actions and preview links.
- Resolve collisions before migration. A standard page and a visual page cannot both own `/about`. Reserve existing application routes, including `/_emdash/`, search, media/assets, feeds and the chosen blog namespace. Reject conflicts with an actionable editor message rather than silently choosing one page.
- Decide homepage assignment, nested paths, locale prefixes, trailing slashes and case normalization. Apply the same rules to validation, lookup and link generation.
- Preserve content IDs, slugs where possible, drafts, published snapshots and revision history. A route change must not publish a draft or change which snapshot visitors see.
- Inventory existing public URLs and create an explicit old-to-new mapping. Keep permanent 301 redirects from published `/pages/<slug>` and `/visual/<slug>` URLs, and from any changed post URLs. Avoid redirect chains and loops; retain old-path reservations so another page cannot take over an inbound link.
- Update canonical metadata, sitemaps, feeds, navigation, search results and managed internal links together. Identify stored content links that need rewriting or can continue through redirects.
- Back up the database and route mapping before cutover. Document rollback behavior and verify cache invalidation when publishing, unpublishing or changing a path.

## Acceptance criteria

1. Standard and visual pages resolve at their intended root-level URLs with the correct published content.
2. Old published URLs redirect once to the corresponding canonical URL; unknown routes still return 404.
3. Drafts remain private, previews remain authorized, and existing content and revision history remain intact.
4. Duplicate paths and reserved-route conflicts are detected before publication or migration.
5. Blog indexes, posts, archives and pagination follow the agreed pattern, with working redirects for changed URLs.
6. Admin links, canonical metadata, sitemaps, feeds and navigation agree with the public router.
7. Verify both editor types and the existing Test page in logged-in Chrome, then verify anonymous access and the intended deployment runtime.

Implementation starting points: the simple demo's `src/pages/pages/[slug].astro`, `src/pages/visual/[slug].astro` and `src/pages/posts/` routes; the Puck plugin's `src/core/public-url.ts`; and the [Puck routing contract](../packages/plugins/puck/README.md). Keep the current URL-preservation guarantees until this migration is deliberately implemented.
