import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, BookOpen, Check, ChevronDown, Download, Eye, History, LockKeyhole, Pencil, RefreshCw, Save, SlidersHorizontal } from "lucide-react";
import { SUMMARY_SECTIONS, emptySummarySections, type SummaryHistoryEntry, type SummarySection, type SummarySectionId, type SummarySource, type SummaryState, type SummaryVersion } from "@shared/sessionSummary";
import { Button } from "@/components/ui/button";

type Props = {
  campaignId: number;
  sessionId: string;
  sourceRevisionKey: string;
  onUnsavedChange?: (dirty: boolean, busy: boolean) => void;
};

const SECTION_HINTS: Record<SummarySectionId, string> = {
  overview: "A quick 2–3 sentence summary of how the session went…",
  events: "Big moments, battles, discoveries, or plot twists…",
  npcs: "Characters the party met, helped, or angered…",
  locations: "Towns, dungeons, taverns, or landmarks visited…",
  quests: "Active goals, newly accepted jobs, or completed quests…",
  items: "Magic items, treasure, clues, or favors earned…",
  consequences: "How the party's choices changed the world…",
  threads: "Mysteries, loose ends, or promises left hanging…",
  next: "Where to pick up at the start of the next game…",
};

class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { credentials: "include", ...init });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json() as { message?: string };
      if (body.message) message = body.message;
    } catch {
      const text = await response.text().catch(() => "");
      if (text) message = text;
    }
    throw new ApiError(message, response.status);
  }
  return response.json() as Promise<T>;
}

const endpoint = (campaignId: number, sessionId: string) =>
  `/api/campaigns/${campaignId}/journal/sessions/${encodeURIComponent(sessionId)}`;
const postJson = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});
const cloneSections = (sections: SummarySection[]) => sections.map(section => ({ ...section, sourceIds: [...section.sourceIds] }));
const currentSections = (state: SummaryState | null) =>
  state?.current ? cloneSections(state.current.sections) : emptySummarySections();

