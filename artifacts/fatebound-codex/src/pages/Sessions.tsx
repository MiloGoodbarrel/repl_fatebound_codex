import { localDate } from "@shared/localDate";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Clock3,
  Columns2,
  FileAudio,
  FileText,
  LockKeyhole,
  NotebookPen,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { Alias, JournalImport, JournalSession, Reference, Recording, SessionDetail, Suggestion } from "@shared/journal";
import { MAX_AUDIO_BYTES, MAX_TEXT_BYTES, MAX_DOCUMENT_BYTES } from "@shared/journal";
import { useCampaign } from "@/lib/campaignContext";
import { useWorkspaceAccount } from "@/lib/workspaceAccount";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import SafeMarkdown from "@/components/journal/Markdown";
import SessionSummary from "@/components/journal/SessionSummary";
import { AutosaveCoordinator } from "@/components/journal/autosaveCoordinator";
import { useNavigationBlocker } from "@/lib/navigationGuard";

type Capability = { available: boolean; reason: string; audio: true };
type EntryTab = "notes" | "recap" | "files";

const baseFor = (id: number) => `/api/campaigns/${id}/journal`;

const QUICK_INSERTS = [
  { label: "+ NPC", snippet: "\n- NPC: " },
  { label: "+ Clue", snippet: "\n- Clue: " },
  { label: "+ Loot", snippet: "\n- Loot: " },
  { label: "+ Quote", snippet: '\n- Quote: "' },
  { label: "+ Next Time", snippet: "\n- Next time: " },
] as const;

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    const message = await response.text().catch(() => "");
    throw new Error(message ? `${message} (HTTP ${response.status})` : `Request failed (${response.status})`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

const today = localDate;

function CapabilityLock({ reason }: { reason: string }) {
  return (
    <section className="mx-auto max-w-2xl rounded-xl border border-primary/30 bg-card/70 p-7 shadow-xl">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary">
        <LockKeyhole />
      </div>
      <h2 className="mb-2 text-2xl font-display">Private campaign journal</h2>
      <p className="leading-7 text-muted-foreground">
        {reason || "Sign in to open your private campaign journal, notes, recaps, and recordings."}
      </p>
      <p className="mt-4 flex items-center gap-2 text-sm text-primary">
        <ShieldCheck className="h-4 w-4 shrink-0" /> Your journal stays private to your account and campaign.
      </p>
    </section>
  );
}

function NameFixCard({
  suggestion,
  item,
  onDecision,
  onRemember,
  disabled,
}: {
  suggestion: Suggestion;
  item: JournalImport;
  onDecision: (suggestionId: string, referenceKey: string | null, allMatching?: boolean, undo?: boolean) => void;
  onRemember: (phrase: string, referenceKey: string) => void;
  disabled: boolean;
}) {
  const current = item.decisions.find(decision => decision.suggestionId === suggestion.id);
  const snippet = item.original.slice(Math.max(0, suggestion.start - 44), Math.min(item.original.length, suggestion.end + 44)).trim();
  const isRejected = current?.referenceKey === null;

  return (
    <article className="rounded-lg border border-border/70 bg-background/50 p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">
            “{suggestion.phrase}”
            {current?.referenceKey && (
              <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">
                <Check className="h-3 w-3" /> Fixed
              </span>
            )}
            {isRejected && (
              <span className="ml-2 inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                Ignored
              </span>
            )}
          </p>
          <p className="mt-1 rounded bg-background/60 px-2.5 py-1 text-xs italic text-muted-foreground">
            “…{snippet}…”
          </p>
        </div>
        {suggestion.confidence === "remembered" && (
          <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium text-primary">Saved nickname</span>
        )}
        {suggestion.confidence === "ambiguous" && (
          <span className="rounded-full bg-orange-500/15 px-2 py-0.5 text-[10px] font-medium text-orange-200">Pick the right match</span>
        )}
      </div>

      <div className="mt-3 space-y-2">
        {suggestion.candidates.map(candidate => {
          const accepted = current?.referenceKey === candidate.key;
          return (
            <div key={candidate.key} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 bg-card/40 px-3 py-2 text-sm">
              <div className="min-w-0">
                <span className="text-muted-foreground">Change to </span>
                <strong className="text-foreground">{candidate.name}</strong>
                <span className="ml-2 rounded bg-secondary px-1.5 py-0.5 text-[10px] text-secondary-foreground">{candidate.source}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  size="sm"
                  variant={accepted ? "default" : "outline"}
                  disabled={disabled}
                  onClick={() => onDecision(suggestion.id, accepted ? null : candidate.key)}
                >
                  {accepted ? "Fixed" : "Fix this"}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={disabled}
                  onClick={() => onDecision(suggestion.id, candidate.key, true)}
                >
                  Fix all
                </Button>
                {accepted && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-primary"
                    disabled={disabled}
                    onClick={() => onRemember(suggestion.phrase, candidate.key)}
                  >
                    <Sparkles className="mr-1 h-3 w-3" />Always remember
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <Button size="sm" variant={isRejected ? "secondary" : "ghost"} disabled={disabled} onClick={() => onDecision(suggestion.id, null)}>
          {isRejected ? "Ignored" : "Ignore"}
        </Button>
        <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onDecision(suggestion.id, null, true)}>
          Ignore all
        </Button>
        {current && (
          <>
            <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onDecision(suggestion.id, current.referenceKey, false, true)}>
              Undo
            </Button>
            <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onDecision(suggestion.id, current.referenceKey, true, true)}>
              Undo all
            </Button>
          </>
        )}
      </div>
    </article>
  );
}

function JournalWorkspace({
  embedded = false,
  onClose,
  registerCloseRequest,
}: {
  embedded?: boolean;
  onClose?: () => void;
  registerCloseRequest?: (request: (() => void) | null) => void;
}) {
  const { activeCampaign } = useCampaign();
  const { demo } = useWorkspaceAccount();
  const campaignId = activeCampaign?.id;
  const base = campaignId ? baseFor(campaignId) : "";

  const [capability, setCapability] = useState<Capability | null>(null);
  const [capError, setCapError] = useState("");
  const [sessions, setSessions] = useState<JournalSession[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [showNewForm, setShowNewForm] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [activeTab, setActiveTab] = useState<EntryTab>("notes");
  const [references, setReferences] = useState<Reference[]>([]);
  const [aliases, setAliases] = useState<Alias[]>([]);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);

  const [sessionTitle, setSessionTitle] = useState("");
  const [sessionDate, setSessionDate] = useState(today());
  const [notes, setNotes] = useState("");
  const [notesState, setNotesState] = useState<"saved" | "saving" | "failed">("saved");
  const [notesError, setNotesError] = useState("");
  const [notesConflict, setNotesConflict] = useState(false);
  const [selectionPending, setSelectionPending] = useState(false);
  const [summaryDirty, setSummaryDirty] = useState(false);
  const [summaryBusy, setSummaryBusy] = useState(false);

  const [manualDrafts, setManualDrafts] = useState<Record<string, string>>({});
  const [compareOpen, setCompareOpen] = useState<Record<string, boolean>>({});
  const [manualEditOpen, setManualEditOpen] = useState<Record<string, boolean>>({});
  const [newTitle, setNewTitle] = useState("");
  const [newDate, setNewDate] = useState(today());

  const [showPasteBox, setShowPasteBox] = useState(false);
  const [importTitle, setImportTitle] = useState("");
  const [importKind, setImportKind] = useState<"transcript" | "summary">("transcript");
  const [importText, setImportText] = useState("");

  const [aliasPhrase, setAliasPhrase] = useState("");
  const [aliasKey, setAliasKey] = useState("");
  const [aliasDrafts, setAliasDrafts] = useState<Record<string, { phrase: string; referenceKey: string }>>({});
  const [nicknamesOpen, setNicknamesOpen] = useState(false);
  const [expandedImport, setExpandedImport] = useState<string | null>(null);
  const [toastError, setToastError] = useState("");
  const [workspaceCampaignId, setWorkspaceCampaignId] = useState<number | undefined>(campaignId);

  const notesTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const campaignGenerationRef = useRef(0);
  const observedCampaignRef = useRef<number | undefined>(campaignId);
  const sessionListRequestRef = useRef(0);
  const selectionRequestRef = useRef(0);
  const selectionPendingRef = useRef(false);
  const bypassAnchorRef = useRef(false);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);

  if (observedCampaignRef.current !== campaignId) {
    observedCampaignRef.current = campaignId;
    campaignGenerationRef.current += 1;
    selectionRequestRef.current += 1;
  }

  const coordinatorRef = useRef<AutosaveCoordinator | null>(null);
  const audioUploadIdsRef = useRef(new Map<string, string>());
  const detailRef = useRef<SessionDetail | null>(null);
  detailRef.current = detail;

  if (!coordinatorRef.current) {
    coordinatorRef.current = new AutosaveCoordinator(async payload => {
      const [campaign, ...sessionParts] = payload.scope.split(":");
      const sid = sessionParts.join(":");
      const saved = await api<JournalSession>(
        `${baseFor(Number(campaign))}/sessions/${encodeURIComponent(sid)}/notes`,
        json("PUT", { revision: payload.revision, notes: payload.notes }),
      );
      return { revision: saved.revision, notes: saved.notes };
    }, (status, error) => {
      if (!mountedRef.current) return;
      setNotesState(status);
      setNotesError(error);
      setNotesConflict(status === "failed" && (/\b409\b/.test(error) || /stale revision/i.test(error)));
    });
  }

  const coordinator = coordinatorRef.current;
  const hasManualDrafts = !!detail?.imports.some(item => {
    const draft = manualDrafts[item.id];
    return draft !== undefined && draft !== (item.editedText ?? item.reviewed);
  });
  const manualDraftsDirtyRef = useRef(hasManualDrafts);
  manualDraftsDirtyRef.current = hasManualDrafts;
  const summaryDirtyRef = useRef(summaryDirty);
  summaryDirtyRef.current = summaryDirty;
  const summaryBusyRef = useRef(summaryBusy);
  summaryBusyRef.current = summaryBusy;
  const manualDraftIsDirty = (item: JournalImport) =>
    manualDrafts[item.id] !== undefined && manualDrafts[item.id] !== (item.editedText ?? item.reviewed);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(s => s.title.toLowerCase().includes(q) || s.date.toLowerCase().includes(q));
  }, [sessions, searchQuery]);

  const headerChanged = !!detail && (sessionTitle.trim() !== detail.session.title || sessionDate !== detail.session.date);

  const fileCount = (detail?.imports.length ?? 0) + (detail?.recordings.length ?? 0);
  const unreviewedFixesCount = useMemo(() => {
    if (!detail) return 0;
    return detail.imports.reduce((sum, item) => {
      const decidedIds = new Set(item.decisions.map(d => d.suggestionId));
      return sum + item.suggestions.filter(s => !decidedIds.has(s.id)).length;
    }, 0);
  }, [detail]);

  const notesByteLength = useMemo(() => new TextEncoder().encode(notes).length, [notes]);

  const refreshSessions = useCallback(async () => {
    if (!campaignId) return;
    const generation = campaignGenerationRef.current;
    const requestId = ++sessionListRequestRef.current;
    const result = await api<JournalSession[]>(`${base}/sessions`);
    if (!mountedRef.current || generation !== campaignGenerationRef.current || requestId !== sessionListRequestRef.current) return;
    setSessions(result);
  }, [base, campaignId]);

  const loadDetail = useCallback(async (sid: string, generation = campaignGenerationRef.current, selectionToken?: number) => {
    const result = await api<SessionDetail>(`${base}/sessions/${encodeURIComponent(sid)}`);
    if (!mountedRef.current || generation !== campaignGenerationRef.current || (selectionToken !== undefined && selectionToken !== selectionRequestRef.current)) return false;
    if (!coordinator.setScope(`${campaignId}:${sid}`, result.session.revision, result.session.notes)) {
      return false;
    }
    setDetail(result);
    setSessionTitle(result.session.title);
    setSessionDate(result.session.date);
    setNotes(result.session.notes);
    setNotesState("saved");
    setNotesError("");
    setNotesConflict(false);
    setManualDrafts(Object.fromEntries(result.imports.map(item => [item.id, item.editedText ?? item.reviewed])));
    setExpandedImport(current => (current && result.imports.some(i => i.id === current) ? current : result.imports[0]?.id ?? null));
    return true;
  }, [base, campaignId, coordinator]);

  useEffect(() => {
    if (workspaceCampaignId === campaignId) return;
    if (coordinator.isDirty || coordinator.isSaving || hasManualDrafts || summaryDirtyRef.current || summaryBusyRef.current || busy) return;
    selectionPendingRef.current = false;
    setSelectionPending(false);
    setWorkspaceCampaignId(campaignId);
    setCapability(null); setCapError(""); setSessions([]); setSelected(null); setDetail(null); setReferences([]); setAliases([]);
  }, [busy, campaignId, coordinator, hasManualDrafts, notesState, summaryBusy, summaryDirty, workspaceCampaignId]);

  useEffect(() => {
    if (workspaceCampaignId !== campaignId) return;
    let live = true;
    setCapability(null); setCapError("");
    if (!campaignId) return () => { live = false; };
    const generation = campaignGenerationRef.current;
    api<Capability>(`${base}/capabilities`)
      .then(value => { if (live && generation === campaignGenerationRef.current) setCapability(value); })
      .catch(error => { if (live && generation === campaignGenerationRef.current) setCapError(error instanceof Error ? error.message : "Could not open the journal."); });
    return () => { live = false; };
  }, [base, campaignId, workspaceCampaignId]);

  useEffect(() => {
    if (!capability?.available || !campaignId) return;
    let live = true;
    const generation = campaignGenerationRef.current;
    const requestId = ++sessionListRequestRef.current;
    Promise.all([
      api<JournalSession[]>(`${base}/sessions`),
      api<Reference[]>(`${base}/references`),
      api<Alias[]>(`${base}/aliases`),
    ])
      .then(([s, r, a]) => {
        if (live && generation === campaignGenerationRef.current && requestId === sessionListRequestRef.current) {
          setSessions(s);
          setReferences(r);
          setAliases(a);
          setLoadError("");
        }
      })
      .catch(error => {
        if (live && generation === campaignGenerationRef.current && requestId === sessionListRequestRef.current) {
          setLoadError(error instanceof Error ? error.message : "Could not load your journal entries.");
        }
      });
    return () => { live = false; };
  }, [base, campaignId, capability]);

  useEffect(() => {
    mountedRef.current = true;
    coordinator.activate();
    return () => {
      mountedRef.current = false;
      coordinator.dispose();
    };
  }, [coordinator]);

  const flushNotes = useCallback(() => coordinator.flush(), [coordinator]);

  const downloadNotesCopy = () => {
    const text = coordinator.currentValue;
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${(detail?.session.title || "journal-notes").replace(/[^a-z0-9-_]+/gi, "-")}-draft.txt`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const saveManualDrafts = async (_isCurrent: () => boolean = () => true) => {
    const active = detailRef.current;
    if (!active) return;
    const draftImports = active.imports.filter(item => {
      const draft = manualDrafts[item.id];
      return draft !== undefined && draft !== (item.editedText ?? item.reviewed);
    });
    for (const item of draftImports) {
      const text = manualDrafts[item.id] ?? item.reviewed;
      const updated = await api<JournalImport>(
        `${baseFor(active.session.campaignId)}/sessions/${encodeURIComponent(active.session.id)}/imports/${encodeURIComponent(item.id)}/edit`,
        json("PUT", { revision: item.revision, text }),
      );
      if (!mountedRef.current || detailRef.current?.session.id !== active.session.id || detailRef.current.session.campaignId !== active.session.campaignId) return;
      setDetail(previous => previous?.session.id === active.session.id ? { ...previous, imports: previous.imports.map(value => value.id === updated.id ? updated : value) } : previous);
      setManualDrafts(previous => ({ ...previous, [item.id]: updated.editedText ?? updated.reviewed }));
    }
  };

  const guardNavigation = async () => {
    if (summaryDirtyRef.current || summaryBusyRef.current) {
      setToastError("Save or discard your Recap edits before leaving.");
      return false;
    }
    if (busyRef.current) {
      setToastError("Wait a moment for your change to finish saving.");
      return false;
    }
    if (coordinator.currentStatus === "failed") {
      setToastError("Your notes didn't finish saving. Download a copy or retry saving before leaving.");
      return false;
    }
    if (coordinator.isDirty && !coordinator.isSaving) void flushNotes();
    for (let attempt = 0; coordinator.isSaving && attempt < 250; attempt++) await new Promise(resolve => window.setTimeout(resolve, 40));
    if (coordinator.isSaving || coordinator.isDirty) {
      setToastError("Still saving your notes — your draft stays open so nothing is lost.");
      return false;
    }
    if (manualDraftsDirtyRef.current) {
      setToastError("Save or discard your edited file text before leaving.");
      return false;
    }
    return true;
  };

  const requestPanelClose = async () => {
    if (await guardNavigation()) onClose?.();
  };

  useNavigationBlocker(guardNavigation);

  useEffect(() => {
    if (!registerCloseRequest) return;
    registerCloseRequest(() => { void requestPanelClose(); });
    return () => registerCloseRequest(null);
  }, [registerCloseRequest, coordinator, hasManualDrafts, notesState]);

  const discardManualDrafts = () => {
    if (!detail || !window.confirm("Discard unsaved text edits? Your original files and saved edits stay safe.")) return;
    setManualDrafts(Object.fromEntries(detail.imports.map(item => [item.id, item.editedText ?? item.reviewed])));
  };

  const discardManualDraft = (item: JournalImport) => {
    setManualDrafts(previous => ({ ...previous, [item.id]: item.editedText ?? item.reviewed }));
  };

  const reloadServerNotes = () => {
    if (!detail || !window.confirm("Replace your unsaved notes with the latest saved version? Download a copy first if you want to keep what you typed.")) return;
    void run(async isCurrent => {
      const fresh = await api<SessionDetail>(`${base}/sessions/${encodeURIComponent(detail.session.id)}`);
      if (!isCurrent() || detailRef.current?.session.id !== detail.session.id) return;
      if (!coordinator.reload(fresh.session.revision, fresh.session.notes)) throw new Error("A save is still finishing. Try again in a moment.");
      setDetail(fresh); setNotes(fresh.session.notes); setSessionTitle(fresh.session.title); setSessionDate(fresh.session.date);
      setNotesConflict(false); setNotesError("");
    });
  };

  const reconcileDraft = () => {
    if (!detail) return;
    void run(async isCurrent => {
      const fresh = await api<SessionDetail>(`${base}/sessions/${encodeURIComponent(detail.session.id)}`);
      if (!isCurrent() || detailRef.current?.session.id !== detail.session.id) return;
      setDetail(fresh);
      await coordinator.reconcile(fresh.session.revision);
      if (coordinator.isDirty && !coordinator.isSaving) throw new Error("Your notes were updated elsewhere again. Download a copy or click Save my version once more.");
    });
  };

  const reconcilePreviousCampaignDraft = () => {
    const [previousCampaign, ...sessionParts] = coordinator.currentScope.split(":");
    const sid = sessionParts.join(":");
    if (!previousCampaign || !sid) return;
    void run(async isCurrent => {
      const fresh = await api<SessionDetail>(`${baseFor(Number(previousCampaign))}/sessions/${encodeURIComponent(sid)}`);
      if (!isCurrent()) return;
      await coordinator.reconcile(fresh.session.revision);
    });
  };

  const discardPreviousCampaignDraft = () => {
    if (!window.confirm("Discard unsaved edits from your previous campaign and switch?")) return;
    if (!coordinator.discard()) { setToastError("A save is still finishing. Wait a second before switching."); return; }
    setNotes("");
    if (detail) setManualDrafts(Object.fromEntries(detail.imports.map(item => [item.id, item.editedText ?? item.reviewed])));
  };

  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (coordinator.isDirty || coordinator.isSaving || hasManualDrafts || summaryDirtyRef.current || summaryBusyRef.current || busyRef.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [coordinator, hasManualDrafts]);

  useEffect(() => {
    const handler = (event: MouseEvent) => {
      if (bypassAnchorRef.current) { bypassAnchorRef.current = false; return; }
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      let url: URL;
      try { url = new URL(anchor.href, window.location.href); } catch { return; }
      if (url.origin !== window.location.origin) return;
      if (!coordinator.isDirty && !coordinator.isSaving && !hasManualDrafts && !summaryDirtyRef.current && !summaryBusyRef.current && !busyRef.current) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      void guardNavigation().then(allowed => {
        if (allowed && mountedRef.current && anchor.isConnected) {
          bypassAnchorRef.current = true;
          anchor.click();
        } else bypassAnchorRef.current = false;
      });
    };
    document.addEventListener("click", handler, true);
    return () => document.removeEventListener("click", handler, true);
  });

  const run = async (action: (isCurrent: () => boolean) => Promise<void>, allowSelection = false) => {
    if (busyRef.current || (selectionPendingRef.current && !allowSelection)) return;
    const generation = campaignGenerationRef.current;
    busyRef.current = true;
    setToastError(""); setBusy(true);
    const isCurrent = () => mountedRef.current && generation === campaignGenerationRef.current;
    try { await action(isCurrent); } catch (error) { if (isCurrent()) setToastError(error instanceof Error ? error.message : "Something went wrong. Please try again."); }
    finally { busyRef.current = false; if (mountedRef.current) setBusy(false); }
  };

  const selectSession = async (sid: string) => {
    if (busyRef.current || selectionPendingRef.current) return;
    if (summaryDirtyRef.current || summaryBusyRef.current) { setToastError("Save or discard your Recap changes before opening another entry."); return; }
    if (hasManualDrafts) { setToastError("Save or discard your edited file text before opening another entry."); return; }
    const generation = campaignGenerationRef.current;
    const requestToken = ++selectionRequestRef.current;
    selectionPendingRef.current = true;
    setSelectionPending(true);
    if (coordinator.isDirty || coordinator.isSaving) {
      if (coordinator.currentStatus === "failed") {
        setToastError("Your notes didn't finish saving. Download a copy or retry saving before switching entries.");
        selectionPendingRef.current = false; setSelectionPending(false);
        return;
      }
      if (coordinator.isDirty && !coordinator.isSaving) void flushNotes();
      for (let attempt = 0; coordinator.isSaving && attempt < 250; attempt++) await new Promise(resolve => window.setTimeout(resolve, 40));
      if (generation !== campaignGenerationRef.current || requestToken !== selectionRequestRef.current) { selectionPendingRef.current = false; setSelectionPending(false); return; }
      if (coordinator.isSaving) { selectionPendingRef.current = false; setSelectionPending(false); return; }
      if (coordinator.isDirty) {
        setToastError("Still saving your notes — download a copy or retry saving before switching entries.");
        selectionPendingRef.current = false; setSelectionPending(false);
        return;
      }
    }
    setSelected(sid); setDetail(null); setActiveTab("notes");
    await run(async isCurrent => {
      const loaded = await loadDetail(sid, generation, requestToken);
      if (isCurrent() && loaded) setSelected(sid);
    }, true);
    if (requestToken === selectionRequestRef.current) { selectionPendingRef.current = false; setSelectionPending(false); }
  };

  const createSession = () => run(async isCurrent => {
    if (summaryDirtyRef.current || summaryBusyRef.current) throw new Error("Save or discard your Recap changes before creating a new entry.");
    const created = await api<JournalSession>(`${base}/sessions`, json("POST", { title: newTitle.trim(), date: newDate }));
    if (!isCurrent()) return;
    const generation = campaignGenerationRef.current;
    const requestToken = ++selectionRequestRef.current;
    setNewTitle("");
    setShowNewForm(false);
    await refreshSessions();
    if (isCurrent() && await loadDetail(created.id, generation, requestToken)) {
      setSelected(created.id);
      setActiveTab("notes");
    }
  });

  const updateSession = () => run(async isCurrent => {
    if (!detail) return;
    const sessionId = detail.session.id;
    const saved = await api<JournalSession>(`${base}/sessions/${encodeURIComponent(sessionId)}`, json("PATCH", { title: sessionTitle.trim(), date: sessionDate }));
    if (!isCurrent() || detailRef.current?.session.id !== sessionId) return;
    setDetail(prev => prev?.session.id === sessionId ? { ...prev, session: saved } : prev);
    await refreshSessions();
  });

  const deleteSession = (sid: string) => {
    if (!window.confirm("Delete this journal entry along with its notes, recap, uploaded files, and audio? This cannot be undone.")) return;
    void run(async isCurrent => {
      if (selected === sid && (coordinator.isDirty || coordinator.isSaving || hasManualDrafts || summaryDirtyRef.current || summaryBusyRef.current)) {
        if (summaryDirtyRef.current || summaryBusyRef.current) {
          setToastError("Save or discard your Recap changes before deleting this entry.");
          return;
        }
        if (coordinator.currentStatus === "failed" || hasManualDrafts) {
          setToastError("Finish or discard your unsaved edits before deleting this entry.");
          return;
        }
        if (coordinator.isDirty && !coordinator.isSaving) void flushNotes();
        for (let attempt = 0; coordinator.isSaving && attempt < 250; attempt++) await new Promise(resolve => window.setTimeout(resolve, 40));
        if (coordinator.isSaving) return;
        if (coordinator.isDirty) {
          setToastError("Wait for notes to finish saving before deleting this entry.");
          return;
        }
      }
      await api<void>(`${base}/sessions/${encodeURIComponent(sid)}`, { method: "DELETE" });
      if (!isCurrent()) return;
      if (selected === sid) { setSelected(null); setDetail(null); setManualDrafts({}); }
      await refreshSessions();
    });
  };

  const insertQuickSnippet = (snippet: string) => {
    const el = notesTextareaRef.current;
    if (!el) {
      const next = (notes ? `${notes}${snippet}` : snippet.trimStart());
      setNotes(next);
      coordinator.edit(next);
      return;
    }
    const start = el.selectionStart ?? notes.length;
    const end = el.selectionEnd ?? notes.length;
    const prefix = start === 0 ? snippet.trimStart() : snippet;
    const next = `${notes.slice(0, start)}${prefix}${notes.slice(end)}`;
    setNotes(next);
    coordinator.edit(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + prefix.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const saveImport = () => run(async isCurrent => {
    if (!detail) return;
    const sid = detail.session.id;
    if (new TextEncoder().encode(importText).length > MAX_TEXT_BYTES) throw new Error("Pasted text is too large (max ~250 KB). Try splitting it into two shorter entries.");
    const item = await api<JournalImport>(
      `${base}/sessions/${encodeURIComponent(sid)}/imports`,
      json("POST", { title: importTitle.trim(), kind: importKind, format: "text", text: importText }),
    );
    if (!isCurrent() || detailRef.current?.session.id !== sid) return;
    setDetail(previous => previous?.session.id === sid ? { ...previous, imports: [...previous.imports, item] } : previous);
    setManualDrafts(previous => ({ ...previous, [item.id]: item.editedText ?? item.reviewed }));
    setExpandedImport(item.id);
    setImportTitle("");
    setImportText("");
    setShowPasteBox(false);
  });

  const uploadTextFile = (file?: File) => file && run(async isCurrent => {
    if (!detail) return;
    const sid = detail.session.id;
    if (file.size > MAX_DOCUMENT_BYTES) throw new Error("Documents must be 10 MB or smaller.");
    if (!/\.(pdf|docx|txt|md|markdown)$/i.test(file.name)) {
      throw new Error("Please choose a PDF, Word (.docx), Text (.txt), Markdown (.md), or audio file.");
    }
    const item = await api<JournalImport>(`${base}/sessions/${encodeURIComponent(sid)}/imports/file`, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream", "x-file-name": encodeURIComponent(file.name), "x-import-kind": importKind },
      body: await file.arrayBuffer(),
    });
    if (!isCurrent() || detailRef.current?.session.id !== sid) return;
    setDetail(prev => prev?.session.id === sid ? { ...prev, imports: [...prev.imports, item] } : prev);
    setManualDrafts(previous => ({ ...previous, [item.id]: item.editedText ?? item.reviewed }));
    setExpandedImport(item.id);
  });

  const uploadAudio = (file?: File) => file && run(async isCurrent => {
    if (!detail) return;
    const sessionId = detail.session.id;
    if (file.size > MAX_AUDIO_BYTES) throw new Error("Audio files must be 20 MB or smaller.");
    const extensionType: Record<string, string> = { mp3: "audio/mpeg", m4a: "audio/mp4", mp4: "audio/mp4", wav: "audio/wav", ogg: "audio/ogg", webm: "audio/webm" };
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    const contentType = file.type || extensionType[extension];
    if (!contentType) throw new Error("That audio format isn't supported. Try MP3, M4A, WAV, Ogg, or WebM.");
    const fingerprint = `${campaignId}:${sessionId}:${file.name}:${file.size}:${file.lastModified}`;
    const uploadId = audioUploadIdsRef.current.get(fingerprint) ?? crypto.randomUUID();
    audioUploadIdsRef.current.set(fingerprint, uploadId);
    const record = await api<Recording>(`${base}/sessions/${encodeURIComponent(sessionId)}/recordings`, {
      method: "POST",
      headers: { "Content-Type": contentType, "x-file-name": encodeURIComponent(file.name), "x-upload-id": uploadId },
      body: await file.arrayBuffer(),
    });
    audioUploadIdsRef.current.delete(fingerprint);
    if (!isCurrent() || detailRef.current?.session.id !== sessionId) return;
    setDetail(prev => prev?.session.id === sessionId ? { ...prev, recordings: prev.recordings.some(value => value.id === record.id) ? prev.recordings : [...prev.recordings, record] } : prev);
  });

  const handleUnifiedUpload = (file?: File) => {
    if (!file) return;
    const isAudio = file.type.startsWith("audio/") || /\.(mp3|m4a|mp4|wav|ogg|webm)$/i.test(file.name);
    if (isAudio) void uploadAudio(file);
    else void uploadTextFile(file);
  };

  const decide = (item: JournalImport, suggestionId: string, referenceKey: string | null, allMatching?: boolean, undo?: boolean) => run(async isCurrent => {
    const updated = await api<JournalImport>(
      `${base}/sessions/${encodeURIComponent(item.sessionId)}/imports/${encodeURIComponent(item.id)}/decisions`,
      json("POST", { revision: item.revision, suggestionId, referenceKey, ...(allMatching ? { allMatching: true } : {}), ...(undo ? { undo: true } : {}) }),
    );
    if (!isCurrent() || detailRef.current?.session.id !== item.sessionId) return;
    setDetail(prev => prev?.session.id === item.sessionId ? { ...prev, imports: prev.imports.map(value => value.id === updated.id ? updated : value) } : prev);
    setManualDrafts(prev => ({ ...prev, [updated.id]: updated.editedText ?? updated.reviewed }));
  });

  const editImport = (item: JournalImport, text: string | null) => run(async isCurrent => {
    const updated = await api<JournalImport>(
      `${base}/sessions/${encodeURIComponent(item.sessionId)}/imports/${encodeURIComponent(item.id)}/edit`,
      json("PUT", { revision: item.revision, text }),
    );
    if (!isCurrent() || detailRef.current?.session.id !== item.sessionId) return;
    setDetail(prev => prev?.session.id === item.sessionId ? { ...prev, imports: prev.imports.map(value => value.id === updated.id ? updated : value) } : prev);
    setManualDrafts(prev => ({ ...prev, [updated.id]: updated.editedText ?? updated.reviewed }));
  });

  const saveAlias = (phrase: string, referenceKey: string) => run(async isCurrent => {
    const alias = await api<Alias>(`${base}/aliases`, json("POST", { phrase, referenceKey }));
    if (!isCurrent()) return;
    setAliases(prev => [...prev, alias]);
    setAliasPhrase("");
    setAliasKey("");
    setNicknamesOpen(true);
  });

  const updateAlias = (id: string) => run(async isCurrent => {
    const draft = aliasDrafts[id];
    if (!draft) return;
    const updated = await api<Alias>(`${base}/aliases/${encodeURIComponent(id)}`, json("PATCH", { phrase: draft.phrase, referenceKey: draft.referenceKey }));
    if (!isCurrent()) return;
    setAliases(prev => prev.map(value => value.id === id ? updated : value));
  });

  const deleteAlias = (id: string) => {
    if (!window.confirm("Remove this saved nickname?")) return;
    void run(async isCurrent => {
      await api<void>(`${base}/aliases/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (isCurrent()) setAliases(prev => prev.filter(value => value.id !== id));
    });
  };

  const deleteRecording = (recording: Recording) => {
    if (!window.confirm(`Delete audio recording “${recording.name}”?`)) return;
    void run(async isCurrent => {
      await api<void>(`${base}/sessions/${encodeURIComponent(recording.sessionId)}/recordings/${encodeURIComponent(recording.id)}`, { method: "DELETE" });
      if (isCurrent() && detailRef.current?.session.id === recording.sessionId) {
        setDetail(prev => prev?.session.id === recording.sessionId ? { ...prev, recordings: prev.recordings.filter(value => value.id !== recording.id) } : prev);
      }
    });
  };

  const rememberSuggestion = (phrase: string, key: string) => {
    setAliasPhrase(phrase);
    setAliasKey(key);
    setNicknamesOpen(true);
  };

  const selectedTitle = useMemo(() => sessions.find(s => s.id === selected)?.title, [sessions, selected]);

  return (
    <div className={`${embedded ? "min-h-full" : "min-h-[100dvh]"} bg-background text-foreground`}>
      {!embedded && (
        <header className="border-b border-border/70 bg-card/40">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
            <div>
              <Link href="/" className="mb-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary">
                <ArrowLeft className="h-3 w-3" /> Back to Campaigns
              </Link>
              <h1 className="flex items-center gap-2.5 text-2xl font-display sm:text-3xl">
                <BookOpen className="h-6 w-6 text-primary sm:h-7 sm:w-7" /> Journal
              </h1>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {workspaceCampaignId !== campaignId && detail
                  ? "Finish saving your previous campaign's draft before switching."
                  : activeCampaign
                    ? activeCampaign.name
                    : "Choose a campaign to open its journal"}
              </p>
            </div>
          </div>
        </header>
      )}

      {embedded && (
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-card/95 px-4 py-2.5 backdrop-blur">
          <div className="min-w-0">
            <p className="font-display text-base">Journal</p>
            <p className="truncate text-xs text-muted-foreground">
              {workspaceCampaignId !== campaignId && detail
                ? "Finish saving your previous draft first"
                : activeCampaign?.name ?? "No campaign selected"}
            </p>
          </div>
          <Button size="sm" variant="ghost" onClick={() => void requestPanelClose()}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      <main className={`mx-auto grid max-w-7xl gap-6 px-4 py-5 sm:px-5 sm:py-6 [overflow-wrap:anywhere] ${embedded ? "grid-cols-1" : "lg:grid-cols-[290px_minmax(0,1fr)]"}`}>
        {workspaceCampaignId !== campaignId ? (
          coordinator.isDirty || coordinator.isSaving || hasManualDrafts || summaryDirty || summaryBusy ? (
            <section role="alert" className="mx-auto max-w-2xl rounded-xl border border-destructive/40 bg-card p-6 lg:col-span-2">
              <LockKeyhole className="mb-3 h-7 w-7 text-primary" />
              <h2 className="font-display text-xl">You have unsaved edits in your previous campaign</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Your draft is safely paused here so nothing gets mixed into the new campaign. Save it or discard it before switching.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={downloadNotesCopy}>Download copy</Button>
                {notesConflict ? (
                  <Button size="sm" variant="outline" disabled={busy || coordinator.isSaving} onClick={reconcilePreviousCampaignDraft}>Save my version</Button>
                ) : (
                  <Button size="sm" variant="outline" disabled={busy || coordinator.isSaving} onClick={() => void flushNotes()}>Save notes</Button>
                )}
                {hasManualDrafts && <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(saveManualDrafts)}>Save edited files</Button>}
                {hasManualDrafts && <Button size="sm" variant="ghost" disabled={busy} onClick={discardManualDrafts}>Discard file edits</Button>}
                <Button size="sm" variant="ghost" disabled={busy || coordinator.isSaving || summaryDirty || summaryBusy} onClick={discardPreviousCampaignDraft}>Discard and switch</Button>
              </div>
              {selected && detail && (summaryDirty || summaryBusy) && (
                <div className="mt-5 border-t border-border pt-4">
                  <SessionSummary
                    key={`${detail.session.campaignId}:${detail.session.id}`}
                    campaignId={detail.session.campaignId}
                    sessionId={detail.session.id}
                    sourceRevisionKey={`${coordinator.currentRevision}:${detail.session.title}:${detail.session.date}:${detail.imports.map(item => `${item.id}-${item.revision}`).join(",")}`}
                    onUnsavedChange={(dirty, inFlight) => {
                      summaryDirtyRef.current = dirty;
                      summaryBusyRef.current = inFlight;
                      setSummaryDirty(dirty);
                      setSummaryBusy(inFlight);
                    }}
                  />
                </div>
              )}
            </section>
          ) : (
            <div className="animate-pulse rounded-xl border border-border p-8 lg:col-span-2">
              <div className="h-4 w-1/3 rounded bg-muted" />
            </div>
          )
        ) : !campaignId ? (
          <div className="rounded-xl border border-dashed border-border p-10 text-center lg:col-span-2">
            <BookOpen className="mx-auto mb-3 h-8 w-8 text-primary" />
            <h2 className="font-display text-xl">Choose a campaign first</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">Each campaign has its own private journal.</p>
            <Link href="/campaigns" className="mt-4 inline-block text-sm font-medium text-primary underline">Go to Campaigns</Link>
          </div>
        ) : (
          <>
            {/* Left Sidebar: Entry list, + New entry button, and Search */}
            <aside className="space-y-3">
              {capError && (
                <div role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm">
                  {capError}{" "}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      const generation = campaignGenerationRef.current;
                      setCapError("");
                      setCapability(null);
                      void api<Capability>(`${base}/capabilities`)
                        .then(value => { if (generation === campaignGenerationRef.current) setCapability(value); })
                        .catch(e => { if (generation === campaignGenerationRef.current) setCapError(String(e)); });
                    }}
                  >
                    <RefreshCw className="mr-1 h-3 w-3" /> Try again
                  </Button>
                </div>
              )}

              {capability?.available && (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg">
                      Entries <span className="ml-1 text-xs font-normal text-muted-foreground">({sessions.length})</span>
                    </h2>
                    <Button
                      size="sm"
                      disabled={busy || hasManualDrafts || coordinator.isDirty || coordinator.isSaving || summaryDirty || summaryBusy}
                      onClick={() => setShowNewForm(v => !v)}
                    >
                      <Plus className="mr-1 h-4 w-4" /> New entry
                    </Button>
                  </div>

                  {showNewForm && (
                    <form
                      onSubmit={e => { e.preventDefault(); if (newTitle.trim()) void createSession(); }}
                      className="space-y-2.5 rounded-xl border border-primary/30 bg-card/60 p-3.5 shadow-sm"
                    >
                      <div>
                        <Label htmlFor="session-title" className="text-xs">Entry title</Label>
                        <Input
                          id="session-title"
                          autoFocus
                          className="mt-1"
                          value={newTitle}
                          maxLength={150}
                          onChange={e => setNewTitle(e.target.value)}
                          placeholder="Session 6 — Hollowbridge"
                        />
                      </div>
                      <div>
                        <Label htmlFor="session-date" className="text-xs">Date</Label>
                        <Input
                          id="session-date"
                          type="date"
                          className="mt-1"
                          value={newDate}
                          onChange={e => setNewDate(e.target.value)}
                        />
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <Button type="submit" size="sm" className="flex-1" disabled={busy || !newTitle.trim()}>Create</Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => setShowNewForm(false)}>Cancel</Button>
                      </div>
                    </form>
                  )}

                  {sessions.length > 0 && (
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        aria-label="Search journal entries"
                        placeholder="Search entries…"
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="h-9 pl-8 text-sm"
                      />
                    </div>
                  )}

                  {loadError && (
                    <div className="rounded-lg border border-destructive/40 p-3 text-sm">
                      {loadError}
                      <Button size="sm" variant="ghost" onClick={() => void run(refreshSessions)}>Try again</Button>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {filteredSessions.map(session => {
                      const isSelected = selected === session.id;
                      return (
                        <div
                          key={session.id}
                          className={`group flex items-center gap-2 rounded-lg border px-3 py-2.5 transition-colors ${
                            isSelected
                              ? "border-primary/50 bg-primary/10 shadow-sm"
                              : "border-border/60 bg-card/30 hover:bg-card/70"
                          }`}
                        >
                          <button
                            disabled={busy || selectionPending || summaryDirty || summaryBusy}
                            className="min-w-0 flex-1 text-left disabled:opacity-60"
                            onClick={() => void selectSession(session.id)}
                          >
                            <span className="block truncate text-sm font-semibold">{session.title}</span>
                            <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                              <Clock3 className="h-3 w-3" />{session.date}
                            </span>
                          </button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 opacity-60 transition-opacity group-hover:opacity-100"
                            disabled={busy || selectionPending || (isSelected && (summaryDirty || summaryBusy))}
                            aria-label={`Delete ${session.title}`}
                            onClick={() => deleteSession(session.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                          </Button>
                        </div>
                      );
                    })}

                    {!sessions.length && !loadError && (
                      <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                        No entries yet. Click <strong>New entry</strong> above to start your journal.
                      </div>
                    )}

                    {sessions.length > 0 && !filteredSessions.length && (
                      <p className="py-4 text-center text-xs text-muted-foreground">No entries match “{searchQuery}”.</p>
                    )}
                  </div>
                </>
              )}
            </aside>

            {/* Right Main Notebook Workspace */}
            <div className="min-w-0 space-y-4">
              {!capability && !capError && (
                <div className="animate-pulse space-y-3 rounded-xl border border-border bg-card/40 p-7">
                  <div className="h-5 w-1/3 rounded bg-muted" />
                  <div className="h-3 w-2/3 rounded bg-muted" />
                </div>
              )}

              {capability && !capability.available && <CapabilityLock reason={capability.reason} />}

              {capability?.available && toastError && (
                <div role="alert" className="flex items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm">
                  <span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 shrink-0" />{toastError}</span>
                  <button onClick={() => setToastError("")} aria-label="Dismiss"><X className="h-4 w-4" /></button>
                </div>
              )}

              {capability?.available && !selected && (
                <div className="flex min-h-[380px] flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/20 p-8 text-center">
                  <BookOpen className="mb-3 h-10 w-10 text-primary/70" />
                  <h2 className="font-display text-2xl">Open your campaign notebook</h2>
                  <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
                    Pick an entry on the left — or start a new one — to jot down live notes, write a quick recap, or attach session files and audio.
                  </p>
                  <Button className="mt-5" size="sm" onClick={() => setShowNewForm(true)}>
                    <Plus className="mr-1.5 h-4 w-4" /> Start a new entry
                  </Button>
                </div>
              )}

              {capability?.available && selected && detail && (
                <div key={`${campaignId}:${selected}`} className="overflow-hidden rounded-xl border border-border bg-card/40 shadow-sm">
                  {/* Clean Entry Header */}
                  <div className="border-b border-border/70 bg-card/60 px-5 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <Input
                          id="edit-session-title"
                          value={sessionTitle}
                          maxLength={150}
                          onChange={e => setSessionTitle(e.target.value)}
                          aria-label="Entry title"
                          className="h-auto border-0 bg-transparent px-0 py-0 font-display text-2xl font-semibold shadow-none focus-visible:ring-0"
                        />
                        <div className="mt-2 flex flex-wrap items-center gap-2.5">
                          <Input
                            id="edit-session-date"
                            type="date"
                            aria-label="Entry date"
                            className="h-8 w-auto text-xs"
                            value={sessionDate}
                            onChange={e => setSessionDate(e.target.value)}
                          />
                          {headerChanged && (
                            <Button size="sm" className="h-8" disabled={busy || !sessionTitle.trim()} onClick={updateSession}>
                              Save title &amp; date
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 rounded-full border border-border/70 bg-background/60 px-3 py-1 text-xs text-muted-foreground">
                        {notesState === "saving" ? (
                          <>Saving…</>
                        ) : notesState === "failed" ? (
                          <span className="text-destructive">Save issue</span>
                        ) : (
                          <><Check className="h-3.5 w-3.5 text-primary" /> Saved</>
                        )}
                      </div>
                    </div>

                    {/* 3 Clean Top Tabs: Notes, Recap, Files & Audio */}
                    <div role="tablist" aria-label="Journal entry sections" className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-border/50 pt-3">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "notes"}
                        onClick={() => setActiveTab("notes")}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                          activeTab === "notes"
                            ? "bg-primary/15 text-primary shadow-sm"
                            : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                        }`}
                      >
                        <NotebookPen className="h-4 w-4" /> Notes
                      </button>

                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "recap"}
                        onClick={() => setActiveTab("recap")}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                          activeTab === "recap"
                            ? "bg-primary/15 text-primary shadow-sm"
                            : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                        }`}
                      >
                        <BookOpen className="h-4 w-4" /> Recap
                        {summaryDirty && <span className="h-2 w-2 rounded-full bg-primary" title="Unsaved recap changes" />}
                      </button>

                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "files"}
                        onClick={() => setActiveTab("files")}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                          activeTab === "files"
                            ? "bg-primary/15 text-primary shadow-sm"
                            : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                        }`}
                      >
                        <FileText className="h-4 w-4" /> Files &amp; Audio
                        {fileCount > 0 && (
                          <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[11px] text-secondary-foreground">{fileCount}</span>
                        )}
                        {unreviewedFixesCount > 0 && (
                          <span className="rounded-full bg-primary/20 px-1.5 py-0.5 text-[11px] font-semibold text-primary">
                            {unreviewedFixesCount} fix{unreviewedFixesCount === 1 ? "" : "es"}
                          </span>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Tab Content */}
                  <div className="p-5">
                    {/* TAB 1: NOTES */}
                    <div role="tabpanel" aria-label="Notes" className={activeTab === "notes" ? "space-y-3" : "hidden"}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="mr-1 text-xs text-muted-foreground">Quick add:</span>
                          {QUICK_INSERTS.map(chip => (
                            <button
                              key={chip.label}
                              type="button"
                              disabled={busy || selectionPending}
                              onClick={() => insertQuickSnippet(chip.snippet)}
                              className="rounded-full border border-border/70 bg-background/60 px-2.5 py-1 text-xs font-medium text-foreground/90 transition-colors hover:border-primary/50 hover:bg-primary/10 hover:text-primary disabled:opacity-50"
                            >
                              {chip.label}
                            </button>
                          ))}
                        </div>
                        {notesByteLength > MAX_TEXT_BYTES * 0.8 && (
                          <span className="text-xs text-muted-foreground">
                            {Math.round((notesByteLength / MAX_TEXT_BYTES) * 100)}% of note space used
                          </span>
                        )}
                      </div>

                      <textarea
                        ref={notesTextareaRef}
                        disabled={busy || selectionPending}
                        aria-label="Journal notes"
                        className={`${embedded ? "min-h-[300px]" : "min-h-[420px]"} w-full resize-y rounded-xl border border-border/80 bg-background/70 p-4 text-sm leading-7 outline-none focus:border-primary/60 disabled:opacity-70`}
                        value={notes}
                        onChange={e => {
                          const value = e.target.value;
                          setNotes(value);
                          coordinator.edit(value);
                        }}
                        placeholder="Jot down what happens at the table — NPCs met, clues found, funny quotes, or reminders for next time. Everything saves automatically as you type."
                      />

                      {notesState === "failed" && (
                        <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3.5 text-sm">
                          <p className="text-destructive">
                            {notesConflict
                              ? "These notes were updated somewhere else while you were typing. Your text is still right here and hasn't been lost."
                              : notesError || "Could not save your notes right now."}
                          </p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <Button size="sm" variant="outline" onClick={downloadNotesCopy}>Download my copy</Button>
                            {notesConflict ? (
                              <Button size="sm" variant="outline" onClick={reconcileDraft}>Keep my version</Button>
                            ) : (
                              <Button size="sm" variant="outline" onClick={() => void flushNotes()}>Try saving again</Button>
                            )}
                            <Button size="sm" variant="ghost" onClick={reloadServerNotes}>
                              {notesConflict ? "Load the other version" : "Reload last saved"}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* TAB 2: RECAP (kept mounted so unsaved recap edits survive tab switches) */}
                    <div role="tabpanel" aria-label="Recap" className={activeTab === "recap" ? "" : "hidden"}>
                      <SessionSummary
                        key={`${detail.session.campaignId}:${detail.session.id}`}
                        campaignId={detail.session.campaignId}
                        sessionId={detail.session.id}
                        sourceRevisionKey={`${coordinator.currentRevision}:${detail.session.title}:${detail.session.date}:${detail.imports.map(item => `${item.id}-${item.revision}`).join(",")}`}
                        onUnsavedChange={(dirty, inFlight) => {
                          summaryDirtyRef.current = dirty;
                          summaryBusyRef.current = inFlight;
                          setSummaryDirty(dirty);
                          setSummaryBusy(inFlight);
                        }}
                      />
                    </div>

                    {/* TAB 3: FILES & AUDIO */}
                    <div role="tabpanel" aria-label="Files and Audio" className={activeTab === "files" ? "space-y-5" : "hidden"}>
                      {/* Simple Add Action Bar */}
                      <section className="rounded-xl border border-border/70 bg-background/40 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h2 className="font-display text-lg">Add notes, documents, or audio</h2>
                            <p className="text-xs text-muted-foreground">
                              Upload PDF, Word, text files (up to 10 MB), or audio recordings (up to 20 MB), or paste a transcript.
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <label
                              aria-disabled={demo}
                              className={`inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity ${
                                demo ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:opacity-90"
                              }`}
                            >
                              <Upload className="h-4 w-4" /> Upload file or audio
                              <input
                                className="sr-only"
                                type="file"
                                aria-label="Upload document or audio recording"
                                accept=".pdf,.docx,.txt,.md,.markdown,audio/*,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
                                disabled={busy || demo}
                                onChange={e => { handleUnifiedUpload(e.target.files?.[0]); e.target.value = ""; }}
                              />
                            </label>
                            <Button size="sm" variant="outline" className="h-9" onClick={() => setShowPasteBox(v => !v)}>
                              <ClipboardPaste className="mr-1.5 h-4 w-4" /> Paste text
                            </Button>
                          </div>
                        </div>

                        {demo && (
                          <p className="mt-2.5 text-xs text-muted-foreground">
                            File and audio uploads are turned off in the public demo, but you can test pasting text and name cleanup below.
                          </p>
                        )}

                        {showPasteBox && (
                          <div className="mt-4 space-y-2.5 border-t border-border/60 pt-4">
                            <div className="flex flex-wrap gap-2">
                              <Input
                                placeholder="Give this note a title (e.g. Echo Transcript)"
                                aria-label="Pasted note title"
                                value={importTitle}
                                onChange={e => setImportTitle(e.target.value)}
                                className="min-w-[200px] flex-1"
                              />
                              <select
                                aria-label="Note type"
                                className="h-10 rounded-md border border-border bg-background px-3 text-sm"
                                value={importKind}
                                onChange={e => setImportKind(e.target.value as "transcript" | "summary")}
                              >
                                <option value="transcript">Transcript</option>
                                <option value="summary">Summary</option>
                              </select>
                            </div>
                            <textarea
                              className="min-h-32 w-full rounded-lg border border-border bg-background/70 p-3 text-sm leading-6 outline-none focus:border-primary/60"
                              placeholder="Paste your transcript or session notes here…"
                              value={importText}
                              onChange={e => setImportText(e.target.value)}
                            />
                            <div className="flex items-center gap-2">
                              <Button size="sm" disabled={busy || !importTitle.trim() || !importText.trim()} onClick={saveImport}>
                                Add to entry
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => setShowPasteBox(false)}>Cancel</Button>
                            </div>
                          </div>
                        )}
                      </section>

                      {/* Audio Recordings */}
                      {detail.recordings.length > 0 && (
                        <section className="space-y-2">
                          <h3 className="flex items-center gap-2 font-display text-base">
                            <FileAudio className="h-4 w-4 text-primary" /> Audio recordings
                          </h3>
                          <div className="space-y-2">
                            {detail.recordings.map(recording => (
                              <div key={recording.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-background/40 px-3.5 py-2.5 text-sm">
                                <span className="min-w-0 truncate font-medium">
                                  {recording.name}{" "}
                                  <small className="font-normal text-muted-foreground">· {(recording.size / 1024 / 1024).toFixed(1)} MB</small>
                                </span>
                                <div className="flex items-center gap-2">
                                  <audio
                                    controls
                                    preload="none"
                                    className="h-8 max-w-52"
                                    src={`${base}/sessions/${encodeURIComponent(recording.sessionId)}/recordings/${encodeURIComponent(recording.id)}`}
                                    onError={() => setToastError(`Could not play “${recording.name}”.`)}
                                  />
                                  <Button size="icon" variant="ghost" aria-label={`Delete ${recording.name}`} onClick={() => deleteRecording(recording)}>
                                    <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </section>
                      )}

                      {/* Uploaded & Pasted Notes */}
                      <section className="space-y-3">
                        <h3 className="font-display text-base">Uploaded &amp; pasted notes</h3>
                        {!detail.imports.length ? (
                          <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                            No files or transcripts added to this entry yet.
                          </div>
                        ) : (
                          detail.imports.map(item => {
                            const isOpen = expandedImport === item.id;
                            const showCompare = !!compareOpen[item.id];
                            const showManual = !!manualEditOpen[item.id] || manualDraftIsDirty(item);
                            const decidedIds = new Set(item.decisions.map(d => d.suggestionId));
                            const pendingCount = item.suggestions.filter(s => !decidedIds.has(s.id)).length;
                            const displayCopy = item.editedText ?? item.reviewed;

                            return (
                              <article key={item.id} className="overflow-hidden rounded-xl border border-border/80 bg-background/40">
                                <button
                                  type="button"
                                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-card/50"
                                  onClick={() => setExpandedImport(isOpen ? null : item.id)}
                                >
                                  <span className="flex min-w-0 flex-wrap items-center gap-2">
                                    <strong className="truncate text-sm">{item.title}</strong>
                                    <span className="rounded bg-secondary px-2 py-0.5 text-[10px] capitalize text-secondary-foreground">{item.kind}</span>
                                    {pendingCount > 0 && (
                                      <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">
                                        {pendingCount} name fix{pendingCount === 1 ? "" : "es"} to review
                                      </span>
                                    )}
                                  </span>
                                  <ChevronRight className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-90" : ""}`} />
                                </button>

                                {isOpen && (
                                  <div className="space-y-4 border-t border-border/60 p-4">
                                    {/* Toolbar for Cleaned Copy */}
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <p className="text-xs font-medium uppercase tracking-wider text-primary">
                                        {showCompare ? "Original vs. Cleaned copy" : "Cleaned copy"}
                                      </p>
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <Button
                                          size="sm"
                                          variant={showCompare ? "secondary" : "ghost"}
                                          className="h-8 text-xs"
                                          onClick={() => setCompareOpen(prev => ({ ...prev, [item.id]: !prev[item.id] }))}
                                        >
                                          <Columns2 className="mr-1.5 h-3.5 w-3.5" />
                                          {showCompare ? "Hide original" : "Compare with original"}
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant={showManual ? "secondary" : "ghost"}
                                          className="h-8 text-xs"
                                          onClick={() => setManualEditOpen(prev => ({ ...prev, [item.id]: !prev[item.id] }))}
                                        >
                                          <Pencil className="mr-1.5 h-3.5 w-3.5" />
                                          {showManual ? "Hide editor" : "Edit text"}
                                        </Button>
                                      </div>
                                    </div>

                                    {/* Cleaned copy (and optional side-by-side Original) */}
                                    <div className={`grid gap-3 ${showCompare ? "xl:grid-cols-2" : "grid-cols-1"}`}>
                                      {showCompare && (
                                        <div>
                                          <p className="mb-1.5 text-xs text-muted-foreground">Untouched original</p>
                                          {item.format === "markdown" ? (
                                            <div className="max-h-80 overflow-auto rounded-lg border border-border/60 bg-background/60 p-3 text-sm">
                                              <SafeMarkdown text={item.original} />
                                            </div>
                                          ) : (
                                            <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-lg border border-border/60 bg-background/60 p-3 font-sans text-sm leading-6">
                                              {item.original}
                                            </pre>
                                          )}
                                        </div>
                                      )}
                                      <div>
                                        {showCompare && <p className="mb-1.5 text-xs text-primary">Cleaned copy</p>}
                                        {item.format === "markdown" ? (
                                          <div className="max-h-80 overflow-auto rounded-lg border border-primary/25 bg-background/70 p-3 text-sm">
                                            <SafeMarkdown text={displayCopy} />
                                          </div>
                                        ) : (
                                          <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-lg border border-primary/25 bg-background/70 p-3 font-sans text-sm leading-6">
                                            {displayCopy}
                                          </pre>
                                        )}
                                      </div>
                                    </div>

                                    {/* Optional Manual Edit Box */}
                                    {showManual && (
                                      <div className="rounded-lg border border-border/70 bg-card/50 p-3.5">
                                        <p className="mb-1 text-sm font-medium">Edit cleaned text directly</p>
                                        <p className="mb-2 text-xs text-muted-foreground">
                                          Your untouched original always stays safe. While a manual edit is saved, automatic name-fix buttons pause until you reset.
                                        </p>
                                        <textarea
                                          disabled={busy}
                                          aria-label={`Edit text for ${item.title}`}
                                          className="min-h-28 w-full rounded-lg border border-border bg-background/70 p-3 text-sm leading-6 outline-none focus:border-primary/60 disabled:opacity-60"
                                          value={manualDrafts[item.id] ?? displayCopy}
                                          onChange={e => setManualDrafts(prev => ({ ...prev, [item.id]: e.target.value }))}
                                        />
                                        <div className="mt-2.5 flex flex-wrap gap-2">
                                          <Button size="sm" disabled={busy || !manualDraftIsDirty(item)} onClick={() => editImport(item, manualDrafts[item.id] ?? item.reviewed)}>
                                            Save text edit
                                          </Button>
                                          {manualDraftIsDirty(item) && (
                                            <Button size="sm" variant="outline" disabled={busy} onClick={() => discardManualDraft(item)}>
                                              Discard unsaved edit
                                            </Button>
                                          )}
                                          {item.editedText !== null && (
                                            <Button size="sm" variant="ghost" disabled={busy || manualDraftIsDirty(item)} onClick={() => editImport(item, null)}>
                                              Reset to name-fixed copy
                                            </Button>
                                          )}
                                        </div>
                                      </div>
                                    )}

                                    {/* Name Fixes */}
                                    {item.suggestions.length > 0 && (
                                      <div className="space-y-2.5 border-t border-border/60 pt-4">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <h4 className="font-display text-base">
                                            Name fixes ({item.suggestions.length})
                                          </h4>
                                          {(item.editedText !== null || manualDraftIsDirty(item)) && (
                                            <span className="text-xs text-orange-200">
                                              Reset your manual text edit above to use 1-click name fixes.
                                            </span>
                                          )}
                                        </div>
                                        {item.suggestions.map(suggestion => (
                                          <NameFixCard
                                            key={suggestion.id}
                                            suggestion={suggestion}
                                            item={item}
                                            disabled={busy || item.editedText !== null || manualDraftIsDirty(item)}
                                            onDecision={(sid, key, all, undo) => decide(item, sid, key, all, undo)}
                                            onRemember={(phrase, refKey) => rememberSuggestion(phrase, refKey)}
                                          />
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </article>
                            );
                          })
                        )}
                      </section>

                      {/* Collapsible Saved Nicknames (formerly Approved campaign aliases) */}
                      <section className="rounded-xl border border-border/70 bg-background/30">
                        <button
                          type="button"
                          onClick={() => setNicknamesOpen(v => !v)}
                          aria-expanded={nicknamesOpen}
                          className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-medium hover:bg-card/50"
                        >
                          <span className="flex items-center gap-2">
                            <Tag className="h-4 w-4 text-primary" />
                            Saved nicknames
                            <span className="text-xs font-normal text-muted-foreground">({aliases.length})</span>
                          </span>
                          <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${nicknamesOpen ? "rotate-180" : ""}`} />
                        </button>

                        {nicknamesOpen && (
                          <div className="space-y-3 border-t border-border/60 p-4">
                            <p className="text-xs text-muted-foreground">
                              Teach your campaign how transcripts usually misspell names (for example, “Vollo” → Volo) so future uploads suggest the right fix automatically.
                            </p>
                            <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                              <Input
                                aria-label="Misspelled name or nickname"
                                placeholder="Spelled as (e.g. Vollo)"
                                value={aliasPhrase}
                                onChange={e => setAliasPhrase(e.target.value)}
                              />
                              <select
                                aria-label="Actual campaign name"
                                className="h-10 rounded-md border border-border bg-background px-3 text-sm"
                                value={aliasKey}
                                onChange={e => setAliasKey(e.target.value)}
                              >
                                <option value="">Choose actual name…</option>
                                {references.map(ref => (
                                  <option value={ref.key} key={ref.key}>{ref.name} · {ref.source}</option>
                                ))}
                              </select>
                              <Button disabled={busy || !aliasPhrase.trim() || !aliasKey} onClick={() => saveAlias(aliasPhrase.trim(), aliasKey)}>
                                Save nickname
                              </Button>
                            </div>

                            {aliases.length > 0 && (
                              <div className="space-y-2 pt-1">
                                {aliases.map(alias => {
                                  const draft = aliasDrafts[alias.id] ?? alias;
                                  return (
                                    <div key={alias.id} className="grid gap-2 rounded-lg border border-border/60 bg-card/40 p-2.5 sm:grid-cols-[1fr_1fr_auto_auto]">
                                      <Input
                                        aria-label={`Nickname ${alias.phrase}`}
                                        value={draft.phrase}
                                        onChange={e => setAliasDrafts(prev => ({ ...prev, [alias.id]: { ...draft, phrase: e.target.value } }))}
                                      />
                                      <select
                                        aria-label={`Actual name for ${alias.phrase}`}
                                        className="h-10 rounded-md border border-border bg-background px-3 text-sm"
                                        value={draft.referenceKey}
                                        onChange={e => setAliasDrafts(prev => ({ ...prev, [alias.id]: { ...draft, referenceKey: e.target.value } }))}
                                      >
                                        {references.map(ref => (
                                          <option key={ref.key} value={ref.key}>{ref.name} · {ref.source}</option>
                                        ))}
                                      </select>
                                      <Button size="sm" variant="outline" onClick={() => updateAlias(alias.id)}>Save</Button>
                                      <Button size="icon" variant="ghost" aria-label={`Delete nickname ${alias.phrase}`} onClick={() => deleteAlias(alias.id)}>
                                        <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                                      </Button>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </section>
                    </div>
                  </div>
                </div>
              )}

              {capability?.available && selected && !detail && !busy && (
                <div className="rounded-xl border border-border p-5 text-sm text-muted-foreground">
                  Could not open {selectedTitle ?? "that entry"}.{" "}
                  <Button variant="outline" size="sm" className="ml-2" onClick={() => void run(async () => { await loadDetail(selected); })}>
                    Try again
                  </Button>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export default function Sessions() {
  return <JournalWorkspace />;
}

export function EmbeddedJournal({
  onClose,
  onRegisterCloseRequest,
}: {
  onClose: () => void;
  onRegisterCloseRequest: (request: (() => void) | null) => void;
}) {
  return <JournalWorkspace embedded onClose={onClose} registerCloseRequest={onRegisterCloseRequest} />;
}
