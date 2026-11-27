import express from "express";
import path from "node:path";

const app = express();
app.disable("x-powered-by");
app.use("/dev", (_req, res, next) => {
  res.set({ "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" });
  next();
});
const publicRoot = path.join(import.meta.dirname, "dist/public");
app.use(express.static(publicRoot, { dotfiles: "deny" }));
app.get("*", (_req, res) => res.sendFile(path.join(publicRoot, "index.html")));
if (!process.env.PORT) throw new Error("PORT must be set");
app.listen(Number(process.env.PORT), "0.0.0.0");
