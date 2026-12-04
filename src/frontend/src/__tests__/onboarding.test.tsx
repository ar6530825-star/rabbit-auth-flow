import "@testing-library/jest-dom/vitest";
import App from "@/App";
import type {
  ChallengeReceipt,
  OnboardingStatus,
  Profile,
  backendInterface,
} from "@/backend";
import { DeliveryChannel } from "@/backend";
import OnboardingPage from "@/pages/OnboardingPage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({
  authenticated: true,
  initializing: false,
}));
const actorState = vi.hoisted(() => ({ actor: null as unknown }));
const clearSession = vi.hoisted(() => vi.fn());
vi.mock("maplibre-gl", () => ({
  Map: class {
    addControl() {}
    on(event: string, callback: () => void) {
      if (event === "load") callback();
    }
    getSource() {
      return null;
    }
    flyTo() {}
    remove() {}
  },
  Marker: class {
    setLngLat() {
      return this;
    }
    addTo() {
      return this;
    }
    remove() {}
  },
  AttributionControl: class {},
}));
vi.mock("@caffeineai/core-infrastructure", () => ({
  useInternetIdentity: () => ({
    identity: { getPrincipal: () => ({ toString: () => "test-principal" }) },
    isAuthenticated: session.authenticated,
    isInitializing: session.initializing,
    login: vi.fn(),
    clear: clearSession,
    isLoggingIn: false,
    isLoginError: false,
  }),
  useActor: () => ({ actor: actorState.actor, isFetching: false }),
}));

const profile: Profile = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  verifiedAt: 1n,
};
const receipt = (): ChallengeReceipt => ({
  email: "ada@example.com",
  channel: DeliveryChannel.email,
  nextResendAt: BigInt(Date.now() + 60_000) * 1_000_000n,
});

function makeActor(initial: OnboardingStatus) {
  let status = initial;
  const actor = {
    getOnboardingStatus: vi.fn<backendInterface["getOnboardingStatus"]>(
      async () => status,
    ),
    beginEmailVerification: vi.fn<backendInterface["beginEmailVerification"]>(
      async () => {
        const pending = receipt();
        status = { __kind__: "pending", pending };
        return { __kind__: "ok", ok: pending };
      },
    ),
    confirmEmailCode: vi.fn<backendInterface["confirmEmailCode"]>(
      async (code) => {
        if (code !== "123456")
          return {
            __kind__: "err",
            err: { __kind__: "incorrectCode", incorrectCode: null },
          };
        status = { __kind__: "verified", verified: profile };
        return { __kind__: "ok", ok: profile };
      },
    ),
    resendEmailCode: vi.fn<backendInterface["resendEmailCode"]>(async () => {
      const pending = receipt();
      status = { __kind__: "pending", pending };
      return { __kind__: "ok", ok: pending };
    }),
    listNearbyVendors: vi.fn<backendInterface["listNearbyVendors"]>(
      async () => [],
    ),
    getLocalCategories: vi.fn<backendInterface["getLocalCategories"]>(
      async () => [],
    ),
    getMyHunterState: vi.fn<backendInterface["getMyHunterState"]>(async () => ({
      favoriteIds: [],
      routeIds: [],
      recentIds: [],
    })),
    getVendorDetails: vi.fn<backendInterface["getVendorDetails"]>(
      async () => null,
    ),
  } satisfies Pick<
    backendInterface,
    | "getOnboardingStatus"
    | "beginEmailVerification"
    | "confirmEmailCode"
    | "resendEmailCode"
    | "listNearbyVendors"
    | "getLocalCategories"
    | "getMyHunterState"
    | "getVendorDetails"
  >;
  actorState.actor = actor;
  return actor;
}

