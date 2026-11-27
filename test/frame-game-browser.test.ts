import test from "node:test";
import assert from "node:assert/strict";
import { chromium, firefox, webkit, expect, type BrowserContext, type Page } from "@playwright/test";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { films, studios } from "../artifacts/frame-game/src/catalog";
import { initialState, STORAGE_KEY, type GameState } from "../artifacts/frame-game/src/model";

// Optional engines use Playwright's own executable lookup (including
// PLAYWRIGHT_BROWSERS_PATH). Missing binaries are skips; launch failures are not.
const engines = [chromium, firefox, webkit];
const chromiumSystemPath = "/repl/tools/bin/chromium";

async function assertReadableLayout(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  for (const selector of [".fg-title", ".fg-film", ".fg-pick", ".fg-tile-name", ".fg-htitle"]) {
    const elements = page.locator(selector);
    for (const element of await elements.all()) {
      const layout = await element.evaluate(el => {
        const rect = el.getBoundingClientRect();
        return {
          left: rect.left, right: rect.right, width: rect.width, height: rect.height,
          viewport: innerWidth, clipped: el.scrollWidth > el.clientWidth && el.clientWidth > 0,
        };
      });
      assert.ok(layout.width > 0 && layout.height > 0, `${selector} has readable dimensions`);
      assert.ok(layout.left >= 0 && layout.right <= layout.viewport, `${selector} stays in the viewport`);
      assert.equal(layout.clipped, false, `${selector} text is not clipped`);
    }
  }
  await expect(page.locator(".fg-title")).toHaveCSS("font-family", /Fraunces.*Georgia.*serif/);
  await expect(page.locator("body")).toHaveCSS("font-family", /Inter.*system-ui/);
}

