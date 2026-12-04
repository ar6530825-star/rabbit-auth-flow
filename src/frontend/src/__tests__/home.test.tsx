import "@testing-library/jest-dom/vitest";
import App from "@/App";
import type {
  HunterState,
  OnboardingStatus,
  Vendor,
  backendInterface,
} from "@/backend";
import { FALLBACK_CENTER, SAVED_TOWN_KEY } from "@/types/dashboard";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mapCalls = vi.hoisted(() => ({
  flyTo: vi.fn(),
  style: vi.fn(),
  failNext: false,
}));
vi.mock("maplibre-gl", () => ({
  Map: class {
    constructor(options: { style: string }) {
      if (mapCalls.failNext) {
        mapCalls.failNext = false;
        throw new Error("Map could not start");
      }
      mapCalls.style(options.style);
    }
    addControl() {}
    on(event: string, callback: () => void) {
      if (event === "load") callback();
    }
    getSource() {
      return {};
    }
    getLayer() {
      return null;
    }
    addLayer() {}
    flyTo(options: unknown) {
      mapCalls.flyTo(options);
    }
    remove() {}
  },
  Marker: class {
    element: HTMLElement;
    constructor(options: { element: HTMLElement }) {
      this.element = options.element;
    }
    setLngLat() {
      return this;
    }
    addTo() {
      document.body.append(this.element);
      return this;
    }
    remove() {
      this.element.remove();
    }
  },
  AttributionControl: class {},
}));
const actorState = vi.hoisted(() => ({ actor: null as unknown }));
const session = vi.hoisted(() => ({ authenticated: true, clear: vi.fn() }));
vi.mock("@caffeineai/core-infrastructure", () => ({
  useInternetIdentity: () => ({
    identity: { getPrincipal: () => ({ toString: () => "hunter-a" }) },
    isAuthenticated: session.authenticated,
    isInitializing: false,
    clear: session.clear,
    login: vi.fn(),
    isLoggingIn: false,
    isLoginError: false,
  }),
  useActor: () => ({ actor: actorState.actor, isFetching: false }),
}));

const vendors: Vendor[] = [
  {
    id: "eggs",
    name: "City Eggs",
    category: "Eggs",
    description: "Fresh eggs",
    location: { latitudeE6: 40712800n, longitudeE6: -74006000n },
    active: true,
    isSample: true,
  },
  {
    id: "pumpkins",
    name: "Autumn Pumpkins",
    category: "Pumpkins",
    description: "Seasonal",
    location: { latitudeE6: 40722800n, longitudeE6: -74006000n },
    active: true,
    isSample: true,
  },
  {
    id: "yard",
    name: "Neighborhood Yard Sale",
    category: "Yard Sales",
    description: "Treasures",
    location: { latitudeE6: 40732800n, longitudeE6: -74006000n },
    active: true,
    isSample: true,
  },
];
const verified: OnboardingStatus = {
  __kind__: "verified",
  verified: { name: "Ada Lovelace", email: "ada@example.com", verifiedAt: 1n },
};

function makeActor() {
  let hunter: HunterState = { favoriteIds: [], routeIds: [], recentIds: [] };
  const actor = {
    getOnboardingStatus: vi.fn<backendInterface["getOnboardingStatus"]>(
      async () => verified,
    ),
    listNearbyVendors: vi.fn<backendInterface["listNearbyVendors"]>(
      async () => vendors,
    ),
    getLocalCategories: vi.fn<backendInterface["getLocalCategories"]>(
      async () => [{ category: "Honey", activeListings: 1n }],
    ),
    getMyHunterState: vi.fn<backendInterface["getMyHunterState"]>(
      async () => hunter,
    ),
    getVendorDetails: vi.fn<backendInterface["getVendorDetails"]>(
      async (id) => vendors.find((v) => v.id === id) ?? null,
    ),
    setMyFavorite: vi.fn<backendInterface["setMyFavorite"]>(
      async (id, saved) => {
        hunter = {
          ...hunter,
          favoriteIds: saved
            ? [...hunter.favoriteIds, id]
            : hunter.favoriteIds.filter((v) => v !== id),
        };
        return hunter;
      },
    ),
    addMyRouteStop: vi.fn<backendInterface["addMyRouteStop"]>(async (id) => {
      hunter = { ...hunter, routeIds: [...hunter.routeIds, id] };
      return hunter;
    }),
    removeMyRouteStop: vi.fn<backendInterface["removeMyRouteStop"]>(
      async (id) => {
        hunter = {
          ...hunter,
          routeIds: hunter.routeIds.filter((v) => v !== id),
        };
        return hunter;
      },
    ),
    recordMyVendorView: vi.fn<backendInterface["recordMyVendorView"]>(
      async (id) => {
        hunter = {
          ...hunter,
          recentIds: [id, ...hunter.recentIds.filter((v) => v !== id)],
        };
        return hunter;
      },
    ),
  } satisfies Pick<
    backendInterface,
    | "getOnboardingStatus"
    | "listNearbyVendors"
    | "getLocalCategories"
    | "getMyHunterState"
    | "getVendorDetails"
    | "setMyFavorite"
    | "addMyRouteStop"
    | "removeMyRouteStop"
    | "recordMyVendorView"
  >;
  actorState.actor = actor;
  return actor;
}