function downloadDraft(sessionId: string, sections: SummarySection[]) {
  const content = SUMMARY_SECTIONS.map(({ id, title }) => {
    const section = sections.find(value => value.id === id);
    return `## ${title}\n\n${section?.text || "(empty)"}${section?.annotation ? `\n\nPrivate note: ${section.annotation}` : ""}`;
  }).join("\n\n");
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${sessionId.replace(/[^a-z0-9-_]+/gi, "-")}-recap-draft.md`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function SessionSummary({ campaignId, sessionId, sourceRevisionKey, onUnsavedChange }: Props) {
  const [state, setState] = useState<SummaryState | null>(null);
  const [sections, setSections] = useState<SummarySection[]>(emptySummarySections);
  const [history, setHistory] = useState<SummaryHistoryEntry[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [needsSourceReview, setNeedsSourceReview] = useState(false);
  const [sourceRefreshComplete, setSourceRefreshComplete] = useState(false);
  const [inspected, setInspected] = useState<SummaryVersion | null>(null);
  const initializedRef = useRef(false);
  const dirtyRef = useRef(false);
  const requestSequenceRef = useRef(0);
  const inspectSequenceRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const refreshTimerRef = useRef<number | null>(null);
  const mutationRef = useRef(false);
  const refreshAfterMutationRef = useRef(false);
  const needsSourceReviewRef = useRef(needsSourceReview);
  needsSourceReviewRef.current = needsSourceReview;

  const dirty = useMemo(() => {
    if (!initializedRef.current) return false;
    return JSON.stringify(sections) !== JSON.stringify(currentSections(state));
  }, [sections, state]);
  dirtyRef.current = dirty;

  const sources = useMemo(() => {
    const unique = new Map<string, SummarySource>();
    for (const source of [...(state?.current?.sources ?? []), ...(state?.sources ?? [])]) unique.set(source.id, source);
    return Array.from(unique.values());
  }, [state]);

  const filledSavedSections = useMemo(() => {
    if (!state?.current) return [];
    return SUMMARY_SECTIONS.map(({ id, title }, index) => {
      const section = state.current?.sections.find(item => item.id === id) ?? emptySummarySections()[index];
      return { id, title, section };
    }).filter(({ section }) => section.text.trim() || section.annotation.trim());
  }, [state]);

  useLayoutEffect(() => {
    onUnsavedChange?.(dirty, saving);
  }, [dirty, saving, onUnsavedChange]);

  const load = useCallback(async (signal: AbortSignal, sequence: number): Promise<boolean> => {
    setLoading(true);
    if (!needsSourceReviewRef.current) setError("");
    try {
      const [freshState, freshHistory] = await Promise.all([
        request<SummaryState>(`${endpoint(campaignId, sessionId)}/summary`, { signal }),
        request<SummaryHistoryEntry[]>(`${endpoint(campaignId, sessionId)}/summary/history`, { signal }),
      ]);
      if (signal.aborted || sequence !== requestSequenceRef.current) return false;
      if (mutationRef.current) return false;
      setState(freshState);
      setHistory(freshHistory);
      if (!dirtyRef.current) {
        setSections(currentSections(freshState));
        initializedRef.current = true;
        setEditing(!freshState.current);
      }
      return true;
    } catch (cause) {
      if (!signal.aborted && sequence === requestSequenceRef.current) {
        setError(cause instanceof Error ? cause.message : "Could not load the recap.");
      }
      return false;
    } finally {
      if (!signal.aborted && sequence === requestSequenceRef.current) setLoading(false);
    }
  }, [campaignId, sessionId]);

  useEffect(() => {
    if (mutationRef.current) {
      refreshAfterMutationRef.current = true;
      return;
    }
    if (needsSourceReviewRef.current) setSourceRefreshComplete(false);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const sequence = ++requestSequenceRef.current;
    void load(controller.signal, sequence).then(loaded => {
      if (loaded && needsSourceReviewRef.current) setSourceRefreshComplete(true);
    });
    return () => controller.abort();
  }, [load, sourceRevisionKey]);

  useEffect(() => () => {
    requestSequenceRef.current += 1;
    inspectSequenceRef.current += 1;
    abortRef.current?.abort();
    if (refreshTimerRef.current !== null) window.clearTimeout(refreshTimerRef.current);
  }, []);

  const updateSection = (id: SummarySection["id"], patch: Partial<SummarySection>) => {
    if (saving || loading || !state) return;
    const updated = sections.map(section => section.id === id ? { ...section, ...patch } : section);
    const nextDirty = JSON.stringify(updated) !== JSON.stringify(currentSections(state));
    dirtyRef.current = nextDirty;
    setSections(updated);
    onUnsavedChange?.(nextDirty, saving);
  };

  const beginMutation = () => {
    mutationRef.current = true;
    refreshAfterMutationRef.current = false;
    abortRef.current?.abort();
    requestSequenceRef.current += 1;
    setLoading(false);
    setSaving(true);
    onUnsavedChange?.(dirtyRef.current, true);
  };

  const refresh = () => {
    if (mutationRef.current) {
      refreshAfterMutationRef.current = true;
      return;
    }
    abortRef.current?.abort();
    if (needsSourceReviewRef.current) setSourceRefreshComplete(false);
    const controller = new AbortController();
    abortRef.current = controller;
    const sequence = ++requestSequenceRef.current;
    void load(controller.signal, sequence).then(loaded => {
      if (loaded && needsSourceReviewRef.current) setSourceRefreshComplete(true);
    });
  };

  const finishMutation = () => {
    mutationRef.current = false;
    setSaving(false);
    onUnsavedChange?.(dirtyRef.current, false);
    if (refreshAfterMutationRef.current) {
      refreshAfterMutationRef.current = false;
      refreshTimerRef.current = window.setTimeout(() => {
        refreshTimerRef.current = null;
        refresh();
      }, 0);
    }
  };

  const write = async (action: "save" | "approve") => {
    if (!state || saving || loading || needsSourceReview) return;
    beginMutation();
    setError("");
    try {
      const result = await request<SummaryState>(`${endpoint(campaignId, sessionId)}/summary`, postJson({
        expectedRevision: state.current?.revision ?? 0,
        sourceFingerprint: state.sourceFingerprint,
        action,
        sections,
      }));
      setState(result);
      setSections(currentSections(result));
      initializedRef.current = true;
      dirtyRef.current = false;
      setEditing(false);
      setHistory(await request<SummaryHistoryEntry[]>(`${endpoint(campaignId, sessionId)}/summary/history`));
    } catch (cause) {
      const message = cause instanceof ApiError && cause.status === 409
        ? "This recap changed in another tab or your notes were updated while you were editing. Your draft is safe — click Refresh below, then try saving again."
        : cause instanceof Error ? cause.message : "Could not save the recap.";
      setError(message);
      if (cause instanceof ApiError && cause.status === 409) {
        setNeedsSourceReview(true);
        needsSourceReviewRef.current = true;
        setSourceRefreshComplete(false);
        refreshAfterMutationRef.current = true;
      }
    } finally {
      finishMutation();
    }
  };

  const inspectRevision = async (revision: number) => {
    const sequence = ++inspectSequenceRef.current;
    setError("");
    try {
      const version = await request<SummaryVersion>(`${endpoint(campaignId, sessionId)}/summary/history/${revision}`);
      if (sequence === inspectSequenceRef.current) setInspected(version);
    } catch (cause) {
      if (sequence === inspectSequenceRef.current) setError(cause instanceof Error ? cause.message : "Could not open that saved version.");
    }
  };

  const restoreRevision = async (revision: number) => {
    if (!state || saving || loading || dirty || needsSourceReview || !window.confirm(`Restore version ${revision} as your current draft? Older versions stay saved in history.`)) return;
    beginMutation();
    setError("");
    try {
      const result = await request<SummaryState>(`${endpoint(campaignId, sessionId)}/summary/restore`, postJson({
        expectedRevision: state.current?.revision ?? 0,
        sourceFingerprint: state.sourceFingerprint,
        revision,
      }));
      setState(result);
      setSections(currentSections(result));
      initializedRef.current = true;
      dirtyRef.current = false;
      setEditing(false);
      setInspected(null);
      setHistory(await request<SummaryHistoryEntry[]>(`${endpoint(campaignId, sessionId)}/summary/history`));
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409) {
        setNeedsSourceReview(true);
        needsSourceReviewRef.current = true;
        setSourceRefreshComplete(false);
        refreshAfterMutationRef.current = true;
        setError("Your notes or recap updated before restoring. Refresh below, then try restoring again.");
      } else setError(cause instanceof Error ? cause.message : "Could not restore that version.");
    } finally {
      finishMutation();
    }
  };

  const discard = () => {
    if (saving || loading || !state) return;
    if (dirty && !window.confirm("Discard your unsaved recap changes?")) return;
    setSections(currentSections(state));
    initializedRef.current = true;
    setEditing(!state?.current);
    dirtyRef.current = false;
    onUnsavedChange?.(false, saving);
    setError("");
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl">Session recap</h2>
          <p className="text-sm text-muted-foreground">Fill in whichever topics help you remember what happened before next game.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {state?.current && (
            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${state.current.status === "approved" ? "bg-primary/15 text-primary" : "bg-secondary text-secondary-foreground"}`}>
              {state.current.status === "approved" ? "Finalized" : "Draft"}
            </span>
          )}
          {state && (
            <Button size="sm" variant="outline" disabled={saving || loading || dirty} onClick={() => setEditing(value => !value)}>
              {editing ? <><BookOpen className="mr-1.5 h-3.5 w-3.5" />Read view</> : <><Pencil className="mr-1.5 h-3.5 w-3.5" />Edit recap</>}
            </Button>
          )}
          <Button
            size="sm"
            variant={showAdvanced ? "secondary" : "ghost"}
            onClick={() => setShowAdvanced(value => !value)}
            aria-expanded={showAdvanced}
          >
            <SlidersHorizontal className="mr-1.5 h-3.5 w-3.5" />
            More options
          </Button>
        </div>
      </div>

      {state?.stale && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-orange-400/30 bg-orange-400/10 px-3 py-2 text-xs text-orange-200">
          <span className="flex items-center gap-2"><AlertTriangle className="h-3.5 w-3.5 shrink-0" />Your notes or uploaded files were updated since this recap was saved.</span>
          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" disabled={loading || saving} onClick={refresh}>
            <RefreshCw className="mr-1 h-3 w-3" />Refresh
          </Button>
        </div>
      )}

      {needsSourceReview && (
        <div className="rounded-lg border border-orange-400/30 bg-orange-400/5 p-3 text-sm">
          <p className="text-orange-100">
            Your edits are still here, but this entry was updated elsewhere. {sourceRefreshComplete ? "We refreshed the latest saved version without touching your draft. Click Continue to save again." : "Click Refresh to sync without losing your edits, then save again."}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={loading || saving} onClick={refresh}>Refresh</Button>
            <Button size="sm" variant="outline" disabled={!sourceRefreshComplete || loading || saving} onClick={() => setNeedsSourceReview(false)}>Continue saving</Button>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">
          <p className="flex items-center gap-2 text-destructive"><AlertTriangle className="h-4 w-4 shrink-0" />{error}</p>
          {dirty && (
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => downloadDraft(sessionId, sections)}>
                <Download className="mr-1.5 h-3.5 w-3.5" />Download my draft
              </Button>
              <Button size="sm" variant="ghost" disabled={loading || saving} onClick={refresh}>Refresh</Button>
            </div>
          )}
        </div>
      )}

      {loading && !state ? (
        <div className="animate-pulse space-y-3" aria-label="Loading recap">
          <div className="h-24 rounded-lg bg-muted/70" />
          <div className="h-24 rounded-lg bg-muted/70" />
        </div>
      ) : !state ? (
        <div className="rounded-lg border border-dashed border-border p-5 text-sm">
          <p className="text-muted-foreground">Could not load this recap right now.</p>
          <Button className="mt-3" size="sm" variant="outline" disabled={loading} onClick={refresh}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />Try again
          </Button>
        </div>
      ) : editing ? (
        <div className="space-y-3">
          {SUMMARY_SECTIONS.map(({ id, title }, index) => {
            const section = sections.find(item => item.id === id) ?? emptySummarySections()[index];
            return (
              <article key={id} className="rounded-xl border border-border/70 bg-card/40 p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor={`summary-text-${id}`} className="font-display text-base font-medium">{title}</label>
                  {showAdvanced && (
                    <label htmlFor={`summary-lock-${id}`} className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                      <input
                        id={`summary-lock-${id}`}
                        type="checkbox"
                        checked={section.locked}
                        disabled={saving || loading}
                        onChange={event => updateSection(id, { locked: event.target.checked })}
                        className="accent-primary"
                      />
                      <LockKeyhole className="h-3 w-3" />
                      Keep locked
                    </label>
                  )}
                </div>
                <textarea
                  id={`summary-text-${id}`}
                  aria-label={title}
                  disabled={saving || loading}
                  maxLength={12000}
                  value={section.text}
                  onChange={event => updateSection(id, { text: event.target.value })}
                  placeholder={SECTION_HINTS[id]}
                  className="min-h-20 w-full resize-y rounded-lg border border-border/80 bg-background/70 p-3 text-sm leading-6 outline-none focus:border-primary/60 disabled:opacity-60"
                />
                {showAdvanced && (
                  <div className="mt-3 space-y-3 border-t border-border/50 pt-3">
                    <div>
                      <label className="mb-1 block text-xs text-muted-foreground" htmlFor={`summary-annotation-${id}`}>Private DM reminder</label>
                      <textarea
                        id={`summary-annotation-${id}`}
                        aria-label={`${title} private reminder`}
                        disabled={saving || loading}
                        maxLength={2000}
                        value={section.annotation}
                        onChange={event => updateSection(id, { annotation: event.target.value })}
                        placeholder="Optional side note or reminder just for you…"
                        className="min-h-16 w-full resize-y rounded-lg border border-border/70 bg-background/50 p-2.5 text-sm outline-none focus:border-primary/60 disabled:opacity-60"
                      />
                    </div>
                    {!!sources.length && (
                      <fieldset disabled={saving || loading} className="disabled:opacity-60">
                        <legend className="text-xs text-muted-foreground">Link to notes or uploaded files</legend>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {sources.map((source, sourceIndex) => {
                            const citationId = `summary-cite-${id}-${sourceIndex}`;
                            return (
                              <label key={source.id} htmlFor={citationId} className="flex cursor-pointer items-center gap-1.5 rounded-md border border-border/60 bg-background/40 px-2.5 py-1 text-xs">
                                <input
                                  id={citationId}
                                  type="checkbox"
                                  checked={section.sourceIds.includes(source.id)}
                                  disabled={!section.sourceIds.includes(source.id) && section.sourceIds.length >= 40}
                                  onChange={event => {
                                    const sourceIds = event.target.checked
                                      ? [...section.sourceIds, source.id]
                                      : section.sourceIds.filter(value => value !== source.id);
                                    updateSection(id, { sourceIds });
                                  }}
                                  className="accent-primary"
                                />
                                {source.title}
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>
                    )}
                  </div>
                )}
              </article>
            );
          })}

          <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card/95 p-3 shadow-md backdrop-blur">
            <Button disabled={saving || loading || !dirty || needsSourceReview} onClick={() => void write("save")}>
              <Save className="mr-1.5 h-4 w-4" />Save recap
            </Button>
            <Button variant="outline" disabled={saving || loading || needsSourceReview || (!dirty && state?.current?.status !== "draft")} onClick={() => void write("approve")}>
              <Check className="mr-1.5 h-4 w-4" />Mark as final
            </Button>
            {dirty && (
              <Button variant="ghost" disabled={saving || loading} onClick={discard}>Discard changes</Button>
            )}
            {saving && <span role="status" className="text-xs text-muted-foreground">Saving…</span>}
            {!saving && dirty && <span className="text-xs text-muted-foreground">Unsaved changes</span>}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {!filledSavedSections.length ? (
            <div className="rounded-xl border border-dashed border-border bg-card/20 p-8 text-center">
              <p className="font-display text-lg">No recap written yet</p>
              <p className="mt-1 text-sm text-muted-foreground">Capture the highlights, NPCs, loot, and what happens next so prepping next week takes two minutes.</p>
              <Button className="mt-4" size="sm" onClick={() => setEditing(true)}>
                <Pencil className="mr-1.5 h-3.5 w-3.5" />Write recap
              </Button>
            </div>
          ) : (
            filledSavedSections.map(({ id, title, section }) => {
              const citations = sources.filter(source => section.sourceIds.includes(source.id));
              return (
                <article key={id} className="rounded-xl border border-border/70 bg-card/40 p-4">
                  <h3 className="font-display text-base font-medium text-primary">{title}</h3>
                  {section.text.trim() && <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6">{section.text}</p>}
                  {section.annotation.trim() && (
                    <p className="mt-2.5 border-l-2 border-primary/40 pl-3 text-xs leading-5 text-muted-foreground">
                      DM note: {section.annotation}
                    </p>
                  )}
                  {showAdvanced && !!citations.length && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {citations.map(source => (
                        <span key={source.id} className="rounded bg-secondary px-2 py-0.5 text-[11px] text-secondary-foreground">{source.title}</span>
                      ))}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {showAdvanced && (
        <div className="space-y-3 rounded-xl border border-border/70 bg-card/30 p-4">
          {state?.current && state.current.status === "draft" && state.approved && (
            <details className="rounded-lg border border-primary/20 bg-primary/5 p-3">
              <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium">
                <Eye className="h-4 w-4 text-primary" />Last finalized recap (version {state.approved.revision})
                <ChevronDown className="ml-auto h-4 w-4" />
              </summary>
              <div className="mt-3 space-y-2.5">
                {state.approved.sections.filter(s => s.text.trim() || s.annotation.trim()).map(section => (
                  <div key={section.id}>
                    <h4 className="text-xs font-medium uppercase tracking-wider text-primary">
                      {SUMMARY_SECTIONS.find(value => value.id === section.id)?.title}
                    </h4>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-6">{section.text}</p>
                    {section.annotation && <p className="mt-1 text-xs text-muted-foreground">DM note: {section.annotation}</p>}
                  </div>
                ))}
              </div>
            </details>
          )}

          <div>
            <h3 className="flex items-center gap-2 font-display text-base">
              <History className="h-4 w-4 text-primary" />Version history
            </h3>
            {!history.length ? (
              <p className="mt-1.5 text-sm text-muted-foreground">Older saved versions of this recap will appear here.</p>
            ) : (
              <div className="mt-2 space-y-1.5">
                {history.map(version => (
                  <div key={version.revision} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/40 px-3 py-2">
                    <span className="text-sm">
                      Version {version.revision}{" "}
                      <span className="text-xs text-muted-foreground">
                        · {version.status === "approved" ? "Finalized" : "Draft"} · {new Date(version.createdAt).toLocaleString()}
                      </span>
                    </span>
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="ghost" disabled={saving || loading} onClick={() => void inspectRevision(version.revision)}>View</Button>
                      <Button size="sm" variant="outline" disabled={saving || loading || dirty || needsSourceReview} onClick={() => void restoreRevision(version.revision)}>Restore</Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {inspected && (
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-display text-base">Version {inspected.revision} ({inspected.status === "approved" ? "Finalized" : "Draft"})</h4>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={saving || loading || dirty || needsSourceReview} onClick={() => void restoreRevision(inspected.revision)}>Restore this version</Button>
                  <Button size="sm" variant="ghost" disabled={saving} onClick={() => { inspectSequenceRef.current += 1; setInspected(null); }}>Close</Button>
                </div>
              </div>
              <div className="mt-3 space-y-2.5">
                {inspected.sections.filter(s => s.text.trim() || s.annotation.trim()).map(section => (
                  <div key={section.id}>
                    <h5 className="text-xs font-medium uppercase tracking-wider text-primary">
                      {SUMMARY_SECTIONS.find(value => value.id === section.id)?.title}
                    </h5>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-6">{section.text}</p>
                    {section.annotation && <p className="mt-1 text-xs text-muted-foreground">DM note: {section.annotation}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
