---
"@emdash-cms/plugin-puck": minor
---

Adds opt-in `routing.sharedPages` so native Puck pages can share `/pages/` with standard EmDash pages. Configure the host's standard page route to fall back to the Puck resolver, delegate that route, then select **Set up shared /pages/ addresses** in Visual Pages as an administrator.

Setup moves legacy live and draft addresses independently, preserves content and revision history, and rejects occupied destinations. Explicit root addresses remain unchanged. New editor-created pages default to `/pages/<slug>`. See the package routing guide for host dispatch, address conflicts and the demo's development-only choice to render old URLs without redirects. SQLite is verified; D1 and PostgreSQL acceptance remains separate.
