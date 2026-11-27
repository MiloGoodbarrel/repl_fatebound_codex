import { build } from "esbuild";
import { rm } from "node:fs/promises";
import path from "node:path";

const root = import.meta.dirname;
await rm(path.join(root, "dist"), { recursive: true, force: true });
await build({
  entryPoints: [path.join(root, "src/index.ts")],
  outfile: path.join(root, "dist/index.mjs"),
  platform: "node",
  format: "esm",
  bundle: true,
  sourcemap: true,
  tsconfig: path.join(root, "tsconfig.json"),
  // Keep dependency-relative resources (PDF fonts/worker dependencies) intact.
  // Bundle only our workspace code, not third-party packages.
  plugins: [{
    name: "preserve-package-resources",
    setup(builder) {
      builder.onResolve({ filter: /^@workspace\/db$/ }, () => ({
        path: path.resolve(root, "../../lib/db/src/index.ts"),
      }));
      builder.onResolve({ filter: /^@workspace\/fatebound-shared\/(.+)$/ }, args => ({
        path: path.resolve(root, "../../lib/fatebound-shared/src", args.path.split("/").at(-1) + ".ts"),
      }));
      builder.onResolve({ filter: /^[^./]/ }, args => {
        if (args.path.startsWith("@shared/") || args.path.startsWith("@workspace/")) return;
        return { path: args.path, external: true };
      });
    },
  }],
});