for (const engine of engines) {
const executablePath = engine === chromium && existsSync(chromiumSystemPath)
  ? chromiumSystemPath : engine.executablePath();
test(`anonymous Frame Game (${engine.name()}): animation, keyboard, touch, fonts, storage and boundaries`, {
  skip: process.env.FRAME_GAME_BROWSER_TEST !== "1" ? "Set FRAME_GAME_BROWSER_TEST=1 to run"
    : !existsSync(executablePath) ? `${engine.name()} binary not installed: ${executablePath}` : false,
  timeout: 180000,
}, async () => {
  const origin = process.env.FRAME_GAME_ORIGIN ?? "http://localhost:80";
  const browser = await engine.launch({executablePath, ...(engine === chromium ? {args:["--no-sandbox"]} : {})});
  await mkdir("generated-artifacts/frame-game",{recursive:true});
  try {
    const context = await browser.newContext({viewport:{width:1280,height:1000}});
    const errors:string[] = [], forbidden:string[] = [], badResponses:string[] = [];
    const monitor = (target: BrowserContext) => {
      target.on("page", p => p.on("pageerror", e => errors.push(e.message)));
      target.on("request", req => {
        const url = new URL(req.url());
        if (/clerk/i.test(req.url()) || url.pathname.startsWith("/api/") || url.pathname.startsWith("/demo-library")) forbidden.push(req.url());
      });
      target.on("response", res => { if(res.status()>=400)badResponses.push(`${res.status()} ${res.url()}`); });
    };
    monitor(context);
    const page = await context.newPage();
    await context.addInitScript(() => {
      // Fail on toolkit-key reads or writes, not merely accidental mutations.
      const get=Storage.prototype.getItem, set=Storage.prototype.setItem, remove=Storage.prototype.removeItem;
      Storage.prototype.getItem=function(key){if(!key.startsWith("frame-game:"))throw Error(`Unexpected storage access: ${key}`);return get.call(this,key);};
      Storage.prototype.setItem=function(key,value){if(!key.startsWith("frame-game:"))throw Error(`Unexpected storage access: ${key}`);return set.call(this,key,value);};
      Storage.prototype.removeItem=function(key){if(!key.startsWith("frame-game:"))throw Error(`Unexpected storage access: ${key}`);return remove.call(this,key);};
    });
    const snapshot=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)!) as GameState,STORAGE_KEY);
    const seed=async(state:GameState)=>{
      await page.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key:STORAGE_KEY,state});
      await page.reload();
      await expect(page.getByTestId("button-pick")).toBeVisible();
    };
    await page.goto(`${origin}/frame-game`);
    await expect(page).toHaveTitle("Frame Game — Animated Film Picker");
    await expect(page.getByTestId("status-stage")).toHaveText("Ready");
    await expect(page.getByTestId("text-film-title")).toHaveText("Press Pick a Film to start");
    await expect(page.getByTestId("text-film-year")).toBeEmpty();
    await expect(page.getByTestId("text-counter")).toHaveText("273 left of 273 films");
    await expect(page.getByTestId("button-pick")).toHaveText("🎬 Pick a Film");
    await expect(page.getByTestId("text-history-empty")).toHaveText("No films picked yet.");
    await expect(page.getByTestId("checkbox-no-repeats")).toBeChecked();
    await expect(page.locator("nav,a")).toHaveCount(0);
    await page.getByTestId("button-none").click();
    await expect(page.getByTestId("button-pick")).toBeDisabled();
    await expect(page.getByTestId("button-pick")).toHaveText("Pick at least one studio");
    await page.getByTestId("tile-studio-laika").click();
    await expect(page.getByTestId("text-counter")).toHaveText("6 left of 6 films");
    // Control browser time so spin flashes cannot accidentally commit.
    await page.clock.install({time:new Date("2026-01-01T00:00:00Z")});
    await page.clock.pauseAt(new Date("2026-01-01T00:00:01Z"));
    await page.getByTestId("button-pick").click();
    await expect(page.getByTestId("button-pick")).toBeDisabled();
    await page.clock.runFor(700);
    assert.equal((await snapshot()).history.length,0);
    await expect(page.getByTestId("status-stage")).toHaveText("Laika");
    await page.evaluate(()=>window.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true})));
    await page.clock.runFor(699);
    assert.equal((await snapshot()).history.length,0);
    await page.clock.runFor(2);
    assert.equal((await snapshot()).history.length,1);
    const last=await page.getByTestId("text-film-title").innerText();
    await expect(page.getByTestId("text-counter")).toHaveText("5 left of 6 films");
    await page.reload();
    await expect(page.getByTestId("text-film-title")).toHaveText(last);
    assert.equal((await snapshot()).history.length,1);
    // Native control keyboard activation must commit exactly once.
    await page.getByTestId("button-pick").focus();
    await page.keyboard.press("Enter");
    await page.clock.runFor(1401);
    assert.equal((await snapshot()).history.length,2);
    // Cancellation after interim flashes restores the completed stage.
    await page.getByTestId("button-pick").click();
    await page.clock.runFor(500);
    await page.getByTestId("button-none").click();
    await page.clock.runFor(2000);
    assert.equal((await snapshot()).history.length,2);
    await page.getByTestId("button-reset").click();
    await expect(page.getByTestId("status-stage")).toHaveText("Ready");
    await expect(page.getByTestId("text-counter")).toHaveText("0 left of 0 films");
    await page.getByTestId("tile-studio-laika").click();
    await page.getByTestId("button-pick").click();
    await page.clock.runFor(300);
    await page.getByTestId("button-reset").click();
    await page.clock.runFor(2000);
    assert.equal((await snapshot()).history.length,0);
    await expect(page.getByTestId("status-stage")).toHaveText("Ready");
    // Exercise full exhaustion plus selected-only reset with another studio used.
    const other=studios[1].films[0].id;
    await seed({...initialState(),selected:["laika"],used:[other]});
    for(let i=0;i<6;i++){
      await page.getByTestId("button-pick").click();
      await page.clock.runFor(1401);
    }
    let state=await snapshot();
    assert.equal(new Set(state.history).size,6);
    await expect(page.getByTestId("button-pick")).toHaveText("🔄 All used — reshuffle");
    await page.getByTestId("button-pick").click();
    await page.clock.runFor(1401);
    state=await snapshot();
    assert.equal(state.history.length,7);
    assert.equal(state.used.length,2);
    assert.ok(state.used.includes(other));
    const firstOfNewCycle = state.history[0];
    await expect(page.getByTestId("text-counter")).toHaveText("5 left of 6 films");
    await page.reload();
    await expect(page.getByTestId("text-counter")).toHaveText("5 left of 6 films");
    assert.deepEqual(await snapshot(),state);
    await expect(page.getByTestId("text-film-title")).toHaveText(films.find(f=>f.id===firstOfNewCycle)!.title);
    await page.getByTestId("button-pick").click();
    await page.clock.runFor(1401);
    state=await snapshot();
    assert.notEqual(state.history[0],firstOfNewCycle);
    assert.ok(state.used.includes(firstOfNewCycle));
    assert.ok(state.used.includes(other));
    await expect(page.getByTestId("text-counter")).toHaveText("4 left of 6 films");
    // Repeats still become used when no-repeats is switched back on.
    await page.getByTestId("checkbox-no-repeats").uncheck();
    await expect(page.getByTestId("text-counter")).toHaveText("6 left of 6 films");
    await page.getByTestId("button-pick").click();
    await page.clock.runFor(1401);
    await page.getByTestId("checkbox-no-repeats").check();
    assert.ok((await snapshot()).used.length>=2);
    // Safari/WebKit must preserve native disclosure activation for both keys.
    const count=(await snapshot()).history.length;
    // Enter keyboard modality before programmatic focus; focus() alone after
    // mouse input does not activate :focus-visible in all engines.
    await page.keyboard.press("Tab");
    for (const id of ["details-how", "details-catalog"]) {
      const details = page.getByTestId(id);
      await details.locator("summary").focus();
      await expect(details.locator("summary")).toBeFocused();
      await expect(details.locator("summary")).toHaveCSS("outline-style", "solid");
      for (const key of ["Space", "Enter"]) {
        await page.keyboard.press(key);
        await page.clock.runFor(1600);
        await expect(details).toHaveAttribute("open","");
        assert.equal((await snapshot()).history.length,count);
        await page.keyboard.press(key);
        await expect(details).not.toHaveAttribute("open","");
        assert.equal((await snapshot()).history.length,count);
      }
    }
    // A visually hidden native checkbox must remain keyboard-operable.
    const studioCheckbox = page.getByTestId("checkbox-studio-laika");
    await studioCheckbox.focus();
    await page.keyboard.press("Space");
    await expect(studioCheckbox).not.toBeChecked();
    await expect(page.getByTestId("tile-studio-laika")).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("Space");
    await expect(studioCheckbox).toBeChecked();
    assert.equal((await snapshot()).history.length,count);
    await page.evaluate(()=>{
      const edit=document.createElement("div");edit.contentEditable="true";edit.id="edit-test";document.body.append(edit);edit.focus();
    });
    await page.keyboard.press("Enter");
    await page.clock.runFor(1600);
    assert.equal((await snapshot()).history.length,count);
    await page.evaluate(()=>document.querySelector("#edit-test")?.remove());
    await page.locator("body").click({position:{x:3,y:3}});
    await page.keyboard.press("Space");
    await page.clock.runFor(1401);
    assert.equal((await snapshot()).history.length,count+1);
    await page.getByTestId("details-catalog").locator("summary").click();
    await expect(page.locator(".fg-group li")).toHaveCount(273);
    for(const studio of studios) {
      await expect(page.getByTestId(`group-studio-${studio.id}`).locator("h3")).toHaveText(`${studio.name} (${studio.films.length})`);
      const sorted=[...studio.films].sort((a,b)=>a.year-b.year);
      const texts=await page.getByTestId(`group-studio-${studio.id}`).locator("li").allTextContents();
      assert.deepEqual(texts.map(t=>t.replace(" — used","")),sorted.map(f=>`${f.title} (${f.year})`));
    }
    await page.getByTestId("button-reset").click();
    await page.getByTestId("button-all").click();
    await page.getByTestId("details-catalog").locator("summary").click();
    await page.evaluate(()=>window.scrollTo(0,0));
    await assertReadableLayout(page);
    await page.screenshot({path:`generated-artifacts/frame-game/${engine.name()}-desktop.png`,fullPage:true});
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.screenshot({path:`generated-artifacts/frame-game/${engine.name()}-mobile.png`,fullPage:true});
    // Corrupt and quota-exceeded storage do not prevent play.
    await page.evaluate(key=>localStorage.setItem(key,"{bad"),STORAGE_KEY);
    await page.reload();
    await expect(page.getByTestId("text-counter")).toHaveText("273 left of 273 films");
    await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException("quota","QuotaExceededError");};});
    await page.getByTestId("button-pick").click();
    await page.clock.runFor(1401);
    await expect(page.locator(".fg-history li")).toHaveCount(1);
    assert.deepEqual(forbidden,[]);
    assert.deepEqual(errors,[]);
    assert.deepEqual(badResponses,[]);
    await context.close();
    // Real touch input, not a resized desktop mouse. Firefox supports hasTouch
    // but not Playwright's isMobile option, so use the shared touch capability.
    const touch = await browser.newContext({viewport:{width:320,height:740},hasTouch:true,reducedMotion:"reduce"});
    monitor(touch);
    try {
      const touchPage = await touch.newPage();
      const touchErrors: string[] = [];
      touchPage.on("pageerror", e => touchErrors.push(e.message));
      await touchPage.goto(`${origin}/frame-game/`);
      await touchPage.getByTestId("button-none").tap();
      await expect(touchPage.getByTestId("button-pick")).toBeDisabled();
      for (const studio of studios) {
        const tile = touchPage.getByTestId(`tile-studio-${studio.id}`);
        const checkbox = touchPage.getByTestId(`checkbox-studio-${studio.id}`);
        await tile.tap();
        await expect(checkbox).toBeChecked();
        await expect(touchPage.getByTestId("text-counter")).toHaveText(`${studio.films.length} left of ${studio.films.length} films`);
        await tile.tap();
        await expect(checkbox).not.toBeChecked();
      }
      await touchPage.getByTestId("tile-studio-laika").tap();
      await touchPage.reload();
      await expect(touchPage.getByTestId("checkbox-studio-laika")).toBeChecked();
      await touchPage.getByTestId("button-pick").tap();
      await expect(touchPage.locator(".fg-history li")).toHaveCount(1);
      await touchPage.getByTestId("details-catalog").locator("summary").tap();
      await expect(touchPage.getByTestId("details-catalog")).toHaveAttribute("open","");
      await assertReadableLayout(touchPage);
      // Render the longest catalog title in both the stage and history.
      const longest = films.reduce((a,b) => a.title.length >= b.title.length ? a : b);
      await touchPage.evaluate(({key,state}) => localStorage.setItem(key,JSON.stringify(state)), {
        key: STORAGE_KEY, state: {...initialState(), history:[longest.id], used:[longest.id]},
      });
      await touchPage.reload();
      await expect(touchPage.getByTestId("text-film-title")).toHaveText(longest.title);
      await assertReadableLayout(touchPage);
      await touchPage.screenshot({path:`generated-artifacts/frame-game/${engine.name()}-touch.png`,fullPage:true});
      assert.deepEqual(touchErrors,[]);
    } finally { await touch.close(); }
    const blocked=await browser.newContext({reducedMotion:"reduce"});
    monitor(blocked);
    await blocked.addInitScript(()=>Object.defineProperty(window,"localStorage",{get(){throw Error("blocked");}}));
    const offline=await blocked.newPage();
    await offline.goto(`${origin}/frame-game/`);
    await offline.getByTestId("button-pick").click();
    await expect(offline.locator(".fg-history li")).toHaveCount(1);
    await expect(offline.getByTestId("button-pick")).toBeEnabled();
    for(const route of ["/frame-game/nope","/frame-game/api","/frame-game/sign-in"]) {
      assert.equal((await offline.request.get(`${origin}${route}`)).status(),404,route);
    }
    await blocked.close();
    // Private-mode restrictions can throw on method access rather than on the
    // localStorage getter. External font failure must still leave usable text.
    const restricted = await browser.newContext({viewport:{width:320,height:740},reducedMotion:"reduce"});
    monitor(restricted);
    try {
      let blockedFontRequests = 0;
      await restricted.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => {
        blockedFontRequests++;
        return route.abort();
      });
      await restricted.addInitScript(() => {
        Storage.prototype.getItem = () => { throw new DOMException("denied", "SecurityError"); };
        Storage.prototype.setItem = () => { throw new DOMException("denied", "SecurityError"); };
      });
      const privatePage = await restricted.newPage();
      const privateErrors: string[] = [];
      privatePage.on("pageerror", e => privateErrors.push(e.message));
      await privatePage.goto(`${origin}/frame-game/`);
      await privatePage.getByTestId("button-none").click();
      await privatePage.getByTestId("tile-studio-laika").click();
      await privatePage.getByTestId("button-pick").click();
      await expect(privatePage.locator(".fg-history li")).toHaveCount(1);
      await expect(privatePage.getByTestId("text-counter")).toHaveText("5 left of 6 films");
      await expect(privatePage.getByTestId("text-film-title")).toHaveCSS("animation-duration", "0.001s");
      await assertReadableLayout(privatePage);
      assert.ok(blockedFontRequests > 0, "font fallback exercised with unavailable external fonts");
      await privatePage.reload();
      await expect(privatePage.getByTestId("text-counter")).toHaveText("273 left of 273 films");
      await expect(privatePage.getByTestId("text-history-empty")).toBeVisible();
      assert.deepEqual(privateErrors,[]);
    } finally { await restricted.close(); }
    assert.deepEqual(forbidden,[]);
    assert.deepEqual(errors,[]);
    assert.deepEqual(badResponses,[]);
  } finally { await browser.close(); }
});
}
