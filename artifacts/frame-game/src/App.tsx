import { useMemo } from 'react';
import { studios, filmById } from './catalog';
import { useGame } from './useGame';

const studioById = new Map(studios.map((s) => [s.id, s]));

const HOW_TO = [
  'Host picks which studios are in play, then hits Pick a Film — everyone sees the title.',
  'The contestant turns their back to the TV and calls out a timestamp (e.g. "1:12:30").',
  'The controller scrubs to that exact frame and pauses.',
  'Contestant turns around and guesses — the scene, the character, what happens next, whatever your house rules say.',
];

function App() {
  const { state, stage, spinning, pick, reset, setStudios, setNoRepeats, pool, eligible, exhausted } = useGame();
  const selected = useMemo(() => new Set(state.selected), [state.selected]);
  const used = useMemo(() => new Set(state.used), [state.used]);
  const noneSelected = state.selected.length === 0;
  const canPick = !noneSelected && !spinning;

  const stageStudio = stage ? studioById.get(stage.studioId) : undefined;
  const label = noneSelected
    ? 'Pick at least one studio'
    : exhausted && state.noRepeats
      ? '🔄 All used — reshuffle'
      : '🎬 Pick a Film';

  const toggle = (id: string) =>
    setStudios(selected.has(id) ? state.selected.filter((s) => s !== id) : [...state.selected, id]);

  const announce = !spinning && stage ? `${stage.title}, ${stage.year}, ${stageStudio?.name ?? ''}` : '';

  return (
    <main className="fg-wrap">
      <header className="fg-header">
        <p className="fg-kicker">Now showing</p>
        <h1 className="fg-title">
          Frame <span className="gold">Game</span>
        </h1>
        <p className="fg-sub" data-testid="text-subtitle">
          Random animated feature picker — the host chooses which studios are in play
        </p>
      </header>

      <section className="fg-stage" aria-label="Current film" data-testid="stage">
        <span className="fg-pill" data-testid="status-stage" style={stageStudio ? { color: stageStudio.color } : undefined}>
          {stageStudio && <span className="dot" aria-hidden="true" />}
          {stageStudio ? stageStudio.name : 'Ready'}
        </span>
        <h2
          key={spinning ? 'spin' : stage?.id ?? 'idle'}
          className={`fg-film ${!stage ? 'idle' : spinning ? 'spin' : 'pop'}`}
          data-testid="text-film-title"
          aria-hidden={spinning || undefined}
        >
          {stage ? stage.title : 'Press Pick a Film to start'}
        </h2>
        <div className="fg-year" data-testid="text-film-year">{stage && !spinning ? stage.year : ''}</div>
      </section>
      <div className="fg-sr" aria-live="polite" role="status">{announce}</div>

      <div className="fg-actions">
        <button type="button" className="fg-pick" onClick={pick} disabled={!canPick} data-testid="button-pick">
          {label}
        </button>
        <div className="fg-meta">
          <label>
            <input
              type="checkbox"
              checked={state.noRepeats}
              onChange={(e) => setNoRepeats(e.target.checked)}
              data-testid="checkbox-no-repeats"
            />
            No repeats
          </label>
          <span className="fg-count" data-testid="text-counter">
            <strong>{eligible.length}</strong> left of {pool.length} films
          </span>
        </div>
      </div>

      <section className="fg-panel" aria-labelledby="studios-h">
        <div className="fg-panel-head">
          <h2 id="studios-h" className="fg-h2">Studios in play</h2>
          <div className="fg-mini-row">
            <button type="button" className="fg-mini" onClick={() => setStudios(studios.map((s) => s.id))} data-testid="button-all">All</button>
            <button type="button" className="fg-mini" onClick={() => setStudios([])} data-testid="button-none">None</button>
          </div>
        </div>
        <div className="fg-grid">
          {studios.map((s) => {
            const on = selected.has(s.id);
            return (
              <label key={s.id} className={`fg-tile ${on ? 'on' : 'off'}`} style={{ ['--c' as string]: s.color }} data-testid={`tile-studio-${s.id}`}>
                <input type="checkbox" checked={on} onChange={() => toggle(s.id)} data-testid={`checkbox-studio-${s.id}`} />
                <span className="fg-box" aria-hidden="true">
                  {on && (
                    <svg width="14" height="14" viewBox="0 0 14 14"><path d="M2.5 7.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  )}
                </span>
                <span>
                  <span className="fg-tile-name">{s.name}</span>
                  <br />
                  <span className="fg-tile-count">{s.films.length} films</span>
                </span>
              </label>
            );
          })}
        </div>
      </section>

      <section className="fg-panel" aria-labelledby="game-h">
        <div className="fg-panel-head">
          <h2 id="game-h" className="fg-h2">This game</h2>
          <button type="button" className="fg-text-btn" onClick={reset} data-testid="button-reset">Reset game</button>
        </div>
        {state.history.length === 0 ? (
          <p className="fg-empty" data-testid="text-history-empty">No films picked yet.</p>
        ) : (
          <ol className="fg-history" data-testid="list-history">
            {state.history.map((id, i) => {
              const f = filmById.get(id);
              if (!f) return null;
              const st = studioById.get(f.studioId);
              return (
                <li key={`${id}-${i}`} data-testid={`row-history-${i}`}>
                  <span className="fg-num">{state.history.length - i}</span>
                  <span className="fg-dot" style={{ background: st?.color }} aria-hidden="true" />
                  <span className="fg-htitle">{f.title}</span>
                  <span className="fg-hmeta">{st?.name} · {f.year}</span>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <details className="fg-panel" data-testid="details-how">
        <summary><span className="fg-h2">How to play</span></summary>
        <div className="fg-details-body">
          <ol className="fg-steps">
            {HOW_TO.map((t) => <li key={t}>{t}</li>)}
          </ol>
        </div>
      </details>

      <details className="fg-panel" data-testid="details-catalog">
        <summary><span className="fg-h2">Full film list</span></summary>
        <div className="fg-details-body">
          {studios.map((s) => {
            const sorted = s.films
              .map((f, i) => ({ f, i }))
              .sort((a, b) => a.f.year - b.f.year || a.i - b.i)
              .map((x) => x.f);
            return (
              <div key={s.id} className={`fg-group ${selected.has(s.id) ? '' : 'off'}`} data-testid={`group-studio-${s.id}`}>
                <h3>
                  <span className="fg-dot" style={{ background: s.color }} aria-hidden="true" />
                  {s.name} ({s.films.length})
                </h3>
                <ul>
                  {sorted.map((f) => (
                    <li key={f.id} className={used.has(f.id) ? 'used' : undefined}>
                      {f.title} ({f.year}){used.has(f.id) && <span className="fg-sr"> — used</span>}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </details>

      <p className="fg-foot">House lights down. Space or Enter picks.</p>
    </main>
  );
}

export default App;
