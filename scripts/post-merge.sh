#!/usr/bin/env bash
set -euo pipefail

# Preserve the original additive journal migrations; never reconcile/drop
# campaign tables during this structural move.
pnpm install --frozen-lockfile
pnpm exec tsx scripts/migrate-journal.ts
PORT=25846 BASE_PATH=/ pnpm --filter @workspace/fatebound-codex run build
pnpm --filter @workspace/api-server run build