function renderApp() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  session.authenticated = true;
  session.initializing = false;
  clearSession.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("account entry and verification", () => {
  it("keeps the rabbit splash until a returning hunter's verified status resolves", async () => {
    const actor = makeActor({ __kind__: "verified", verified: profile });
    let resolveStatus!: (status: OnboardingStatus) => void;
    actor.getOnboardingStatus.mockImplementationOnce(
      () =>
        new Promise<OnboardingStatus>((resolve) => {
          resolveStatus = resolve;
        }),
    );
    renderApp();
    expect(screen.getByText("Finding your way")).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Explore nearby" }),
    ).not.toBeInTheDocument();
    await act(async () =>
      resolveStatus({ __kind__: "verified", verified: profile }),
    );
    expect(
      await screen.findByRole("region", { name: "Explore nearby" }),
    ).toBeInTheDocument();
    expect(actor.getOnboardingStatus).toHaveBeenCalledTimes(1);
  });

  it("does not request account status or show Home without an authenticated session", async () => {
    window.localStorage.setItem("hopp:verified:test-principal", "1");
    session.authenticated = false;
    const actor = makeActor({ __kind__: "verified", verified: profile });
    renderApp();
    expect(
      await screen.findByRole("button", {
        name: /Continue with Internet Identity/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Explore nearby" }),
    ).not.toBeInTheDocument();
    expect(actor.getOnboardingStatus).not.toHaveBeenCalled();
  });

  it("does not trust a remembered device when the backend cannot confirm verification", async () => {
    window.localStorage.setItem("hopp:verified:test-principal", "1");
    const actor = makeActor({ __kind__: "newUser", newUser: null });
    renderApp();
    expect(
      await screen.findByRole("button", { name: "Email Me a Code" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Explore nearby" }),
    ).not.toBeInTheDocument();
    expect(actor.getOnboardingStatus).toHaveBeenCalledOnce();
    expect(
      window.localStorage.getItem("hopp:verified:test-principal"),
    ).toBeNull();
  });

  it("keeps the returning splash visible while nearby vendors load after verification", async () => {
    window.localStorage.setItem("hopp:verified:test-principal", "1");
    const actor = makeActor({ __kind__: "verified", verified: profile });
    let release!: (
      vendors: Awaited<ReturnType<backendInterface["listNearbyVendors"]>>,
    ) => void;
    actor.listNearbyVendors.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    renderApp();
    expect(
      await screen.findByText("Welcome back. Finding your way"),
    ).toBeInTheDocument();
    await waitFor(() => expect(actor.listNearbyVendors).toHaveBeenCalledOnce());
    expect(
      screen.queryByRole("region", { name: "Explore nearby" }),
    ).not.toBeInTheDocument();
    await act(async () => release([]));
    expect(
      await screen.findByRole("region", { name: "Explore nearby" }),
    ).toBeInTheDocument();
    expect(actor.beginEmailVerification).not.toHaveBeenCalled();
  });

  it("returns to sign-in and removes dashboard access on sign-out", async () => {
    makeActor({ __kind__: "verified", verified: profile });
    renderApp();
    await screen.findByRole("region", { name: "Explore nearby" });
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Sign out" }));
    expect(clearSession).toHaveBeenCalledOnce();
    expect(
      await screen.findByRole("button", {
        name: /Continue with Internet Identity/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Explore nearby" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "Dashboard navigation" }),
    ).not.toBeInTheDocument();
    expect(
      window.localStorage.getItem("hopp:verified:test-principal"),
    ).toBeNull();
  });

  it("restores pending verification without sending another email", async () => {
    const actor = makeActor({ __kind__: "pending", pending: receipt() });
    renderApp();
    expect(
      await screen.findByRole("textbox", { name: "Verification code" }),
    ).toBeInTheDocument();
    expect(screen.getByText("ada@example.com")).toBeInTheDocument();
    expect(actor.beginEmailVerification).not.toHaveBeenCalled();
    expect(actor.resendEmailCode).not.toHaveBeenCalled();
  });

  it("keeps pending accounts out of every private dashboard read", async () => {
    const actor = makeActor({ __kind__: "pending", pending: receipt() });
    renderApp();
    expect(
      await screen.findByRole("textbox", { name: "Verification code" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "Dashboard navigation" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Explore nearby" }),
    ).not.toBeInTheDocument();
    expect(actor.listNearbyVendors).not.toHaveBeenCalled();
    expect(actor.getLocalCategories).not.toHaveBeenCalled();
    expect(actor.getMyHunterState).not.toHaveBeenCalled();
    expect(actor.getVendorDetails).not.toHaveBeenCalled();
  });

  it("rejects empty and malformed registration inputs before calling the actor", async () => {
    const actor = makeActor({ __kind__: "newUser", newUser: null });
    const user = userEvent.setup();
    renderApp();
    await user.click(
      await screen.findByRole("button", { name: "Email Me a Code" }),
    );
    expect(screen.getByText("Please enter your name.")).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Ada");
    await user.type(
      screen.getByRole("textbox", { name: "Email Address" }),
      "not-an-email",
    );
    await user.click(screen.getByRole("button", { name: "Email Me a Code" }));
    expect(
      screen.getByText("Enter a valid email address."),
    ).toBeInTheDocument();
    expect(actor.beginEmailVerification).not.toHaveBeenCalled();
  });

  it("shows a nonblank splash while loading, then requires sign-in before exposing the map", async () => {
    session.initializing = true;
    session.authenticated = false;
    makeActor({ __kind__: "signedOut", signedOut: null });
    const view = renderApp();
    expect(screen.getByText("Finding your way")).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Explore nearby" }),
    ).not.toBeInTheDocument();
    session.initializing = false;
    view.rerender(
      <QueryClientProvider client={new QueryClient()}>
        <App />
      </QueryClientProvider>,
    );
    expect(
      await screen.findByRole("button", {
        name: /Continue with Internet Identity/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Explore nearby" }),
    ).not.toBeInTheDocument();
  });

  it("sends to the supplied email, rejects an incorrect code, and opens Home immediately on correct entry", async () => {
    const actor = makeActor({ __kind__: "newUser", newUser: null });
    const user = userEvent.setup();
    renderApp();
    await user.type(
      await screen.findByRole("textbox", { name: "Name" }),
      "Ada Lovelace",
    );
    await user.type(
      screen.getByRole("textbox", { name: "Email Address" }),
      "ada@example.com",
    );
    await user.click(screen.getByRole("button", { name: "Email Me a Code" }));
    expect(actor.beginEmailVerification).toHaveBeenCalledWith(
      "Ada Lovelace",
      "ada@example.com",
      null,
      "email",
    );
    expect(
      await screen.findByRole("textbox", { name: "Verification code" }),
    ).toBeInTheDocument();
    expect(screen.getByText("1:00")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Resend code by email" }),
    ).toBeDisabled();
    fireEvent.change(
      screen.getByRole("textbox", { name: "Verification code" }),
      { target: { value: "999999" } },
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("didn't match");
    expect(
      screen.queryByRole("region", { name: "Explore nearby" }),
    ).not.toBeInTheDocument();
    fireEvent.change(
      screen.getByRole("textbox", { name: "Verification code" }),
      { target: { value: "123456" } },
    );
    expect(
      await screen.findByRole("region", { name: "Explore nearby" }),
    ).toBeInTheDocument();
    expect(actor.confirmEmailCode).toHaveBeenCalledWith("123456");
  });

  it("restores a verified account directly to Home without resending a code", async () => {
    const actor = makeActor({ __kind__: "verified", verified: profile });
    renderApp();
    expect(
      await screen.findByRole("region", { name: "Explore nearby" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Email Me a Code" }),
    ).not.toBeInTheDocument();
    expect(actor.beginEmailVerification).not.toHaveBeenCalled();
  });

  it("does not claim an email was sent when the API reports delivery failure", async () => {
    const actor = makeActor({ __kind__: "newUser", newUser: null });
    actor.beginEmailVerification.mockResolvedValueOnce({
      __kind__: "err",
      err: { __kind__: "sendFailed", sendFailed: "provider down" },
    });
    renderApp();
    const user = userEvent.setup();
    await user.type(
      await screen.findByRole("textbox", { name: "Name" }),
      "Ada",
    );
    await user.type(
      screen.getByRole("textbox", { name: "Email Address" }),
      "ada@example.com",
    );
    await user.click(screen.getByRole("button", { name: "Email Me a Code" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "couldn't send the code",
    );
    expect(
      screen.queryByRole("textbox", { name: "Verification code" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Email Me a Code" }));
    expect(
      await screen.findByRole("textbox", { name: "Verification code" }),
    ).toBeInTheDocument();
  });
});

describe("confirmation controls", () => {
  it("automatically resends at zero, resets the countdown, and lets users correct their address", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const fresh = receipt();
    const resend = vi.fn(async () => ({
      ...fresh,
      nextResendAt: BigInt(Date.now() + 60_000) * 1_000_000n,
    }));
    render(
      <OnboardingPage
        status={{ __kind__: "pending", pending: fresh }}
        onBeginVerification={vi.fn()}
        onResendCode={resend}
        onConfirmCode={vi.fn()}
        busy={false}
      />,
    );
    expect(screen.getByText("1:00")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Resend code by email" }),
    ).toBeDisabled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(resend).toHaveBeenCalledTimes(1);
    expect(screen.getByText("1:00")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Change email, phone or delivery method",
      }),
    );
    expect(screen.getByRole("textbox", { name: "Email Address" })).toHaveValue(
      "ada@example.com",
    );
    expect(
      screen.getByRole("button", { name: "Back to code entry" }),
    ).toBeInTheDocument();
  });

  it("keeps confirmation visible with a retry when automatic delivery fails", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const resend = vi
      .fn()
      .mockRejectedValueOnce(new Error("Delivery unavailable"))
      .mockImplementationOnce(async () => receipt());
    render(
      <OnboardingPage
        status={{ __kind__: "pending", pending: receipt() }}
        onBeginVerification={vi.fn()}
        onResendCode={resend}
        onConfirmCode={vi.fn()}
        busy={false}
      />,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Delivery unavailable");
    const retry = screen.getByRole("button", { name: "Retry sending code" });
    expect(retry).toBeEnabled();
    await act(async () => {
      fireEvent.click(retry);
    });
    expect(resend).toHaveBeenCalledTimes(2);
    expect(screen.getByText("1:00")).toBeInTheDocument();
  });
});