function start() {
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
  // Home's map center ref currently aliases this exported object; isolate journeys.
  FALLBACK_CENTER.latitude = 40.7128;
  FALLBACK_CENTER.longitude = -74.006;
  mapCalls.flyTo.mockClear();
  mapCalls.style.mockClear();
  mapCalls.failNext = false;
  session.authenticated = true;
  session.clear.mockClear();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("renders the keyless map and sample pins, filters and restores pins, then recenters on NYC fallback", async () => {
  const actor = makeActor();
  start();
  const user = userEvent.setup();
  expect(
    await screen.findByRole("region", { name: "Explore nearby" }),
  ).toBeInTheDocument();
  expect(mapCalls.style).toHaveBeenCalledWith(
    "https://tiles.openfreemap.org/styles/liberty",
  );
  expect(actor.listNearbyVendors).toHaveBeenCalledWith(
    { latitudeE6: 40712800n, longitudeE6: -74006000n },
    10000n,
  );
  for (const vendor of vendors)
    expect(
      await screen.findByRole("button", {
        name: `Open ${vendor.name}, sample listing`,
      }),
    ).toBeInTheDocument();
  const pills = screen.getByLabelText("Filter by category");
  expect(
    within(pills)
      .getAllByRole("button")
      .slice(0, 7)
      .map((b) => b.textContent),
  ).toEqual([
    "All",
    "Roadside Vendors",
    "Firewood",
    "Eggs",
    "Pumpkins",
    "Yard Sales",
    "Flea Markets",
  ]);
  await user.click(within(pills).getByRole("button", { name: "Eggs" }));
  expect(
    screen.getByRole("button", { name: "Open City Eggs, sample listing" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", {
      name: "Open Autumn Pumpkins, sample listing",
    }),
  ).not.toBeInTheDocument();
  await user.click(within(pills).getByRole("button", { name: "Eggs" }));
  expect(
    screen.getByRole("button", {
      name: "Open Neighborhood Yard Sale, sample listing",
    }),
  ).toBeInTheDocument();
  await user.click(
    screen.getByRole("button", { name: "Open City Eggs, sample listing" }),
  );
  expect(screen.getByText("Fresh eggs")).toBeInTheDocument();
  expect(actor.recordMyVendorView).toHaveBeenCalledWith("eggs");
  mapCalls.flyTo.mockClear();
  await user.click(
    screen.getByRole("button", {
      name: "Recenter map on current location or saved town",
    }),
  );
  expect(mapCalls.flyTo).toHaveBeenCalledWith(
    expect.objectContaining({ center: [-74.006, 40.7128] }),
  );
});

it("saves vendors, sorts route stops by distance, offers directions, and removes favorites", async () => {
  const actor = makeActor();
  start();
  const user = userEvent.setup();
  await screen.findByRole("button", { name: "Open City Eggs, sample listing" });
  await user.click(
    screen.getByRole("button", {
      name: "Open Neighborhood Yard Sale, sample listing",
    }),
  );
  await user.click(screen.getByRole("button", { name: "Add stop" }));
  await waitFor(() =>
    expect(actor.addMyRouteStop).toHaveBeenCalledWith("yard"),
  );
  await user.click(screen.getByRole("button", { name: "Close place details" }));
  await user.click(
    screen.getByRole("button", { name: "Open City Eggs, sample listing" }),
  );
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(actor.setMyFavorite).toHaveBeenCalledWith("eggs", true),
  );
  await user.click(screen.getByRole("button", { name: "Add stop" }));
  await waitFor(() =>
    expect(actor.addMyRouteStop).toHaveBeenCalledWith("eggs"),
  );
  await user.click(screen.getByRole("button", { name: "Routes" }));
  const list = await screen.findByRole("list", {
    name: "Saved stops, nearest first",
  });
  expect(
    within(list)
      .getAllByRole("heading")
      .map((h) => h.textContent),
  ).toEqual(["City Eggs", "Neighborhood Yard Sale"]);
  expect(
    screen.getByRole("link", { name: "Get walking directions to City Eggs" }),
  ).toHaveAttribute(
    "href",
    expect.stringContaining("destination=40.712800,-74.006000"),
  );
  await user.click(
    screen.getByRole("button", { name: "Remove City Eggs from route" }),
  );
  await user.click(screen.getByRole("button", { name: "Yes, remove" }));
  await waitFor(() =>
    expect(actor.removeMyRouteStop).toHaveBeenCalledWith("eggs"),
  );
  expect(
    within(list).queryByRole("heading", { name: "City Eggs" }),
  ).not.toBeInTheDocument();
  expect(
    within(list).getByRole("heading", { name: "Neighborhood Yard Sale" }),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Favorites" }));
  expect(
    await screen.findByRole("heading", { name: "City Eggs" }),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "View details" }));
  expect(screen.getByText("Fresh eggs")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Remove" }));
  await user.click(screen.getByRole("button", { name: "Remove favorite" }));
  await waitFor(() =>
    expect(
      screen.getByText("Your favorite places start here."),
    ).toBeInTheDocument(),
  );
});

