---
"emdash": minor
"@emdash-cms/plugin-puck": minor
---

Adds search, status filters, duplication, trash recovery and shared-resource indicators to Visual Pages. Copies and restored pages start as private drafts. Existing pages, SEO, shared resources and routes remain in place.

Administrators can permanently delete a trashed visual page after confirming its slug. Deletion removes its content history and SEO while retaining media, shared resources and URL reservations. Existing admin-only trash permissions remain unchanged. The native permanent-deletion handler now accepts an optional revision precondition to reject stale deletion requests.
