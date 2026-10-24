---
"@emdash-cms/plugin-puck": minor
---

Adds editable page addresses with stable EmDash IDs, private draft path changes and 301 redirects from previous published addresses. Existing slugs and URLs remain usable; publishing an address change preserves revision history and respects EmDash publication policies.

Hosts can opt into root and nested URLs with `puckIntegration({ routing: { basePath: "" } })`. Existing Astro routes remain protected. Custom public routes should use `resolveVisualPath` to return redirects, and custom API entrypoints should pass the host routing policy to `createPuckApi`. The default mount remains `/visual`.
