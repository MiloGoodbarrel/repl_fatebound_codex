import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

// No SPA wildcard: this unrelated product owns one document and its own assets.
export function createHandler(root = fileURLToPath(new URL("./dist/public/", import.meta.url))) {
  return async (req, res) => {
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, "http://local").pathname); }
    catch { res.writeHead(400).end(); return; }
    if (!["GET", "HEAD"].includes(req.method)) { res.writeHead(405).end(); return; }
    const document = pathname === "/frame-game" || pathname === "/frame-game/";
    const asset = /^\/frame-game\/(?:assets\/[a-zA-Z0-9_.-]+|favicon\.svg)$/.test(pathname);
    if (!document && !asset) { res.writeHead(404).end("Not found"); return; }
    const file = document ? "index.html" : pathname.slice("/frame-game/".length);
    try {
      const data = await readFile(path.join(root, file));
      const type = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml" }[path.extname(file)] ?? "application/octet-stream";
      res.writeHead(200, { "Content-Type": type, "X-Content-Type-Options": "nosniff", "Cache-Control": document ? "no-cache" : "public, max-age=3600" });
      res.end(req.method === "HEAD" ? undefined : data);
    } catch { res.writeHead(404).end("Not found"); }
  };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.env.PORT) throw new Error("PORT must be set");
  createServer(createHandler()).listen(Number(process.env.PORT), "0.0.0.0");
}
