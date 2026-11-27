import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { validateModule } from "../server/modules/validate";
import { pdfRendererRoot, validationWorker, serverData, migrationDirectory } from "../server/runtimePaths";
import { pdf } from "./document-fixtures";

test("relocated support files resolve independently of the working directory", () => {
  assert.ok(existsSync(validationWorker));
  for (const directory of ["cmaps", "standard_fonts", "wasm"])
    assert.ok(existsSync(path.join(pdfRendererRoot, directory)));
  assert.ok(existsSync(path.join(serverData, "5e_loot.csv")));
  assert.ok(existsSync(path.join(serverData, "bestiary/grim_hollow_lore.json")));
  assert.ok(existsSync(path.join(migrationDirectory, "20261112-campaign-modules.sql")));
});

test("relocated isolated PDF worker accepts synthetic PDFs and rejects non-PDFs", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "migration-pdf-"));
  try {
    const valid = path.join(directory, "synthetic.pdf");
    const invalid = path.join(directory, "invalid.pdf");
    await writeFile(valid, pdf("Synthetic migration fixture, not campaign content."));
    await writeFile(invalid, "not a PDF");
    await validateModule(valid, new AbortController().signal);
    await assert.rejects(validateModule(invalid, new AbortController().signal), /Could not read this PDF/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
