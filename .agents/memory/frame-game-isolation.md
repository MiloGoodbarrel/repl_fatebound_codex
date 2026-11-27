---
name: Frame Game isolation
description: Product and catalog boundaries for the standalone public film-picker game.
---

Frame Game is a different product from Fatebound Codex, despite sharing its domain. Keep it anonymous and browser-only, with its own branding and state, and never add toolkit navigation links or reuse toolkit auth, private APIs, styling, or account data.

**Why:** The user explicitly required an independent party game without altering or weakening the existing D&D toolkit.

**How to apply:** Keep future game work isolated to its artifact and namespaced routes. Treat public game access as document routing, never an authentication exception.

The supplied film catalog is authoritative even when it includes future releases, live-action films, unusual studio assignments, or dates that differ from external sources.

**Why:** The user explicitly prohibited silently correcting, adding, omitting, recategorizing, or changing supplied titles and dates.

**How to apply:** Do not refresh the catalog from external movie sources. Ask for explicit catalog changes instead.
