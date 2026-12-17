import { lazy, Suspense, useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { BookOpen, ChevronLeft, ChevronRight, FileText, LockKeyhole, Sparkles } from "lucide-react";
import { useCampaign } from "@/lib/campaignContext";
import { useWorkspaceAccount } from "@/lib/workspaceAccount";
import { SpellDrawer } from "@/components/spells/SpellDrawer";
import "./modules.css";

const ModuleReader = lazy(() => import("./ModuleReader").then(module => ({ default: module.ModuleReader })));
const EmbeddedJournal = lazy(() => import("@/pages/Sessions").then(module => ({ default: module.EmbeddedJournal })));

export type PulloutTab = "spells" | "sessions" | "module";
export type DrawerBroadcast = "none" | PulloutTab;

const TABS: { id: PulloutTab; label: string; Icon: typeof Sparkles }[] = [
  { id: "spells", label: "Spells", Icon: Sparkles },
  { id: "sessions", label: "Sessions", Icon: BookOpen },
  { id: "module", label: "Module", Icon: FileText },
];

export default function ModuleWorkspace({ children }: { children: ReactNode }) {
  const { activeCampaign, storageScope } = useCampaign();
  const account = useWorkspaceAccount();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<PulloutTab>("spells");
  const [spellsMounted, setSpellsMounted] = useState(false);
  const [width, setWidth] = useState(440);
  const [mobileViewport, setMobileViewport] = useState(() => window.matchMedia("(max-width: 767px)").matches);
  const journalCloseRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const state: DrawerBroadcast = open ? activeTab : "none";
    window.dispatchEvent(new CustomEvent<DrawerBroadcast>("fatebound:drawer-state", { detail: state }));
    if (open && activeTab === "spells") setSpellsMounted(true);
  }, [open, activeTab]);

  const requestCollapse = useCallback(() => {
    if (open && activeTab === "sessions" && journalCloseRef.current) {
      journalCloseRef.current();
      return;
    }
    setOpen(false);
  }, [open, activeTab]);

  const openOrToggleTab = useCallback((tab: PulloutTab, forceOpen = false) => {
    setOpen(prevOpen => {
      if (prevOpen && activeTab === tab && !forceOpen) return false;
      return true;
    });
    setActiveTab(tab);
  }, [activeTab]);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const update = () => setMobileViewport(query.matches);
    update();
    query.addEventListener("change", update);
    const toggleModule = () => openOrToggleTab("module", false);
    const showModule = () => openOrToggleTab("module", true);
    const toggleSpells = () => openOrToggleTab("spells", false);
    const showSpells = () => openOrToggleTab("spells", true);
    const toggleSessions = () => openOrToggleTab("sessions", false);
    const showSessions = () => openOrToggleTab("sessions", true);
    window.addEventListener("fatebound:module-toggle", toggleModule);
    window.addEventListener("fatebound:module-open", showModule);
    window.addEventListener("fatebound:spells-toggle", toggleSpells);
    window.addEventListener("fatebound:spells-open", showSpells);
    window.addEventListener("fatebound:sessions-toggle", toggleSessions);
    window.addEventListener("fatebound:sessions-open", showSessions);
    return () => {
      query.removeEventListener("change", update);
      window.removeEventListener("fatebound:module-toggle", toggleModule);
      window.removeEventListener("fatebound:module-open", showModule);
      window.removeEventListener("fatebound:spells-toggle", toggleSpells);
      window.removeEventListener("fatebound:spells-open", showSpells);
      window.removeEventListener("fatebound:sessions-toggle", toggleSessions);
      window.removeEventListener("fatebound:sessions-open", showSessions);
    };
  }, [openOrToggleTab]);

  const resizeStart = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    if (window.matchMedia("(max-width: 767px)").matches) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const startX = event.clientX;
    const startWidth = width;
    const move = (pointerEvent: PointerEvent) => {
      setWidth(Math.max(340, Math.min(window.innerWidth * 0.72, startWidth + startX - pointerEvent.clientX)));
    };
    const done = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", done);
      window.removeEventListener("pointercancel", done);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", done);
    window.addEventListener("pointercancel", done);
  }, [width]);

  const renderPulloutContent = (mobile: boolean) => (
    <div className="flex h-full w-full flex-col overflow-hidden bg-card">
      {/* Unified tab bar for Spells, Sessions, and Module */}
      <div
        role="tablist"
        aria-label="Reference pullout tools"
        className="flex shrink-0 items-center gap-1 border-b border-border bg-background/60 px-2 py-1.5"
      >
        <div className="flex min-w-0 flex-1 items-center gap-1">
          {TABS.map(({ id, label, Icon }) => {
            const selected = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(id)}
                className={`flex min-h-8 flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  selected
                    ? "bg-primary/15 text-primary shadow-sm"
                    : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                }`}
              >
                <Icon aria-hidden="true" className="size-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={requestCollapse}
          aria-label="Collapse pullout drawer"
          title="Collapse pullout"
          className="grid size-8 shrink-0 place-items-center rounded-md border border-border/60 bg-background/50 text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <ChevronRight aria-hidden="true" className="size-4" />
        </button>
      </div>

      {/* Tab panels */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {spellsMounted && (
          <div
            role="tabpanel"
            aria-label="Spells"
            className="h-full w-full"
            style={{ display: activeTab === "spells" ? "block" : "none" }}
          >
            <SpellDrawer
              storageScope={storageScope}
              mobile={mobile}
              hideCloseButton
            />
          </div>
        )}

        {activeTab === "sessions" && (
          <div role="tabpanel" aria-label="Sessions" className="h-full w-full overflow-auto">
            <Suspense fallback={<div role="status" className="p-4 text-xs text-muted-foreground">Opening session journal…</div>}>
              <EmbeddedJournal
                onClose={() => setOpen(false)}
                onRegisterCloseRequest={request => { journalCloseRef.current = request; }}
              />
            </Suspense>
          </div>
        )}

        {activeTab === "module" && (
          <div role="tabpanel" aria-label="Module" className="h-full w-full overflow-hidden">
            {account.demo ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                <span className="grid size-10 place-items-center rounded-full bg-primary/15 text-primary">
                  <LockKeyhole className="size-5" />
                </span>
                <h3 className="font-display text-base font-semibold text-foreground">Private campaign modules</h3>
                <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
                  Upload and read your own adventure PDFs side-by-side after signing in to Fatebound Codex.
                </p>
              </div>
            ) : (
              <Suspense fallback={<div role="status" className="p-4 text-xs text-muted-foreground">Opening module reader…</div>}>
                <ModuleReader
                  key={`${storageScope}:${activeCampaign?.id ?? "none"}`}
                  campaignId={activeCampaign?.id == null ? null : String(activeCampaign.id)}
                  storageScope={storageScope}
                  onClose={() => setOpen(false)}
                  mobile={mobile}
                />
              </Suspense>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="module-workspace-shell relative flex min-h-0 min-w-0 w-full flex-1">
      <div className="module-tool-pane min-h-0 min-w-0 flex-1">{children}</div>

      {/* Collapsed right-border arrow handle visible on every tab */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open right pullout (Spells, Sessions, Module)"
          title="Open pullout (Spells, Sessions, Module)"
          className="pullout-edge-arrow"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
        </button>
      )}

      {open && !mobileViewport && (
        <aside
          className="module-desktop-pane shrink-0"
          style={{ width }}
          aria-label="Right reference pullout"
        >
          <button
            type="button"
            className="module-resize-handle"
            onPointerDown={resizeStart}
            onKeyDown={event => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              if (event.key === "Home") { setWidth(340); return; }
              if (event.key === "End") { setWidth(Math.max(340, window.innerWidth * 0.72)); return; }
              const delta = event.key === "ArrowLeft" ? 24 : -24;
              setWidth(value => Math.max(340, Math.min(window.innerWidth * 0.72, value + delta)));
            }}
            role="separator"
            aria-orientation="vertical"
            aria-valuemin={340}
            aria-valuemax={Math.round(window.innerWidth * 0.72)}
            aria-valuenow={width}
            aria-label="Resize reference pullout"
            title="Drag to resize"
          />
          {renderPulloutContent(false)}
        </aside>
      )}

      {open && mobileViewport && (
        <div className="module-mobile-backdrop" role="presentation">
          <section className="module-mobile-dialog" role="dialog" aria-modal="true" aria-label="Right reference pullout">
            {renderPulloutContent(true)}
          </section>
        </div>
      )}
    </div>
  );
}
