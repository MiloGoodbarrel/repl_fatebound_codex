import { useCallback, useEffect, useRef, useState } from "react";
import { filmById, studios, type Film } from "./catalog";
import { chooseFilm, completeDraw, eligiblePool, loadGame, prepareDraw, resetGame, saveGame, selectedPool, type GameState } from "./model";

export const SPIN_DELAYS = [0, 45, 100, 170, 260, 375, 520, 700, 920, 1160];
export const SPIN_DURATION = 1400;
export function excludesShortcut(target: EventTarget | null): boolean {
  return target instanceof Element && !!target.closest(
    "input,button,select,textarea,a,summary,[contenteditable]:not([contenteditable=false]),[role=button],[role=checkbox],[role=switch],[role=combobox],[role=slider],[role=tab],[tabindex]:not([tabindex='-1'])"
  );
}
export function useGame() {
  const [state, setState] = useState<GameState>(loadGame);
  const stateRef = useRef(state);
  const [flash, setFlash] = useState<Film | null>(null);
  const [spinning, setSpinning] = useState(false);
  const busy = useRef(false);
  const generation = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const cancel = useCallback(() => {
    generation.current++;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    busy.current = false;
    setSpinning(false);
    setFlash(null);
  }, []);
  useEffect(() => () => {
    generation.current++;
    timers.current.forEach(clearTimeout);
  }, []);
  const update = useCallback((next: GameState) => {
    stateRef.current = next;
    setState(next);
    saveGame(next);
  }, []);
  const pick = useCallback(() => {
    if (busy.current) return;
    const prepared = prepareDraw(stateRef.current);
    const pool = eligiblePool(prepared);
    const final = chooseFilm(pool, Math.random());
    if (!final) return;
    busy.current = true;
    const token = ++generation.current;
    const finish = () => {
      if (generation.current !== token) return;
      update(completeDraw(prepared, final));
      busy.current = false;
      setSpinning(false);
      setFlash(null);
      timers.current = [];
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { finish(); return; }
    setSpinning(true);
    for (const delay of SPIN_DELAYS) {
      timers.current.push(setTimeout(() => {
        if (generation.current === token) setFlash(chooseFilm(pool, Math.random()));
      }, delay));
    }
    timers.current.push(setTimeout(finish, SPIN_DURATION));
  }, [update]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.ctrlKey || event.altKey || event.metaKey ||
          ![" ", "Enter"].includes(event.key) || excludesShortcut(event.target)) return;
      event.preventDefault();
      pick();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [pick]);
  const setStudios = (ids: string[]) => {
    cancel();
    update({ ...stateRef.current, selected: studios.filter(s => ids.includes(s.id)).map(s => s.id) });
  };
  const setNoRepeats = (noRepeats: boolean) => {
    cancel();
    update({ ...stateRef.current, noRepeats });
  };
  const reset = () => { cancel(); update(resetGame(stateRef.current)); };
  const pool = selectedPool(state);
  const eligible = eligiblePool(state);
  return { state, stage: flash ?? filmById.get(state.history[0]) ?? null, spinning, pick, reset, setStudios, setNoRepeats, pool, eligible,
    exhausted: state.noRepeats && pool.length > 0 && eligible.length === 0 };
}
