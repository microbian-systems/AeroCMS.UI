---
"@emdash-cms/plugin-puck": patch
---

Fixes the `document`, `fields` and `extensions` exports so native Node tools can load them from an installed package. These exports now include compiled JavaScript and declarations. Prebundles the nested sanitizer and editor dependencies so an installed plugin can hydrate in Astro development mode. Includes the linked setup and acceptance guides in the package.