it("resolves a ZIP and town through the public lookup and prompts correction for unknown places", async () => {
  makeActor();
  start();
  const user = userEvent.setup();
  await screen.findByRole("region", { name: "Explore nearby" });
  const fetchMock = vi.mocked(fetch);
  fetchMock.mockResolvedValueOnce({
    ok: true,
    json: async () => ({
      places: [
        {
          latitude: "40.714",
          longitude: "-74.008",
          "place name": "New York",
          "state abbreviation": "NY",
        },
      ],
    }),
  } as Response);
  await user.click(
    await screen.findByRole("button", { name: "Change location" }),
  );
  await user.type(
    screen.getByRole("textbox", { name: "ZIP or City, State" }),
    "10007",
  );
  await user.click(screen.getByRole("button", { name: "Find" }));
  expect(await screen.findByText("New York, NY")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith("https://api.zippopotam.us/us/10007");
  await user.click(screen.getByRole("button", { name: "Change location" }));
  await user.clear(screen.getByRole("textbox", { name: "ZIP or City, State" }));
  await user.type(
    screen.getByRole("textbox", { name: "ZIP or City, State" }),
    "New York, NY",
  );
  fetchMock.mockResolvedValueOnce({
    ok: true,
    json: async () => ({
      places: [
        {
          latitude: "40.714",
          longitude: "-74.008",
          "place name": "New York",
          "state abbreviation": "NY",
        },
      ],
    }),
  } as Response);
  await user.click(screen.getByRole("button", { name: "Find" }));
  expect(fetchMock).toHaveBeenCalledWith(
    "https://api.zippopotam.us/us/ny/New%20York",
  );
  await user.click(
    await screen.findByRole("button", { name: "Change location" }),
  );
  await user.clear(screen.getByRole("textbox", { name: "ZIP or City, State" }));
  await user.type(
    screen.getByRole("textbox", { name: "ZIP or City, State" }),
    "99999",
  );
  fetchMock.mockResolvedValueOnce({ ok: false, status: 404 } as Response);
  await user.click(screen.getByRole("button", { name: "Find" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Check the spelling or ZIP",
  );
});

it("searches visible sample cards and pins without losing category controls or the empty-state recovery", async () => {
  makeActor();
  start();
  const user = userEvent.setup();
  const search = await screen.findByRole("searchbox", {
    name: "Search local places",
  });
  await screen.findByRole("button", { name: "Open City Eggs, sample listing" });
  await user.type(search, "pumpkins");
  expect(
    screen.getByRole("button", {
      name: "View Autumn Pumpkins, sample listing",
    }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "View City Eggs, sample listing" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Open City Eggs, sample listing" }),
  ).not.toBeInTheDocument();
  await user.clear(search);
  await user.type(search, "no matching vendor");
  expect(screen.getByText(/No places match here/)).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Change location" }),
  ).toBeInTheDocument();
  await user.clear(search);
  expect(
    screen.getByRole("button", { name: "View City Eggs, sample listing" }),
  ).toBeInTheDocument();
});

it("offers verified account details and recent sample places with ordered bottom navigation", async () => {
  makeActor();
  start();
  const user = userEvent.setup();
  await screen.findByRole("region", { name: "Explore nearby" });
  expect(
    within(screen.getByRole("navigation", { name: "Dashboard navigation" }))
      .getAllByRole("button")
      .map((b) => b.textContent),
  ).toEqual(["Home", "Routes", "Favorites", "Profile"]);
  await user.click(
    screen.getByRole("button", { name: "Open City Eggs, sample listing" }),
  );
  await user.click(screen.getByRole("button", { name: "Profile" }));
  expect(await screen.findByText("City Eggs")).toBeInTheDocument();
  expect(screen.getByText("Verified hunter account")).toBeInTheDocument();
  expect(screen.getByText("ada@example.com")).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Recent places" }),
  ).toBeInTheDocument();
  expect(screen.getByText("Eggs · Sample listing")).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /register vendor/i }),
  ).not.toBeInTheDocument();
});

