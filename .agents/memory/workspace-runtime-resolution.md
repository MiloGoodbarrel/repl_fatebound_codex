---
name: Workspace runtime resolution
description: Working-directory and dependency-resolution differences between development and compiled artifact services.
---

Use package-scoped pnpm scripts for artifact commands that must work from both
the workspace root and an artifact directory.

**Why:** Managed development commands can execute from the artifact directory.
Repository-relative executable paths can therefore duplicate the artifact path.
Do not infer a command's working directory from the terminal's directory.

**How to apply:** Keep the relative executable path inside the package's script;
invoke it with `pnpm --filter` when configuring a service or workspace utility.

Test compiled servers as well as source-based development servers when bundling
workspace libraries but externalizing third-party dependencies.

**Why:** Development resolves a shared library's dependencies beside its source.
After bundling, those external imports resolve beside the server output instead.
A dependency available to a library can consequently be missing at server startup.

**How to apply:** Declare those runtime dependencies in the server package and
verify local production startup through the managed service, without publishing.
