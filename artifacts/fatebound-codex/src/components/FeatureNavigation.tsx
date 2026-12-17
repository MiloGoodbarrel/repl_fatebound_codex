import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { BookOpen, Compass, Dices, FileText, Package, Sparkles, Swords } from "lucide-react";
import { useCampaign } from "@/lib/campaignContext";
import { AccountControls } from "@/components/AccountControls";
import { useWorkspaceAccount } from "@/lib/workspaceAccount";
import { useCheckNavigation } from "@/lib/navigationGuard";
import { closeWorkspace } from "@/lib/workspaceRequests";
import { queryClient } from "@/lib/queryClient";

const destinations = [
  { href: "/campaigns", label: "Campaigns", Icon: Compass },
  { href: "/loot", label: "Loot", Icon: Package },
  { href: "/tables", label: "Roll Tables", Icon: Dices },
  { href: "/initiative", label: "Initiative", Icon: Swords },
  { href: "/sessions", label: "Sessions", Icon: BookOpen },
] as const;

export default function FeatureNavigation() {
  const [location] = useLocation();
  const { activeCampaign } = useCampaign();
  const currentPath = location.split("?")[0];
  const account = useWorkspaceAccount();
  const check = useCheckNavigation();
  const [activeDrawer, setActiveDrawer] = useState<"none" | "module" | "spells" | "sessions">("none");
  useEffect(() => {
    const onState = (e: Event) => {
      const detail = (e as CustomEvent<"none" | "module" | "spells" | "sessions">).detail;
      if (detail) setActiveDrawer(detail);
    };
    window.addEventListener("fatebound:drawer-state", onState);
    return () => window.removeEventListener("fatebound:drawer-state", onState);
  }, []);
  const toggleModule = () => window.dispatchEvent(new Event("fatebound:module-toggle"));
  const toggleSpells = () => window.dispatchEvent(new Event("fatebound:spells-toggle"));
  const signOut = async () => {
    if (!await check()) return;
    if (account.demo) return account.signOut();
    closeWorkspace();
    await queryClient.cancelQueries();
    queryClient.clear();
    try { await account.signOut(); }
    catch { window.location.replace("/"); }
  };

  return (
    <nav
      aria-label="Campaign tools"
      className="sticky top-0 z-40 border-b border-border/80 bg-background/95 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-background/85"
    >
      <div className="mx-auto flex min-h-14 max-w-screen-2xl flex-wrap items-center gap-x-3 px-3 sm:px-6">
        <div className="flex w-full justify-end border-b border-border/40 py-1 md:w-auto md:border-0 md:order-last">
          <AccountControls onSignOut={signOut} />
        </div>
        <div className="hidden shrink-0 items-center gap-2.5 md:flex">
          <span
            aria-hidden="true"
            className="grid size-8 place-items-center rounded-lg border border-primary/30 bg-primary/10 text-primary"
          >
            <Compass className="size-4" />
          </span>
          <span className="font-display text-sm font-semibold tracking-[0.12em] text-foreground">
            FATEBOUND CODEX
          </span>
        </div>

        <ul className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:justify-center">
          {destinations.map(({ href, label, Icon }) => {
            const isCurrent = currentPath === href;

            return (
              <li key={href} className="shrink-0">
                <Link
                  href={href}
                  aria-current={isCurrent ? "page" : undefined}
                  className={`group relative flex min-h-10 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:px-2.5 xl:px-3.5 sm:text-sm ${
                    isCurrent
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-accent/70 hover:text-foreground"
                  }`}
                >
                  <Icon aria-hidden="true" className="hidden size-4 shrink-0 sm:block" />
                  <span>{label}</span>
                  {isCurrent && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 -bottom-2 h-0.5 rounded-full bg-primary"
                    />
                  )}
                </Link>
              </li>
            );
          })}
          <li className="shrink-0">
            <button
              type="button"
              onClick={toggleModule}
              disabled={account.demo}
              aria-pressed={activeDrawer === "module"}
              title={account.demo ? "Private campaign modules are available after signing in." : "Open or close the campaign adventure reference"}
              aria-label={account.demo ? "Module reference unavailable in demo. Sign in to use private campaign modules." : "Toggle adventure module reference"}
              className={`group relative flex min-h-10 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:px-2.5 xl:px-3.5 sm:text-sm ${
                activeDrawer === "module"
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-accent/70 hover:text-foreground"
              }`}
            >
              <FileText aria-hidden="true" className="hidden size-4 shrink-0 sm:block" />
              <span>Module</span>
              {account.demo && <span className="sr-only">Private signed-in feature</span>}
            </button>
          </li>
          <li className="shrink-0">
            <button
              type="button"
              onClick={toggleSpells}
              aria-pressed={activeDrawer === "spells"}
              title="Open or close the Spell List sidebar"
              aria-label="Toggle spell list sidebar"
              className={`group relative flex min-h-10 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors sm:px-2.5 xl:px-3.5 sm:text-sm ${
                activeDrawer === "spells"
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-accent/70 hover:text-foreground"
              }`}
            >
              <Sparkles aria-hidden="true" className="hidden size-4 shrink-0 sm:block" />
              <span>Spells</span>
            </button>
          </li>
        </ul>

        <div
          aria-label={
            activeCampaign?.name
              ? `Active campaign: ${activeCampaign.name}`
              : "No active campaign"
          }
          className="hidden max-w-44 shrink-0 items-center gap-2 border-l border-border pl-3 2xl:flex"
        >
          <span
            aria-hidden="true"
            className="size-1.5 shrink-0 rounded-full bg-primary"
          />
          <span className="truncate text-xs text-muted-foreground">
            {activeCampaign?.name ?? "No campaign selected"}
          </span>
        </div>
      </div>
    </nav>
  );
}