it("uses the NYC fallback after location permission is denied and can retry current position", async () => {
  const actor = makeActor();
  const getCurrentPosition = vi.fn(
    (success: PositionCallback, error: PositionErrorCallback) => {
      if (getCurrentPosition.mock.calls.length === 1)
        error({ code: 1 } as GeolocationPositionError);
      else
        success({
          coords: { latitude: 40.72, longitude: -74.01 },
        } as GeolocationPosition);
    },
  );
  vi.stubGlobal(
    "navigator",
    Object.assign(Object.create(navigator), {
      geolocation: { getCurrentPosition },
    }),
  );
  start();
  expect(
    await screen.findByText(
      /Location unavailable\. Browsing near New York City/,
    ),
  ).toBeInTheDocument();
  expect(
    await screen.findByRole("button", {
      name: "View City Eggs, sample listing",
    }),
  ).toBeInTheDocument();
  expect(actor.listNearbyVendors).toHaveBeenCalledWith(
    { latitudeE6: 40712800n, longitudeE6: -74006000n },
    10000n,
  );
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "Try current location" }));
  expect(await screen.findByText("Your current location")).toBeInTheDocument();
  await waitFor(() =>
    expect(actor.listNearbyVendors).toHaveBeenCalledWith(
      { latitudeE6: 40720000n, longitudeE6: -74010000n },
      10000n,
    ),
  );
});

it("returns to the NYC fallback after a prior town choice is cleared", async () => {
  vi.stubGlobal("navigator", {
    geolocation: {
      getCurrentPosition: vi.fn(
        (_success: PositionCallback, error: PositionErrorCallback) =>
          error({ code: 1 } as GeolocationPositionError),
      ),
    },
    userAgent: "Test desktop browser",
  });
  const actor = makeActor();
  start();
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", { name: "Change location" }),
  );
  vi.mocked(fetch).mockResolvedValueOnce({
    ok: true,
    json: async () => ({
      places: [
        {
          latitude: "40.714",
          longitude: "-74.008",
          "place name": "New York",
          "state abbreviation": "NY",
        },
      ],
    }),
  } as Response);
  await user.type(
    screen.getByRole("textbox", { name: "ZIP or City, State" }),
    "10007",
  );
  await user.click(screen.getByRole("button", { name: "Find" }));
  expect(await screen.findByText("New York, NY")).toBeInTheDocument();
  cleanup();
  window.localStorage.clear();
  actor.listNearbyVendors.mockClear();
  start();
  expect(
    await screen.findByText(
      /Location unavailable\. Browsing near New York City/,
    ),
  ).toBeInTheDocument();
  await waitFor(() =>
    expect(actor.listNearbyVendors).toHaveBeenCalledWith(
      { latitudeE6: 40712800n, longitudeE6: -74006000n },
      10000n,
    ),
  );
});

