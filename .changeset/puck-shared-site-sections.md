---
"@emdash-cms/plugin-puck": minor
---

Adds shared header and footer editors with private drafts, EmDash publication policies, affected-page review and revision restore. Visual pages can opt into the shared layout or a blank canvas; existing pages retain their host layout and URLs.

Custom Astro hosts should honor the published page's `shell` value and use `getSharedSiteSections` to render the published header and footer outside the page content. The simple demo and default plugin route support shared sections. See the shared-sections guide for host integration and publication behavior.
