import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { films, studios } from "../artifacts/frame-game/src/catalog";
import { chooseFilm, completeDraw, eligiblePool, initialState, loadGame, prepareDraw, resetGame, restoreState, saveGame, selectedPool } from "../artifacts/frame-game/src/model";
import { createHandler } from "../artifacts/frame-game/serve.mjs";

test("catalog matches the complete verbatim user catalog, studio colors, order and dates", () => {
  assert.deepEqual(studios.map(s => s.films.length), [64,31,50,17,7,10,13,8,19,20,19,6,9]);
  assert.equal(films.length, 273);
  assert.equal(new Set(films.map(f => f.id)).size, 273);
  const canonical = studios.map(({name,color,films}) => ({name,color,films:films.map(({title,year}) => ({title,year}))}));
  assert.equal(createHash("sha256").update(JSON.stringify(canonical)).digest("hex"), "682ecb7bbb5bc7e8f55b0090e4f5be6dfe42d406ec0dd933abbe964904e2206c");
});

test("no repeats exhausts a studio exactly once and reshuffles only selected studios", () => {
  let state = { ...initialState(), selected: ["laika"] };
  const other = studios[1].films[0].id;
  state.used = [other];
  for (let i = 0; i < 6; i++) {
    const chosen = chooseFilm(eligiblePool(state), 0)!;
    state = completeDraw(state, chosen);
  }
  assert.equal(eligiblePool(state).length, 0);
  assert.equal(new Set(state.history).size, 6);
  const prepared = prepareDraw(state);
  assert.deepEqual(prepared.used, [other]);
  assert.deepEqual(prepared.history, state.history);
  assert.equal(eligiblePool(prepared).length, 6);
  state = completeDraw(prepared, chooseFilm(eligiblePool(prepared), 0)!);
  assert.equal(state.history.length, 7);
  assert.equal(state.used.length, 2);
  const restored = restoreState(JSON.stringify(state));
  assert.deepEqual(restored,state);
  assert.deepEqual(eligiblePool(restored),eligiblePool(state));
  assert.equal(eligiblePool(restored).length,5);
  assert.ok(!eligiblePool(restored).some(f=>f.id===state.history[0]));
  assert.ok(restored.used.includes(other));
});

test("toggles retain used films, repeats count as used, reset retains preferences", () => {
  let state = { ...initialState(), selected: ["laika"], noRepeats: false };
  const film = studios[11].films[0];
  state = completeDraw(completeDraw(state, film), film);
  assert.deepEqual(state.history, [film.id, film.id]);
  assert.deepEqual(state.used, [film.id]);
  assert.equal(eligiblePool({...state, noRepeats:true}).length, 5);
  assert.equal(eligiblePool({...state, selected:["pixar"], noRepeats:true}).length, 31);
  assert.equal(eligiblePool({...state, noRepeats:true}).length, 5);
  assert.deepEqual(resetGame(state), { ...state, history:[], used:[] });
  assert.equal(selectedPool({...state, selected:[]}).length, 0);
  assert.equal(chooseFilm([], 0), null);
  assert.equal(completeDraw({...state, selected:[]}, film).history.length, 2);
});

test("uniform index selection covers both pool boundaries and rejects invalid entropy", () => {
  assert.equal(chooseFilm(films, 0), films[0]);
  assert.equal(chooseFilm(films, 1 - Number.EPSILON), films.at(-1));
  for (const bad of [NaN, Infinity, -1, 1]) assert.throws(() => chooseFilm(films, bad));
  for (let i=0;i<films.length;i++) assert.equal(chooseFilm(films,(i+0.5)/films.length),films[i]);
});

test("storage is versioned, validated and optional, history is not truncated", () => {
  const state = { ...initialState(), selected:[], noRepeats:false, history: Array(1200).fill(films[0].id), used:[films[0].id] };
  assert.deepEqual(restoreState(JSON.stringify(state)), state);
  for (const raw of [null, "", "{", "null", "[]", '{"version":2}', JSON.stringify({...state,used:["missing"]}), JSON.stringify({...state,selected:["missing"]})])
    assert.deepEqual(restoreState(raw), initialState());
  const prior = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis,"localStorage",{configurable:true,get(){throw Error("blocked");}});
  try { assert.deepEqual(loadGame(),initialState()); assert.doesNotThrow(()=>saveGame(state)); }
  finally { if(prior)Object.defineProperty(globalThis,"localStorage",prior);else delete (globalThis as any).localStorage; }
});

test("production handler owns only its exact document and namespaced assets", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "frame-game-static-"));
  await writeFile(path.join(root,"index.html"), "<title>Frame Game — Animated Film Picker</title>");
  const handler = createHandler(root);
  try {
  for (const route of ["/", "/api/campaigns", "/sign-in", "/dev", "/frame-game/nope", "/frame-game/assets/../../index.html", "/frame-game-other"]) {
    let status = 0;
    await handler({url:route,method:"GET"}, {writeHead(code:number){status=code;return this;},end(){}});
    assert.equal(status,404,route);
  }
  for (const route of ["/frame-game", "/frame-game/"]) {
    let status = 0, body = "";
    await handler({url:route,method:"GET"}, {writeHead(code:number){status=code;return this;},end(data:Buffer){body=data?.toString();}});
    assert.equal(status,200); assert.match(body,/<title>Frame Game — Animated Film Picker<\/title>/);
    assert.doesNotMatch(body,/clerk|campaign/i);
  }
  const config = await readFile("artifacts/frame-game/.replit-artifact/artifact.toml","utf8");
  assert.match(config,/paths = \[ "\/frame-game" \]/);
  assert.doesNotMatch(config,/rewrites/);
  } finally { await rm(root,{recursive:true,force:true}); }
});
