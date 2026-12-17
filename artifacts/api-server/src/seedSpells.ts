import fs from "node:fs";
import path from "node:path";
import { count } from "drizzle-orm";
import { spells5e, type InsertSpell5e } from "@shared/schema";
import { db } from "./db";
import { serverData } from "./runtimePaths";

export async function seedSpellsTable(force = false): Promise<{ inserted: number; skipped: boolean }> {
  const jsonPath = path.join(serverData, "spells_5e.json");
  if (!fs.existsSync(jsonPath)) {
    console.warn(`[seed] No spells file found at ${jsonPath}`);
    return { inserted: 0, skipped: true };
  }

  if (!force) {
    const [{ value }] = await db.select({ value: count() }).from(spells5e);
    if (Number(value) > 0) {
      console.log(`[seed] spells_5e already has ${value} rows — skipping auto-seed.`);
      return { inserted: 0, skipped: true };
    }
  } else {
    await db.delete(spells5e);
    console.log("[seed] Cleared existing spells_5e rows.");
  }

  const raw = JSON.parse(fs.readFileSync(jsonPath, "utf-8")) as InsertSpell5e[];
  const BATCH = 100;
  let inserted = 0;
  for (let i = 0; i < raw.length; i += BATCH) {
    const slice = raw.slice(i, i + BATCH);
    await db.insert(spells5e).values(slice).onConflictDoNothing({ target: spells5e.slug });
    inserted += slice.length;
  }

  console.log(`[seed] Imported ${inserted} spells from spells_5e.json`);
  return { inserted, skipped: false };
}
