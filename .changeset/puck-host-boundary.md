---
"@emdash-cms/plugin-puck": patch
---

Removes the Puck plugin's dependency on additional EmDash route-error and revision-encoder exports. Page administration retains revision checks, and structured route errors remain recognizable across development module instances. The complete plugin still requires the coordinated EmDash core and admin build for publication-time SEO, revision-checked deletion, native field context and discovery integration; stock EmDash 1.3.1 is not a supported full-feature installation.

Fixes a fresh-host publication bug by provisioning the routing field before the first content write. Publishing the first page at an explicit root path now keeps that path in the live content when EmDash caches schema metadata during the request.
