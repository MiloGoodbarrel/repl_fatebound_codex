import { lazy, Suspense, useCallback, useEffect, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { useCampaign } from "@/lib/campaignContext";
import { useWorkspaceAccount } from "@/lib/workspaceAccount";
import { SpellDrawer } from "@/components/spells/SpellDrawer";
import "./modules.css";

const ModuleReader = lazy(() => import("./ModuleReader").then(module => ({ default: module.ModuleReader })));

type RightDrawer = "none" | "module" | "spells";

export default function ModuleWorkspace({ children }: { children: ReactNode }) {
  const { activeCampaign, storageScope } = useCampaign();
  const account = useWorkspaceAccount();
  const [drawer, setDrawer] = useState<RightDrawer>("none");
  const [spellsMounted, setSpellsMounted] = useState(false);
  const [width, setWidth] = useState(430);
  const [mobileViewport, setMobileViewport] = useState(() => window.matchMedia("(max-width: 767px)").matches);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("fatebound:drawer-state", { detail: drawer }));
    if (drawer === "spells") setSpellsMounted(true);
  }, [drawer]);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const update = () => setMobileViewport(query.matches);
    update();
    query.addEventListener("change", update);
    const toggleModule = () => setDrawer(value => (value === "module" ? "none" : "module"));
    const showModule = () => setDrawer("module");
    const toggleSpells = () => setDrawer(value => (value === "spells" ? "none" : "spells"));
    const showSpells = () => setDrawer("spells");
    window.addEventListener("fatebound:module-toggle", toggleModule);
    window.addEventListener("fatebound:module-open", showModule);
    window.addEventListener("fatebound:spells-toggle", toggleSpells);
    window.addEventListener("fatebound:spells-open", showSpells);
    return () => {
      query.removeEventListener("change", update);
      window.removeEventListener("fatebound:module-toggle", toggleModule);
      window.removeEventListener("fatebound:module-open", showModule);
      window.removeEventListener("fatebound:spells-toggle", toggleSpells);
      window.removeEventListener("fatebound:spells-open", showSpells);
    };
  }, []);

  const resizeStart = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    if (window.matchMedia("(max-width: 767px)").matches) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const startX = event.clientX;
    const startWidth = width;
    const move = (pointerEvent: PointerEvent) => {
      setWidth(Math.max(320, Math.min(window.innerWidth * 0.7, startWidth + startX - pointerEvent.clientX)));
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

  const moduleOpen = drawer === "module" && !account.demo;
  const spellsOpen = drawer === "spells";
  const desktopOpen = (moduleOpen || spellsOpen) && !mobileViewport;

  return (
    <div className="module-workspace-shell relative flex min-h-0 min-w-0 w-full flex-1">
      <div className="module-tool-pane min-h-0 min-w-0 flex-1">{children}</div>

      {/* Slim right-edge tab so the Spell List drawer is always one click away on any tab */}
      {!desktopOpen && !mobileViewport && (
        <button
          type="button"
          onClick={() => setDrawer("spells")}
          aria-label="Open spell list sidebar"
          title="Open Spell List drawer"
          className="spell-edge-tab"
        >
          <Sparkles aria-hidden="true" className="size-3.5" />
          <span>Spells</span>
        </button>
      )}

      {desktopOpen && (
        <aside
          className="module-desktop-pane shrink-0"
          style={{ width }}
          aria-label={spellsOpen ? "Spell list reference" : "Adventure reference"}
        >
          <button
            type="button"
            className="module-resize-handle"
            onPointerDown={resizeStart}
            onKeyDown={event => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              if (event.key === "Home") { setWidth(320); return; }
              if (event.key === "End") { setWidth(Math.max(320, window.innerWidth * 0.7)); return; }
              const delta = event.key === "ArrowLeft" ? 24 : -24;
              setWidth(value => Math.max(320, Math.min(window.innerWidth * 0.7, value + delta)));
            }}
            role="separator"
            aria-orientation="vertical"
            aria-valuemin={320}
            aria-valuemax={Math.round(window.innerWidth * 0.7)}
            aria-valuenow={width}
            aria-label={spellsOpen ? "Resize spell list pane" : "Resize adventure reference pane"}
            title="Drag to resize"
          />
          {moduleOpen && (
            <Suspense fallback={<div role="status" className="p-4">Opening module reader…</div>}>
              <ModuleReader
                key={`${storageScope}:${activeCampaign?.id ?? "none"}`}
                campaignId={activeCampaign?.id == null ? null : String(activeCampaign.id)}
                storageScope={storageScope}
                onClose={() => setDrawer("none")}
                mobile={false}
              />
            </Suspense>
          )}
          {spellsMounted && (
            <div className="h-full w-full" style={{ display: spellsOpen ? "block" : "none" }}>
              <SpellDrawer
                storageScope={storageScope}
                onClose={() => setDrawer("none")}
                mobile={false}
              />
            </div>
          )}
        </aside>
      )}

      {moduleOpen && mobileViewport && (
        <div className="module-mobile-backdrop" role="presentation">
          <section className="module-mobile-dialog" role="dialog" aria-modal="true" aria-label="Adventure reference">
            <Suspense fallback={<div role="status" className="p-4">Opening module reader…</div>}>
              <ModuleReader
                key={`${storageScope}:${activeCampaign?.id ?? "none"}`}
                campaignId={activeCampaign?.id == null ? null : String(activeCampaign.id)}
                storageScope={storageScope}
                onClose={() => setDrawer("none")}
                mobile
              />
            </Suspense>
          </section>
        </div>
      )}

      {spellsOpen && mobileViewport && (
        <div className="module-mobile-backdrop" role="presentation">
          <section className="module-mobile-dialog" role="dialog" aria-modal="true" aria-label="Spell list reference">
            <SpellDrawer
              storageScope={storageScope}
              onClose={() => setDrawer("none")}
              mobile
            />
          </section>
        </div>
      )}
    </div>
  );
}
