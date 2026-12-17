import { lazy, Suspense, useEffect, useState, useRef } from "react";
import { Switch, Route, Redirect, Router as BrowserRouter, useLocation } from "wouter";
import { ClerkProvider, useAuth, useClerk } from "@clerk/react";
import { AppearanceProvider } from "@/lib/appearance";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CampaignProvider } from "@/lib/campaignContext";
import Home from "@/pages/Home";
import Landing from "@/pages/Landing";
import InitiativeTracker from "@/pages/InitiativeTracker";
import RollTables from "@/pages/RollTables";
import NotFound from "@/pages/not-found";
import Sessions from "@/pages/Sessions";
import { NavigationGuardProvider, useGuardedLocation } from "@/lib/navigationGuard";
import FeatureNavigation from "@/components/FeatureNavigation";
import CopyrightNotice from "@/components/CopyrightNotice";
import { AuthPage, PrivacyPage, PublicLanding, clerkAppearance, clerkLocalization } from "@/components/AuthPages";
import Settings from "@/pages/Settings";
import { activateWorkspace, closeWorkspace } from "@/lib/workspaceRequests";
import { isDemoPath } from "@/demo/model";
import { WorkspaceAccountContext } from "@/lib/workspaceAccount";
import PageTitle from "@/components/PageTitle";
import { useWorkspaceAccount } from "@/lib/workspaceAccount";
import ModuleWorkspace from "@/components/modules/ModuleWorkspace";

const DemoApp = lazy(() => import("@/demo/DemoApp"));

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
function stripBase(path: string) {
  return basePath && path.startsWith(basePath) ? path.slice(basePath.length) || "/" : path;
}

const persistentFeatures = [
  { path: "/loot", Component: Home },
  { path: "/tables", Component: RollTables },
  { path: "/initiative", Component: InitiativeTracker },
];

export function WorkspaceRouter({ banner }: { banner?: React.ReactNode }) {
  const [location] = useLocation();
  const { demo } = useWorkspaceAccount();
  const [visited, setVisited] = useState<string[]>([]);
  const persistent = persistentFeatures.some(feature => feature.path === location);
  useEffect(() => {
    if (persistent) setVisited(previous => previous.includes(location) ? previous : [...previous, location]);
  }, [location, persistent]);

  return (
    <div className="dm-workspace h-dvh flex flex-col overflow-hidden bg-background">
      <PageTitle demo={demo} />
      {banner}
      <FeatureNavigation />
      <ModuleWorkspace>
        <div className="min-h-0 h-full overflow-auto">
          {persistentFeatures.map(({ path, Component }) => (visited.includes(path) || location === path) && (
            <section key={path} aria-label={path.slice(1)} className="h-full overflow-auto" style={{ display: location === path ? "block" : "none" }}>
              <Component />
            </section>
          ))}
          {!persistent && <div className="h-full overflow-auto"><Switch>
            <Route path="/" ><Redirect to="/campaigns" /></Route>
            <Route path="/sessions" component={Sessions} />
            <Route path="/journal" component={Sessions} />
            <Route path="/settings" component={Settings} />
            <Route path="/privacy" component={PrivacyPage} />
            <Route path="/campaigns" component={Landing} />
            <Route component={NotFound} />
          </Switch></div>}
        </div>
      </ModuleWorkspace>
      <footer className="shrink-0 border-t border-border/60 bg-background px-4 py-2 text-center">
        <CopyrightNotice compact />
      </footer>
    </div>
  );
}

function AuthenticatedApp() {
  const { isLoaded, userId } = useAuth();
  const clerk = useClerk();
  const identity = useRef<string | null | undefined>(undefined);
  // All legacy fetch callers share the same guarded, cookie-based request transport.
  if (isLoaded && identity.current === undefined) {
    identity.current = userId ?? null;
    localStorage.removeItem("activeCampaign");
    queryClient.clear();
    activateWorkspace(userId ?? null);
  }
  useEffect(() => clerk.addListener(({ user }) => {
    if (identity.current !== undefined && (user?.id ?? null) !== identity.current) {
      closeWorkspace();
      void queryClient.cancelQueries();
      queryClient.clear();
      // Destroy old closures/autosave queues, not just their visible components.
      window.location.replace(basePath || "/");
    }
  }), [clerk]);
  if (!isLoaded) return <div className="p-8 text-center" role="status">Opening your codex…</div>;
  if (identity.current !== (userId ?? null)) {
    closeWorkspace();
    queryClient.clear();
    return <div className="p-8" role="status">Account changed. Reopening your workspace…</div>;
  }
  return <Switch>
    <Route path="/sign-in/*?"><AuthPage mode="sign-in" /></Route>
    <Route path="/sign-up/*?"><AuthPage mode="sign-up" /></Route>
    <Route path="/privacy"><PrivacyPage /></Route>
    <Route>
      {userId ? <WorkspaceAccountContext.Provider value={{
        demo: false,
        email: clerk.user?.primaryEmailAddress?.emailAddress ?? "",
        signOut: () => clerk.signOut({ redirectUrl: "/" }),
        deleteLogin: async () => {
          if (!clerk.user) throw new Error("Sign in again before deleting your account.");
          await clerk.user.delete();
        },
      }}><AppearanceProvider key={userId} userId={userId}><CampaignProvider scope={`account:${userId}`}><WorkspaceRouter /></CampaignProvider></AppearanceProvider></WorkspaceAccountContext.Provider> : <PublicLanding />}
    </Route>
  </Switch>;
}

function ClerkApp() {
  const [, navigate] = useLocation();
  return <ClerkProvider
    publishableKey={clerkPubKey}
    proxyUrl={clerkProxyUrl}
    routerPush={path => navigate(stripBase(path))}
    routerReplace={path => navigate(stripBase(path), { replace: true })}
    signInFallbackRedirectUrl={`${basePath}/campaigns`}
    signUpFallbackRedirectUrl={`${basePath}/campaigns`}
    appearance={clerkAppearance}
    localization={clerkLocalization}
  ><AuthenticatedApp /></ClerkProvider>;
}

function App() {
  // Reuse workspace screens with a local-only data adapter, never a test login.
  if (isDemoPath(window.location.pathname, basePath)) {
    return <TooltipProvider>
      <Suspense fallback={<div className="p-8" role="status">Opening the fictional demo…</div>}>
        <DemoApp basePath={basePath} />
      </Suspense>
      <Toaster />
    </TooltipProvider>;
  }
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
          <NavigationGuardProvider>
            <BrowserRouter hook={useGuardedLocation} base={basePath}>
              <PageTitle />
              <ClerkApp />
            </BrowserRouter>
          </NavigationGuardProvider>
          <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
