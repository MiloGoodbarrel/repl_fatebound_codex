# Fatebound Codex structural migration verification

## Scope

The existing app was moved, not redesigned. Its frontend owns `/` in
`artifacts/fatebound-codex`; its original Express 4 backend is in
`artifacts/api-server`. Shared source contracts live in `lib/fatebound-shared`.
The existing PostgreSQL connection is retained through `lib/db`.

Root compatibility symlinks retain `client`, `server`, and `shared` paths for
tests, utilities and parallel session-planner development. Sessions/journal
feature code was copied unchanged; this migration adds no planner features.

The large legacy API and existing custom fetch/query layer were retained.
They were not rewritten into generated hooks. No database schema push or
replacement was performed. The original additive journal setup and guarded
startup routines were retained.

## Evidence

- Captured the original frontend from `.migration-backup` before switching to
  the relocated frontend, with the same original UI dependency versions.
- Compared nine screens at 1440×1000 and 390×844: public landing, sign-in,
  sign-up, demo campaigns, loot, roll tables, initiative, sessions and settings.
  **All 18 comparisons had zero changed pixels**, including the compiled
  frontend served in local production mode.
- Ran the existing regression suite with public-demo and account-browser tests
  enabled: **121 passed, 18 opt-in tests skipped, zero failures**.
- Added and ran two migration-specific resource/worker tests: **both passed**.
  The actual relocated isolated child process accepted a synthetic PDF and
  rejected invalid bytes.
- Ran the existing real-account module regression using normal browser
  password sign-in and disposable development accounts: **three checks passed,
  one storage-dependent check skipped**. Ownership boundaries, cross-account
  denial, same-origin writes, empty drawer, rejected PDFs and explicit missing
  storage rollback were exercised. Synthetic accounts and records were removed.
- Ran the compiled app locally through the managed services, without deploying.
  Public/demo/auth-browser smoke checks and worker/resource tests passed.
- HTTP checks returned 200 for the health route, shared stock catalog, PDF CMaps,
  fonts and WASM, and 401 for anonymous private campaign requests.
- `/dev` retained `Cache-Control: no-store` and `X-Robots-Tag: noindex, nofollow`
  in both development and local production serving.
- Compared content-free row counts and fingerprints for all **28 existing
  database tables** before startup and after authenticated fixture cleanup:
  **no differences**.
- The complete post-merge install, original additive journal setup and both
  artifact builds completed successfully.
- Clerk proxy code, same-origin/account policy, ownership rules, UI source,
  typography, CSS and navigation were retained. Frontend source changes are
  limited to remapping four relative shared imports in two demo helper files.

Visual evidence and content-free database fingerprints are under the ignored
`generated-artifacts/migration/` directory. They are development evidence, not
application assets or a database backup.

## Deliberate limitations and handoff

- The known missing default App Storage bucket remains unchanged. Valid private
  module uploads still fail explicitly with the original 503 storage error.
  Upload-backed reader/range/reload behavior could not be exercised end-to-end
  without that bucket. No substitute storage or fake successful upload was added.
- No private source PDFs or campaign uploads are served or checked into Git.
  Source archives, private attached assets and test outputs are excluded from
  the application image. Only the original public renderer support resources
  are exposed under `/pdf-assets`.
- Strict typecheck cleanup is outside this migration. Existing legacy type
  patterns were not refactored.
- No domain or authentication-provider settings were changed and nothing was
  published. The existing site remains Fatebound Codex at fateboundcodex.com.
- **Frame Game was not built. The user must verify parity before that separate
  task starts.**
