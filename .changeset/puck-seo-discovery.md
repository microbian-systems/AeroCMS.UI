---
"emdash": minor
"@emdash-cms/plugin-puck": minor
---

Add SEO title, canonical URL, social image and noindex controls to visual pages. Draft metadata stays private until publication, and authenticated previews remain excluded from indexing. Administrators can enable visual-page text search from the Visual Pages list.

Public search and suggestions now omit noindex content and return an optional safe canonical `url`. LiveSearch uses this URL when available. Collection sitemaps honor same-origin canonical overrides and omit offsite canonical destinations. Server integrations can pass optional `seo` values to `handleContentPublish` to update metadata after the publication revision check, within the existing transaction.
