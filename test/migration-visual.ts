import { chromium, expect } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const phase = process.argv[2];
if (phase !== "before" && phase !== "after") throw new Error("Choose before or after");
const directory = path.resolve("generated-artifacts/migration");
await mkdir(directory, { recursive: true });
const browser = await chromium.launch({ executablePath: "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
const results: { name: string; differentPixels: number; totalPixels: number }[] = [];
try {
  for (const width of [1440, 390]) {
    for (const route of (process.argv.length > 3 ? process.argv.slice(3) : ["/", "/sign-in", "/sign-up", "/dev", "/dev/loot", "/dev/tables", "/dev/initiative", "/dev/sessions", "/dev/settings"])) {
      const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 1000 }, reducedMotion: "reduce" });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(`http://localhost:80${route}`);
      if (route === "/dev/initiative") {
        await page.getByRole("dialog").getByLabel("D&D 5e (2014)", { exact: true }).click();
        await page.getByRole("button", { name: "Start Combat Setup", exact: true }).click();
      }
      if (route === "/") await expect(page.getByRole("heading", { name: /Every world deserves/i })).toBeVisible();
      else if (route.startsWith("/sign-")) await expect(page.getByRole("button", { name: /Continue with Google/i })).toBeVisible();
      else await expect(page.getByRole("navigation", { name: "Campaign tools" })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      // Let persisted local-only demo queries render before comparing.
      await page.waitForTimeout(1000);
      const name = `${route.replace(/\W+/g, "-") || "landing"}-${width}`;
      const screenshot = await page.screenshot({ animations: "disabled" });
      await writeFile(path.join(directory, `${phase}${name}.png`), screenshot);
      if (phase === "after") {
        const before = await readFile(path.join(directory, `before${name}.png`));
        const comparison = await page.evaluate(async ({ before, after }) => {
          const decoded: ImageData[] = [];
          for (const encoded of [before, after]) {
            const image = new Image(); image.src = `data:image/png;base64,${encoded}`; await image.decode();
            const canvas = document.createElement("canvas"); canvas.width = image.width; canvas.height = image.height;
            const ctx = canvas.getContext("2d")!; ctx.drawImage(image, 0, 0);
            decoded.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
          }
          const [a, b] = decoded;
          if (a.width !== b.width || a.height !== b.height) throw new Error("Screenshot dimensions changed");
          let differentPixels = 0;
          for (let i = 0; i < a.data.length; i += 4)
            if (Math.abs(a.data[i] - b.data[i]) > 8 || Math.abs(a.data[i + 1] - b.data[i + 1]) > 8 || Math.abs(a.data[i + 2] - b.data[i + 2]) > 8) differentPixels++;
          return { differentPixels, totalPixels: a.width * a.height };
        }, { before: before.toString("base64"), after: screenshot.toString("base64") });
        results.push({ name, ...comparison });
        console.log(`${name}: ${comparison.differentPixels} changed pixels`);
        expect(comparison.differentPixels / comparison.totalPixels).toBeLessThan(0.002);
      } else console.log(`Captured original ${name}`);
      expect(errors).toEqual([]);
      await context.close();
    }
  }
  if (phase === "after") await writeFile(path.join(directory, "visual-comparison.json"), JSON.stringify(results, null, 2));
} finally { await browser.close(); }
