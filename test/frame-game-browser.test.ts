import test from "node:test";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { films, studios } from "../artifacts/frame-game/src/catalog";
import { initialState, STORAGE_KEY, type GameState } from "../artifacts/frame-game/src/model";

test("anonymous Frame Game: real animation, state, accessibility, storage and boundaries", {
  skip: process.env.FRAME_GAME_BROWSER_TEST !== "1", timeout: 180000,
}, async () => {
  const origin = process.env.FRAME_GAME_ORIGIN ?? "http://localhost:80";
  const browser = await chromium.launch({executablePath:"/repl/tools/bin/chromium",args:["--no-sandbox"]});
  await mkdir("generated-artifacts/frame-game",{recursive:true});
  try {
    const context = await browser.newContext({viewport:{width:1280,height:1000}});
    const page = await context.newPage();
    const errors:string[] = [], forbidden:string[] = [], badResponses:string[] = [];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("request",req=>{
      const url=new URL(req.url());
      if (/clerk/i.test(req.url()) || url.pathname.startsWith("/api/") || url.pathname.startsWith("/demo-library")) forbidden.push(req.url());
    });
    page.on("response",res=>{if(res.status()>=400)badResponses.push(`${res.status()} ${res.url()}`);});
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
    // No shortcut interference with disclosure controls or editable content.
    const count=(await snapshot()).history.length;
    await page.locator('summary').first().focus();
    await page.keyboard.press("Space");
    await page.clock.runFor(1600);
    await expect(page.getByTestId("details-how")).toHaveAttribute("open","");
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
    await page.getByTestId("details-how").locator("summary").click();
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:"generated-artifacts/frame-game/desktop.png",fullPage:true});
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.screenshot({path:"generated-artifacts/frame-game/mobile.png",fullPage:true});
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
    const blocked=await browser.newContext({reducedMotion:"reduce"});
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
  } finally { await browser.close(); }
});
