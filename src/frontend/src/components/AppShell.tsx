import type { DashboardView } from "@/types/dashboard";
import {
  Compass,
  Heart,
  House,
  LogOut,
  Route,
  Settings,
  UserRound,
} from "lucide-react";
import type { ReactNode } from "react";

export interface AppShellProps {
  view: "onboarding" | DashboardView;
  onSignOut: () => void;
  onViewChange?: (view: DashboardView) => void;
  isAdmin?: boolean;
  children: ReactNode;
}

const tabs = [
  { id: "home", label: "Home", icon: House },
  { id: "routes", label: "Routes", icon: Route },
  { id: "favorites", label: "Favorites", icon: Heart },
  { id: "profile", label: "Profile", icon: UserRound },
] as const;

const adminTab = { id: "settings", label: "Settings", icon: Settings } as const;

export function AppShell({
  view,
  onSignOut,
  onViewChange,
  isAdmin = false,
  children,
}: AppShellProps) {
  const dashboard = view !== "onboarding";
  const visibleTabs = isAdmin ? [...tabs, adminTab] : tabs;

  return (
    <div
      className={
        dashboard
          ? "flex h-dvh min-h-[360px] flex-col overflow-hidden bg-background"
          : "flex min-h-dvh flex-col bg-background"
      }
    >
      <header
        className={
          dashboard
            ? "z-10 shrink-0 border-b border-border bg-card shadow-sm"
            : "shrink-0 bg-background"
        }
      >
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-6 sm:px-10">
          <div className="flex items-center gap-2.5" aria-label="Hopp">
            <Compass
              className="h-5 w-5 text-primary"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span className="font-display text-xl tracking-tight text-foreground">
              hopp<span className="text-accent">.</span>
            </span>
          </div>
          {dashboard ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-ocid="navigation.signout.button"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />{" "}
              <span>Sign out</span>
            </button>
          ) : (
            <span className="text-xs font-medium tracking-wide text-muted-foreground">
              Your journey starts here
            </span>
          )}
        </div>
      </header>
      <main
        className={
          dashboard
            ? "relative min-h-0 flex-1 overflow-y-auto bg-background pb-[calc(var(--dashboard-tabbar-height)+env(safe-area-inset-bottom,0px))]"
            : "flex flex-1 items-center justify-center bg-background px-6 py-10 sm:py-16"
        }
        data-ocid={dashboard ? `${view}.page` : "onboarding.page"}
      >
        {children}
      </main>
      {dashboard && (
        <nav
          aria-label="Dashboard navigation"
          className="dashboard-tabbar-safe fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 shadow-map-overlay backdrop-blur-lg"
          data-ocid="navigation.panel"
        >
          <div
            className={`mx-auto grid h-[var(--dashboard-tabbar-height)] max-w-3xl items-center px-2 sm:px-6 ${isAdmin ? "grid-cols-5" : "grid-cols-4"}`}
          >
            {visibleTabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onViewChange?.(id)}
                aria-current={view === id ? "page" : undefined}
                className={`relative flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[11px] font-medium transition-colors duration-300 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset motion-reduce:transition-none sm:text-xs ${view === id ? "text-primary" : "text-muted-foreground"}`}
                data-ocid={`navigation.${id}.tab`}
              >
                {view === id && (
                  <span
                    className="absolute inset-x-2 -top-px h-0.5 rounded-full bg-primary"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className="h-[21px] w-[21px]"
                  strokeWidth={view === id ? 2.2 : 1.7}
                  fill={id === "home" && view === id ? "currentColor" : "none"}
                  aria-hidden="true"
                />
                {label}
              </button>
            ))}
          </div>
        </nav>
      )}
      {!dashboard && (
        <footer className="shrink-0 border-t border-border bg-muted/40 px-6 py-5 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()}. Built with love using{" "}
          <a
            href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(window.location.hostname)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            caffeine.ai
          </a>
        </footer>
      )}
    </div>
  );
}
