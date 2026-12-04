import { AppShell } from "@/components/AppShell";
import { DashboardContext, useDashboard } from "@/hooks/useDashboard";
import { useIsCallerAdmin, useOnboarding } from "@/hooks/useOnboarding";
import FavoritesPage from "@/pages/FavoritesPage";
import HomePage from "@/pages/HomePage";
import OnboardingPage from "@/pages/OnboardingPage";
import ProfilePage from "@/pages/ProfilePage";
import RoutesPage from "@/pages/RoutesPage";
import TwilioSettingsPage from "@/pages/TwilioSettingsPage";
import type { DashboardView } from "@/types/dashboard";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Rabbit, RotateCw } from "lucide-react";
import { useEffect, useState } from "react";

function Splash({ returning = false }: { returning?: boolean }) {
  return (
    <div
      className="flex min-h-dvh flex-col items-center justify-center bg-splash"
      data-ocid="app.loading_state"
    >
      <div
        className="relative flex h-32 w-32 items-center justify-center"
        aria-hidden="true"
      >
        <Rabbit
          className="animate-rabbit-hop h-20 w-20 text-foreground"
          strokeWidth={1.1}
        />
        <span className="absolute bottom-3 h-1.5 w-16 rounded-full bg-muted" />
      </div>
      <output className="mt-6 text-xs font-medium tracking-[0.22em] text-muted-foreground uppercase">
        {returning ? "Welcome back. Finding your way" : "Finding your way"}
      </output>
    </div>
  );
}

export default function App() {
  const { login, clear, isLoggingIn, isLoginError, loginError } =
    useInternetIdentity();
  const queryClient = useQueryClient();
  const [signOutRequested, setSignOutRequested] = useState(false);
  const onboarding = useOnboarding(signOutRequested);
  const [view, setView] = useState<DashboardView>("home");
  useEffect(() => {
    if (!onboarding.isAuthenticated) setSignOutRequested(false);
  }, [onboarding.isAuthenticated]);
  const verified =
    !signOutRequested &&
    !onboarding.isLoading &&
    onboarding.isAuthenticated &&
    onboarding.status?.__kind__ === "verified";
  const dashboard = useDashboard(verified, onboarding.principal);
  const isAdmin = useIsCallerAdmin(verified, onboarding.principal);
  const signOut = () => {
    setSignOutRequested(true);
    onboarding.clearVerifiedHint();
    setView("home");
    queryClient.removeQueries({ queryKey: ["dashboard"] });
    queryClient.removeQueries({ queryKey: ["onboarding-status"] });
    clear();
  };

  if (!signOutRequested && onboarding.isLoading)
    return <Splash returning={onboarding.hasVerifiedHint} />;

  if (onboarding.error) {
    return (
      <AppShell view="onboarding" onSignOut={signOut}>
        <section
          className="mx-auto w-full max-w-[440px] animate-view-in rounded-xl border border-border bg-card px-7 py-10 text-center shadow-sm"
          data-ocid="app.error_state"
        >
          <Rabbit
            className="mx-auto mb-6 h-10 w-10 text-primary"
            strokeWidth={1.25}
            aria-hidden="true"
          />
          <h1 className="font-display text-3xl tracking-tight">
            A little detour.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            We couldn't check your account just now. Please try again.
          </p>
          <button
            type="button"
            onClick={() => void onboarding.retry()}
            className="mt-7 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            data-ocid="app.retry.button"
          >
            <RotateCw className="h-4 w-4" aria-hidden="true" /> Try again
          </button>
        </section>
      </AppShell>
    );
  }

  if (
    signOutRequested ||
    !onboarding.isAuthenticated ||
    onboarding.status?.__kind__ === "signedOut"
  ) {
    return (
      <AppShell view="onboarding" onSignOut={signOut}>
        <section
          className="mx-auto w-full max-w-[440px] animate-view-in rounded-xl border border-border bg-card px-7 py-10 shadow-sm sm:px-10 sm:py-12"
          data-ocid="signin.card"
        >
          <Rabbit
            className="mb-12 h-11 w-11 text-primary"
            strokeWidth={1.3}
            aria-hidden="true"
          />
          <p className="mb-3 text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            A gentler way to get there
          </p>
          <h1 className="font-display text-4xl leading-[1.15] tracking-tight sm:text-5xl">
            Find your way, gently.
          </h1>
          <p className="mt-5 text-base leading-relaxed text-muted-foreground">
            A welcoming local map, made for wherever you are. Sign in to begin.
          </p>
          <button
            type="button"
            onClick={() => login()}
            disabled={isLoggingIn}
            className="mt-10 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
            data-ocid="signin.primary_button"
          >
            {isLoggingIn ? "Connecting…" : "Continue with Internet Identity"}
            {!isLoggingIn && (
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          {isLoginError && (
            <p
              className="mt-4 text-sm text-destructive"
              role="alert"
              data-ocid="signin.error_state"
            >
              {loginError?.message ?? "Sign-in didn't work. Please try again."}
            </p>
          )}
          <p className="mt-6 text-center text-xs leading-relaxed text-muted-foreground">
            Your places stay yours. We’ll only ask for an email to verify your
            account.
          </p>
        </section>
      </AppShell>
    );
  }

  if (onboarding.status?.__kind__ === "verified") {
    if (dashboard.isInitialLoading) return <Splash returning />;
    return (
      <DashboardContext.Provider value={dashboard}>
        <AppShell
          view={view}
          onSignOut={signOut}
          onViewChange={setView}
          isAdmin={isAdmin}
        >
          {view === "home" && <HomePage profile={onboarding.status.verified} />}
          {view === "routes" && <RoutesPage />}
          {view === "favorites" && <FavoritesPage />}
          {view === "profile" && (
            <ProfilePage
              profile={onboarding.status.verified}
              onSignOut={signOut}
            />
          )}
          {view === "settings" && isAdmin && <TwilioSettingsPage />}
        </AppShell>
      </DashboardContext.Provider>
    );
  }

  if (
    onboarding.status?.__kind__ === "pending" ||
    onboarding.status?.__kind__ === "newUser"
  ) {
    return (
      <AppShell view="onboarding" onSignOut={signOut}>
        <OnboardingPage
          status={onboarding.status}
          onBeginVerification={onboarding.beginVerification}
          onResendCode={onboarding.resendCode}
          onConfirmCode={onboarding.confirmCode}
          busy={onboarding.busy}
        />
      </AppShell>
    );
  }

  return <Splash />;
}
