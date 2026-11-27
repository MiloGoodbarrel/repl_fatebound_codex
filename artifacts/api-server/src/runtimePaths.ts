import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

// Both src/index.ts and dist/index.mjs are one directory below the artifact.
// Resolve support files independently of the workflow's working directory.
export const apiRoot = fileURLToPath(new URL("../", import.meta.url));
export const serverData = path.join(apiRoot, "src/data");
export const migrationDirectory = path.resolve(apiRoot, "../../scripts/migrations");
export const validationWorker = path.join(apiRoot, "src/modules/validate-worker.mjs");
export const pdfRendererRoot = path.dirname(createRequire(import.meta.url).resolve("pdfjs-dist/package.json"));
