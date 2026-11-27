import { pool } from "../db";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { migrationDirectory } from "../runtimePaths";

// Additive and safe to run on each deployment. Never infer ownership from a first login.
export async function migrateAccounts() {
  const journalSql = await readFile(path.join(migrationDirectory, "20261026-journal.sql"), "utf8");
  const summarySql = await readFile(path.join(migrationDirectory, "20261029-session-summaries.sql"), "utf8");
  const pdfImportSql = await readFile(path.join(migrationDirectory, "20261112-pdf-import-receipts.sql"), "utf8");
  const cx = await pool.connect();
  try {
    await cx.query("BEGIN");
    await cx.query("SELECT pg_advisory_xact_lock(253148311)");
    await cx.query(`
    CREATE TABLE IF NOT EXISTS app_accounts (
      user_id text PRIMARY KEY,
      is_admin boolean NOT NULL DEFAULT false
    );
    CREATE TABLE IF NOT EXISTS app_setup (
      key text PRIMARY KEY,
      completed_at timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE app_accounts ADD COLUMN IF NOT EXISTS appearance jsonb;
    ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS owner_user_id text;
    ALTER TABLE homebrew_items ADD COLUMN IF NOT EXISTS owner_user_id text;
    ALTER TABLE campaign_items ADD COLUMN IF NOT EXISTS source text;
    CREATE INDEX IF NOT EXISTS campaigns_owner_idx ON campaigns(owner_user_id);
    CREATE INDEX IF NOT EXISTS homebrew_owner_idx ON homebrew_items(owner_user_id);
    `);
    await cx.query(journalSql.replace(/^\s*BEGIN;/, "").replace(/COMMIT;\s*$/, ""));
    await cx.query(summarySql.replace(/^\s*BEGIN;/, "").replace(/COMMIT;\s*$/, ""));
    await cx.query(pdfImportSql);
    await cx.query("COMMIT");
  } catch (e) {
    await cx.query("ROLLBACK"); throw e;
  } finally { cx.release(); }
}
