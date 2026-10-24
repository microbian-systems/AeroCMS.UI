---
"@emdash-cms/admin": minor
"@emdash-cms/plugin-puck": minor
---

Adds per-field editing profiles for native Puck JSON fields. In Content Types, choose a Puck field editor and enable a profile to restrict blocks and shared style overrides, or default new values to the published global theme. Save, publish and schedule operations enforce the profile while preserving existing entries and revisions. Fields without profiles retain their existing behavior.

Native plugin admin modules can export `fieldSettings` to provide configuration controls in the field editor. Native field widgets also receive the host's read-only state.
