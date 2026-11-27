import { filmById, films, studios, type Film } from "./catalog";

export const STORAGE_KEY = "frame-game:animated-film-picker:v1";
export interface GameState {
  version: 1;
  selected: string[];
  noRepeats: boolean;
  history: string[];
  used: string[];
}
export function initialState(): GameState {
  return { version: 1, selected: studios.map(s => s.id), noRepeats: true, history: [], used: [] };
}
export function selectedPool(state: GameState): Film[] {
  return films.filter(film => state.selected.includes(film.studioId));
}
export function eligiblePool(state: GameState): Film[] {
  return selectedPool(state).filter(film => !state.noRepeats || !state.used.includes(film.id));
}
export function prepareDraw(state: GameState): GameState {
  if (!state.noRepeats || eligiblePool(state).length || !selectedPool(state).length) return state;
  return { ...state, used: state.used.filter(id => !state.selected.includes(filmById.get(id)!.studioId)) };
}
export function chooseFilm(pool: Film[], random: number): Film | null {
  if (!Number.isFinite(random) || random < 0 || random >= 1) throw new RangeError("Random value must be in [0,1)");
  return pool[Math.floor(random * pool.length)] ?? null;
}
export function completeDraw(state: GameState, film: Film): GameState {
  if (!eligiblePool(state).some(candidate => candidate.id === film.id)) return state;
  return { ...state, history: [film.id, ...state.history], used: [...new Set([...state.used, film.id])] };
}
export function resetGame(state: GameState): GameState {
  return { ...state, used: [], history: [] };
}
export function restoreState(raw: string | null): GameState {
  if (!raw) return initialState();
  try {
    const value = JSON.parse(raw);
    const validFilms = (ids: unknown): ids is string[] => Array.isArray(ids) && ids.every(id => typeof id === "string" && filmById.has(id));
    if (value?.version !== 1 || typeof value.noRepeats !== "boolean" ||
        !Array.isArray(value.selected) || !value.selected.every((id: unknown) => studios.some(s => s.id === id)) ||
        !validFilms(value.history) || !validFilms(value.used)) return initialState();
    return { version: 1, selected: [...new Set<string>(value.selected)], noRepeats: value.noRepeats,
      // History spans every cycle; used describes only the current cycles.
      // Reconstructing used from history would undo selected-studio reshuffles.
      history: value.history, used: [...new Set<string>(value.used)] };
  } catch { return initialState(); }
}
export function loadGame(): GameState {
  try { return restoreState(localStorage.getItem(STORAGE_KEY)); } catch { return initialState(); }
}
export function saveGame(state: GameState): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* Storage is optional. */ }
}
