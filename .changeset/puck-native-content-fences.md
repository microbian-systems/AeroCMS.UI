---
"emdash": patch
---

Allow native content adapters to pass `{ _rev }` to `handleContentDelete`. A stale revision returns a conflict without moving the newer entry to trash. Successful soft deletion advances the content revision, so a token from before deletion cannot be reused afterward. Existing callers can omit the option.

Apply revision preconditions to permanent deletion as well, so a stale request cannot remove a newer trashed entry.