it("browses a saved town after location denial and adds a labeled nearby stop from Routes", async () => {
  window.localStorage.setItem(
    SAVED_TOWN_KEY,
    JSON.stringify({
      latitude: 40.72,
      longitude: -74.01,
      label: "Brooklyn, NY",
    }),
  );
  const getCurrentPosition = vi.fn(
    (_success: PositionCallback, error: PositionErrorCallback) =>
      error({ code: 1 } as GeolocationPositionError),
  );
  vi.stubGlobal("navigator", {
    geolocation: { getCurrentPosition },
    userAgent: "Test desktop browser",
  });
  const actor = makeActor();
  start();
  expect(await screen.findByText("Brooklyn, NY")).toBeInTheDocument();
  expect(
    await screen.findByRole("button", {
      name: "View City Eggs, sample listing",
    }),
  ).toBeInTheDocument();
  expect(actor.listNearbyVendors).toHaveBeenCalledWith(
    { latitudeE6: 40720000n, longitudeE6: -74010000n },
    10000n,
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Routes" }));
  expect(screen.getByText("Distances from Brooklyn, NY")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Add a stop" }));
  const picker = screen.getByRole("combobox", { name: "Add a nearby place" });
  expect(
    within(picker).getByRole("option", { name: "City Eggs · Sample listing" }),
  ).toBeInTheDocument();
  await user.selectOptions(picker, "eggs");
  await user.click(screen.getByRole("button", { name: "Add stop" }));
  await waitFor(() =>
    expect(actor.addMyRouteStop).toHaveBeenCalledWith("eggs"),
  );
  expect(
    await screen.findByRole("link", {
      name: "Get walking directions to City Eggs",
    }),
  ).toBeInTheDocument();
});

it("follows the manually chosen Home center in Routes rather than the device's nearby list", async () => {
  const getCurrentPosition = vi.fn((success: PositionCallback) =>
    success({
      coords: { latitude: 40.72, longitude: -74.01 },
    } as GeolocationPosition),
  );
  vi.stubGlobal("navigator", {
    geolocation: { getCurrentPosition },
    userAgent: "Test desktop browser",
  });
  const actor = makeActor();
  actor.listNearbyVendors.mockImplementation(async (location) =>
    location.latitudeE6 === 42700000n ? [vendors[1]] : [vendors[0]],
  );
  actor.getLocalCategories.mockImplementation(async (location) =>
    location.latitudeE6 === 42700000n
      ? [{ category: "Orchards", activeListings: 1n }]
      : [],
  );
  vi.mocked(fetch).mockResolvedValueOnce({
    ok: true,
    json: async () => ({
      places: [
        {
          latitude: "42.7",
          longitude: "-73.7",
          "place name": "Albany",
          "state abbreviation": "NY",
        },
      ],
    }),
  } as Response);
  start();
  const user = userEvent.setup();
  expect(await screen.findByText("Your current location")).toBeInTheDocument();
  expect(
    await screen.findByRole("button", {
      name: "View City Eggs, sample listing",
    }),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Change location" }));
  await user.type(
    screen.getByRole("textbox", { name: "ZIP or City, State" }),
    "Albany, NY",
  );
  await user.click(screen.getByRole("button", { name: "Find" }));
  expect(await screen.findByText("Albany, NY")).toBeInTheDocument();
  expect(
    await screen.findByRole("button", {
      name: "View Autumn Pumpkins, sample listing",
    }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "View City Eggs, sample listing" }),
  ).not.toBeInTheDocument();
  expect(
    await screen.findByRole("button", { name: "Orchards" }),
  ).toBeInTheDocument();
  expect(actor.getLocalCategories).toHaveBeenCalledWith(
    { latitudeE6: 42700000n, longitudeE6: -73700000n },
    10000n,
  );
  await user.click(screen.getByRole("button", { name: "Routes" }));
  expect(screen.getByText("Distances from Albany, NY")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Add a stop" }));
  const picker = screen.getByRole("combobox", { name: "Add a nearby place" });
  expect(
    await within(picker).findByRole("option", {
      name: "Autumn Pumpkins · Sample listing",
    }),
  ).toBeInTheDocument();
  expect(
    within(picker).queryByRole("option", {
      name: "City Eggs · Sample listing",
    }),
  ).not.toBeInTheDocument();
  await user.selectOptions(picker, "pumpkins");
  await user.click(screen.getByRole("button", { name: "Add stop" }));
  await waitFor(() =>
    expect(actor.addMyRouteStop).toHaveBeenCalledWith("pumpkins"),
  );
  expect(actor.listNearbyVendors).toHaveBeenCalledWith(
    { latitudeE6: 42700000n, longitudeE6: -73700000n },
    10000n,
  );
});

it("keeps the routes picker retryable when chosen-town listings fail", async () => {
  window.localStorage.setItem(
    SAVED_TOWN_KEY,
    JSON.stringify({
      latitude: 42.7,
      longitude: -73.7,
      label: "Albany, NY",
    }),
  );
  vi.stubGlobal("navigator", {
    geolocation: {
      getCurrentPosition: vi.fn(
        (_success: PositionCallback, error: PositionErrorCallback) =>
          error({ code: 1 } as GeolocationPositionError),
      ),
    },
    userAgent: "Test desktop browser",
  });
  const actor = makeActor();
  actor.listNearbyVendors.mockImplementation(async (location) => {
    if (
      location.latitudeE6 === 42700000n &&
      actor.listNearbyVendors.mock.calls.filter(
        ([point]) => point.latitudeE6 === 42700000n,
      ).length <= 2
    )
      throw new Error("Town unavailable");
    return location.latitudeE6 === 42700000n ? [vendors[1]] : vendors;
  });
  start();
  const user = userEvent.setup();
  expect(
    await screen.findByText(/Places near this town didn’t load/),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Routes" }));
  await user.click(screen.getByRole("button", { name: "Add a stop" }));
  expect(
    screen.getByText(/Places near Albany, NY didn’t load/),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Try again" }));
  const picker = await screen.findByRole("combobox", {
    name: "Add a nearby place",
  });
  expect(
    within(picker).getByRole("option", {
      name: "Autumn Pumpkins · Sample listing",
    }),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Profile" }));
  expect(screen.getByText("Verified hunter account")).toBeInTheDocument();
});

it("uses the device location for nearby reads and Routes distances when permission is granted", async () => {
  const getCurrentPosition = vi.fn((success: PositionCallback) =>
    success({
      coords: { latitude: 40.72, longitude: -74.01 },
    } as GeolocationPosition),
  );
  vi.stubGlobal("navigator", {
    geolocation: { getCurrentPosition },
    userAgent: "Test desktop browser",
  });
  const actor = makeActor();
  start();
  expect(await screen.findByText("Your current location")).toBeInTheDocument();
  await waitFor(() =>
    expect(actor.listNearbyVendors).toHaveBeenCalledWith(
      { latitudeE6: 40720000n, longitudeE6: -74010000n },
      10000n,
    ),
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Routes" }));
  expect(
    screen.getByText("Distances from your current location"),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Add a stop" }));
  const picker = screen.getByRole("combobox", { name: "Add a nearby place" });
  expect(
    within(picker).getByRole("option", { name: "City Eggs · Sample listing" }),
  ).toBeInTheDocument();
  await user.selectOptions(picker, "eggs");
  await user.click(screen.getByRole("button", { name: "Add stop" }));
  expect(
    await screen.findByRole("link", {
      name: "Get walking directions to City Eggs",
    }),
  ).toHaveAttribute(
    "href",
    expect.stringContaining("destination=40.712800,-74.006000"),
  );
});

it("retries a failed nearby read without locking Favorites or Profile", async () => {
  const actor = makeActor();
  actor.listNearbyVendors.mockRejectedValueOnce(new Error("Offline"));
  start();
  const user = userEvent.setup();
  expect(
    await screen.findByText(/Nearby places didn’t load/),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Favorites" }));
  expect(
    await screen.findByText("Your favorite places start here."),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Profile" }));
  expect(
    screen.getByRole("heading", { name: "Recent places" }),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Home" }));
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(
    await screen.findByRole("button", {
      name: "View City Eggs, sample listing",
    }),
  ).toBeInTheDocument();
  expect(actor.listNearbyVendors).toHaveBeenCalledTimes(2);
});

it("keeps the nearby list usable when the map fails and restores the map on retry", async () => {
  makeActor();
  mapCalls.failNext = true;
  start();
  const user = userEvent.setup();
  expect(
    await screen.findByText(/Map unavailable\. You can still browse places/),
  ).toBeInTheDocument();
  await user.click(
    await screen.findByRole("button", {
      name: "View City Eggs, sample listing",
    }),
  );
  expect(screen.getByText("Fresh eggs")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Retry map" }));
  await waitFor(() =>
    expect(mapCalls.style).toHaveBeenCalledWith(
      "https://tiles.openfreemap.org/styles/liberty",
    ),
  );
  expect(
    screen.queryByText(/Map unavailable\. You can still browse places/),
  ).not.toBeInTheDocument();
});
