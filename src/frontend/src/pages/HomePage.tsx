import { createActor } from "@/backend";
import { useDashboardContext } from "@/hooks/useDashboard";
import type { HomePageProps } from "@/hooks/useOnboarding";
import type { Vendor } from "@/types/dashboard";
import {
  FALLBACK_CENTER,
  SAVED_TOWN_KEY,
  fromBackendLocation,
  toBackendLocation,
} from "@/types/dashboard";
import { useActor } from "@caffeineai/core-infrastructure";
import { useQuery } from "@tanstack/react-query";
import {
  Heart,
  LocateFixed,
  MapPin,
  Navigation,
  Search,
  X,
} from "lucide-react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";

const INITIAL_CATEGORIES = [
  "All",
  "Roadside Vendors",
  "Firewood",
  "Eggs",
  "Pumpkins",
  "Yard Sales",
  "Flea Markets",
];

export default function HomePage({ profile }: HomePageProps) {
  const dashboard = useDashboardContext();
  const { actor, isFetching } = useActor(createActor);
  const town = dashboard.savedTown;
  const [townInput, setTownInput] = useState("");
  const [townBusy, setTownBusy] = useState(false);
  const [townError, setTownError] = useState("");
  const [showTownForm, setShowTownForm] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [tiles, setTiles] = useState<"loading" | "ready" | "error">("loading");
  const [mapReady, setMapReady] = useState(false);
  const [mapAttempt, setMapAttempt] = useState(0);
  const canvasRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const firstPosition = useRef(false);

  const center = dashboard.activeTown ?? dashboard.center;
  const centerRef = useRef(center);
  const townIsCenter = !!dashboard.activeTown;
  const location = toBackendLocation({ ...center, source: "fallback" });
  // The shared dashboard fetch follows device location. A manually chosen town
  // needs its own nearby read until the shared context exposes a center setter.
  const townVendors = useQuery({
    queryKey: [
      "dashboard",
      "town-nearby",
      location.latitudeE6.toString(),
      location.longitudeE6.toString(),
    ],
    queryFn: () => {
      if (!actor) throw new Error("Places are unavailable right now.");
      return actor.listNearbyVendors(location, 10000n);
    },
    enabled: townIsCenter && !!actor && !isFetching,
  });
  const townCategories = useQuery({
    queryKey: [
      "dashboard",
      "town-categories",
      location.latitudeE6.toString(),
      location.longitudeE6.toString(),
    ],
    queryFn: () => {
      if (!actor) throw new Error("Categories are unavailable right now.");
      return actor.getLocalCategories(location, 10000n);
    },
    enabled: townIsCenter && !!actor && !isFetching,
  });
  const vendors = townIsCenter ? (townVendors.data ?? []) : dashboard.vendors;
  const activeVendors = useMemo(
    () => vendors.filter((vendor) => vendor.active),
    [vendors],
  );
  const categories = useMemo(
    () => [
      ...INITIAL_CATEGORIES,
      ...(townIsCenter ? (townCategories.data ?? []) : dashboard.categories)
        .map((item) => item.category)
        .filter(
          (item) =>
            !INITIAL_CATEGORIES.some(
              (initial) => initial.toLowerCase() === item.toLowerCase(),
            ),
        ),
    ],
    [dashboard.categories, townIsCenter, townCategories.data],
  );
  const filtered = useMemo(
    () =>
      activeVendors.filter((vendor) => {
        const term = query.trim().toLowerCase();
        return (
          (category === "All" ||
            vendor.category.toLowerCase() === category.toLowerCase()) &&
          (!term ||
            `${vendor.name} ${vendor.category} ${vendor.description}`
              .toLowerCase()
              .includes(term))
        );
      }),
    [activeVendors, category, query],
  );
  const selected = filtered.find((vendor) => vendor.id === selectedId) ?? null;
  const detail = useQuery({
    queryKey: ["dashboard", "vendor", selectedId],
    queryFn: () => {
      if (!actor || !selectedId) throw new Error("Place is unavailable.");
      return actor.getVendorDetails(selectedId);
    },
    enabled: !!selectedId && !!actor && !isFetching,
  });
  const saved =
    !!selected && !!dashboard.hunterState?.favoriteIds.includes(selected.id);
  const inRoute =
    !!selected && !!dashboard.hunterState?.routeIds.includes(selected.id);

  useEffect(() => {
    if (!canvasRef.current) return;
    let map: maplibregl.Map;
    let active = true;
    if (mapAttempt > 0) firstPosition.current = false;
    setMapReady(false);
    setTiles("loading");
    try {
      map = new maplibregl.Map({
        container: canvasRef.current,
        style: "https://tiles.openfreemap.org/styles/liberty",
        center: [centerRef.current.longitude, centerRef.current.latitude],
        zoom: 13.7,
        pitch: 45,
        bearing: -8,
        attributionControl: false,
      });
    } catch {
      setTiles("error");
      return;
    }
    mapRef.current = map;
    map.addControl(
      new maplibregl.AttributionControl({ compact: false }),
      "bottom-left",
    );
    const timeout = window.setTimeout(() => {
      if (active)
        setTiles((current) => (current === "loading" ? "error" : current));
    }, 12000);
    map.on("load", () => {
      if (!active) return;
      const source = map.getSource("openmaptiles");
      if (source && !map.getLayer("hopp-buildings")) {
        map.addLayer({
          id: "hopp-buildings",
          type: "fill-extrusion",
          source: "openmaptiles",
          "source-layer": "building",
          minzoom: 14,
          paint: {
            "fill-extrusion-color": "#d7dfe0",
            "fill-extrusion-height": [
              "coalesce",
              ["get", "render_height"],
              ["get", "height"],
              8,
            ],
            "fill-extrusion-base": [
              "coalesce",
              ["get", "render_min_height"],
              0,
            ],
            "fill-extrusion-opacity": 0.72,
          },
        });
      }
      setMapReady(true);
      setTiles("ready");
      window.clearTimeout(timeout);
    });
    map.on("error", () => {
      if (active) setTiles("error");
    });
    return () => {
      active = false;
      window.clearTimeout(timeout);
      mapRef.current = null;
      map.remove();
    };
  }, [mapAttempt]);

  useEffect(() => {
    centerRef.current = center;
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: [center.longitude, center.latitude],
      zoom: 14,
      essential: true,
      duration:
        firstPosition.current &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 750
          : 0,
    });
    firstPosition.current = true;
  }, [center]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    for (const marker of markersRef.current) marker.remove();
    markersRef.current = filtered.map((vendor, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `flex h-11 w-11 items-center justify-center rounded-full border-2 border-card ${vendor.isSample ? "bg-map-pin" : "bg-primary"} text-primary-foreground shadow-map-overlay transition-transform duration-300 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`;
      button.setAttribute(
        "aria-label",
        `Open ${vendor.name}${vendor.isSample ? ", sample listing" : ""}`,
      );
      button.setAttribute("data-ocid", `home.vendor.${index + 1}.map_marker`);
      button.innerHTML =
        '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>';
      button.addEventListener("click", () => {
        setSelectedId(vendor.id);
        setActionError("");
        void dashboard.recordView(vendor.id).catch(() => {});
      });
      const point = fromBackendLocation(vendor.location);
      return new maplibregl.Marker({ element: button, anchor: "bottom" })
        .setLngLat([point.longitude, point.latitude])
        .addTo(map);
    });
    return () => {
      for (const marker of markersRef.current) marker.remove();
      markersRef.current = [];
    };
  }, [filtered, mapReady, dashboard.recordView]);

  const selectVendor = (vendor: Vendor) => {
    setSelectedId(vendor.id);
    setActionError("");
    const point = fromBackendLocation(vendor.location);
    mapRef.current?.flyTo({
      center: [point.longitude, point.latitude],
      zoom: 15.5,
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : 650,
    });
    void dashboard.recordView(vendor.id).catch(() => {});
  };

  const recenter = () => {
    if (dashboard.locationState === "found") {
      dashboard.setSelectedTown(null);
      mapRef.current?.flyTo({
        center: [dashboard.center.longitude, dashboard.center.latitude],
        zoom: 14,
        duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0
          : 700,
      });
    } else if (town) {
      dashboard.setSelectedTown(town);
      mapRef.current?.flyTo({
        center: [town.longitude, town.latitude],
        zoom: 14,
        duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0
          : 700,
      });
    } else {
      dashboard.locate();
      mapRef.current?.flyTo({
        center: [FALLBACK_CENTER.longitude, FALLBACK_CENTER.latitude],
        zoom: 14,
        duration: 600,
      });
      setShowTownForm(true);
    }
  };

  const resolveTown = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = townInput.trim();
    const cityMatch = /^(.+?),\s*([a-z]{2})$/i.exec(input);
    if (!/^\d{5}$/.test(input) && !cityMatch) {
      setTownError(
        "Enter a 5-digit ZIP or a city and two-letter state, such as Albany, NY.",
      );
      return;
    }
    setTownBusy(true);
    setTownError("");
    try {
      const path = cityMatch
        ? `${cityMatch[2].toLowerCase()}/${encodeURIComponent(cityMatch[1].trim())}`
        : input;
      const response = await fetch(`https://api.zippopotam.us/us/${path}`);
      if (!response.ok)
        throw new Error(
          response.status === 404
            ? "We couldn't find that place. Check the spelling or ZIP and try again."
            : "Location lookup is unavailable. Please try again.",
        );
      const payload: unknown = await response.json();
      if (
        !payload ||
        typeof payload !== "object" ||
        !("places" in payload) ||
        !Array.isArray(payload.places)
      )
        throw new Error(
          "Location lookup returned an unexpected result. Please try again.",
        );
      const place: unknown = payload.places[0];
      if (
        !place ||
        typeof place !== "object" ||
        !("latitude" in place) ||
        !("longitude" in place) ||
        !("place name" in place)
      )
        throw new Error(
          "That location has no map coordinates. Try another ZIP or city.",
        );
      const latitude = Number(place.latitude);
      const longitude = Number(place.longitude);
      // City-to-ZIP results carry the state on the response, while ZIP results
      // carry it on each place.
      const state =
        "state abbreviation" in place
          ? place["state abbreviation"]
          : "state abbreviation" in payload
            ? payload["state abbreviation"]
            : cityMatch?.[2].toUpperCase();
      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        typeof place["place name"] !== "string" ||
        typeof state !== "string"
      )
        throw new Error(
          "That location has no map coordinates. Try another ZIP or city.",
        );
      const next = {
        latitude,
        longitude,
        label: `${place["place name"]}, ${state}`,
      };
      dashboard.setSavedTown(next);
      dashboard.setSelectedTown(next);
      setCategory("All");
      setShowTownForm(false);
      setSelectedId(null);
      try {
        window.localStorage.setItem(SAVED_TOWN_KEY, JSON.stringify(next));
      } catch {
        /* Saving a preference is optional. */
      }
    } catch (error) {
      setTownError(
        error instanceof Error
          ? error.message
          : "Location lookup is unavailable. Please try again.",
      );
    } finally {
      setTownBusy(false);
    }
  };

  return (
    <section
      className="flex min-h-full flex-col animate-view-in bg-background"
      aria-label="Explore nearby"
      data-ocid="home.map.section"
    >
      <div className="relative z-10 border-b border-border bg-card px-5 pb-4 pt-5 sm:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
                The neighborhood edit
              </p>
              <h1 className="mt-1 font-display text-2xl tracking-tight sm:text-3xl">
                Explore nearby,{" "}
                {profile.name.trim().split(/\s+/)[0] || "friend"}.
              </h1>
              <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />{" "}
                <span className="truncate">
                  {townIsCenter && town
                    ? town.label
                    : dashboard.locationState === "found"
                      ? "Your current location"
                      : "New York City · approximate location"}
                </span>
              </p>
              {dashboard.locationState === "unavailable" && !townIsCenter && (
                <div
                  className="mt-1 text-xs text-muted-foreground"
                  data-ocid="home.location.error_state"
                >
                  Location unavailable. Browsing near New York City.{" "}
                  <button
                    type="button"
                    onClick={dashboard.locate}
                    className="min-h-11 font-medium text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    data-ocid="home.location.retry.button"
                  >
                    Try current location
                  </button>{" "}
                  or choose a town.
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowTownForm((value) => !value)}
              className="shrink-0 rounded-xl border border-border bg-card px-3 py-2.5 text-xs font-medium text-primary transition-colors duration-300 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-ocid="home.town.toggle"
            >
              Change location
            </button>
          </div>
          {showTownForm && (
            <form
              onSubmit={(event) => void resolveTown(event)}
              className="mb-4 rounded-xl bg-muted/60 p-3"
              data-ocid="home.town.panel"
            >
              <label
                htmlFor="town-lookup"
                className="mb-1.5 block text-xs font-medium"
              >
                ZIP or City, State
              </label>
              <div className="flex gap-2">
                <input
                  id="town-lookup"
                  name="town"
                  value={townInput}
                  onChange={(event) => setTownInput(event.target.value)}
                  placeholder="e.g. 10001 or Albany, NY…"
                  autoComplete="address-level2"
                  className="min-h-11 min-w-0 flex-1 rounded-lg border border-input bg-card px-3 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  data-ocid="home.town.input"
                />
                <button
                  type="submit"
                  disabled={townBusy}
                  className="min-h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity duration-300 hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                  data-ocid="home.town.submit_button"
                >
                  {townBusy ? "Finding…" : "Find"}
                </button>
              </div>
              {townError && (
                <p
                  role="alert"
                  className="mt-2 text-xs text-destructive"
                  data-ocid="home.town.error_state"
                >
                  {townError}
                </p>
              )}
            </form>
          )}
          <label htmlFor="vendor-search" className="sr-only">
            Search local places
          </label>
          <div className="flex min-h-12 items-center gap-3 rounded-xl border border-input bg-background px-4 focus-within:ring-2 focus-within:ring-ring">
            <Search
              className="h-4 w-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="vendor-search"
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setSelectedId(null);
              }}
              placeholder="Search local places…"
              className="w-full bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
              data-ocid="home.vendor.search_input"
            />
          </div>
          <div
            className="dashboard-scroll-strip -mx-5 mt-3 flex gap-2 px-5 sm:-mx-8 sm:px-8"
            aria-label="Filter by category"
          >
            {categories.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={category === item}
                onClick={() => {
                  setCategory(category === item ? "All" : item);
                  setSelectedId(null);
                }}
                className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${category === item ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-muted"}`}
                data-ocid={`home.category.${item.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.toggle`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div
        className="relative dashboard-map-height min-h-[350px] flex-1 bg-map-ground"
        data-ocid="home.map.panel"
      >
        <div
          ref={canvasRef}
          className="absolute inset-0"
          aria-label="Interactive local places map"
          data-ocid="home.map.canvas_target"
        />
        {tiles !== "ready" && (
          <div
            className="absolute left-4 top-4 max-w-[17rem] rounded-xl bg-card/95 px-4 py-3 text-xs shadow-map-overlay"
            data-ocid={
              tiles === "error"
                ? "home.map.error_state"
                : "home.map.loading_state"
            }
          >
            <p>
              {tiles === "error"
                ? "Map unavailable. You can still browse places in the list below."
                : "Drawing the neighborhood map…"}
            </p>
            {tiles === "error" && (
              <button
                type="button"
                onClick={() => setMapAttempt((attempt) => attempt + 1)}
                className="mt-2 min-h-11 font-medium text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-ocid="home.map.retry.button"
              >
                Retry map
              </button>
            )}
          </div>
        )}
        <div className="absolute bottom-12 right-4 flex flex-col items-end gap-2 sm:right-8">
          <button
            type="button"
            onClick={recenter}
            aria-label="Recenter map on current location or saved town"
            title="Recenter map"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-map-overlay transition-transform duration-300 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            data-ocid="home.location.button"
          >
            <LocateFixed className="h-5 w-5" aria-hidden="true" />
          </button>
          {filtered.some((vendor) => vendor.isSample) && (
            <span className="rounded-full bg-card/95 px-3 py-1.5 text-[11px] font-medium text-foreground shadow-map-overlay">
              ● Sample listings marked
            </span>
          )}
        </div>
      </div>
      <div
        className="relative z-10 border-t border-border bg-background px-5 py-6 sm:px-8"
        id="nearby-places"
      >
        <div className="mx-auto max-w-7xl">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 className="font-display text-2xl tracking-tight">
              Worth a look
            </h2>
            <span className="text-xs text-muted-foreground">
              {filtered.length} {filtered.length === 1 ? "place" : "places"}
            </span>
          </div>
          {townIsCenter && townVendors.isPending ? (
            <p
              className="rounded-xl bg-card p-5 text-sm text-muted-foreground"
              data-ocid="home.vendor.loading_state"
            >
              Finding places near {town?.label}…
            </p>
          ) : townIsCenter && townVendors.isError ? (
            <div
              className="rounded-xl bg-card p-5 text-sm"
              data-ocid="home.vendor.error_state"
            >
              <p>Places near this town didn’t load.</p>
              <button
                type="button"
                onClick={() => void townVendors.refetch()}
                className="mt-2 font-medium text-primary underline"
                data-ocid="home.vendor.retry.button"
              >
                Try again
              </button>
            </div>
          ) : !townIsCenter && dashboard.nearbyError ? (
            <div
              className="rounded-xl border border-border bg-card p-5 text-sm"
              data-ocid="home.vendor.error_state"
            >
              <p>Nearby places didn’t load. Please try again.</p>
              <button
                type="button"
                onClick={() => void dashboard.retryNearby()}
                className="mt-2 min-h-11 font-medium text-primary underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-ocid="dashboard.retry.button"
              >
                Try again
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <p
              className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground"
              data-ocid="home.vendor.empty_state"
            >
              No places match here. Try another category or search, or change
              your location.
            </p>
          ) : (
            <div
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
              data-ocid="home.vendor.list"
            >
              {filtered.map((vendor, index) => (
                <div
                  key={vendor.id}
                  className="flex min-w-0 items-center rounded-xl border border-border bg-card pr-2 shadow-sm transition-transform duration-300 hover:-translate-y-0.5"
                  data-ocid={`home.vendor.${index + 1}.card`}
                >
                  <button
                    type="button"
                    onClick={() => selectVendor(vendor)}
                    className="flex min-h-[88px] min-w-0 flex-1 items-center gap-3 p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={`View ${vendor.name}${vendor.isSample ? ", sample listing" : ""}`}
                    data-ocid={`home.vendor.${index + 1}.open_button`}
                  >
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                      <MapPin className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {vendor.name}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {vendor.category}
                      </span>
                      {vendor.isSample && (
                        <span className="mt-1 inline-block rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                          Sample listing
                        </span>
                      )}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={dashboard.actionPending}
                    onClick={() => {
                      setActionError("");
                      const isSaved =
                        dashboard.hunterState?.favoriteIds.includes(
                          vendor.id,
                        ) ?? false;
                      void dashboard
                        .setFavorite({ id: vendor.id, saved: !isSaved })
                        .catch(() => {
                          setSelectedId(vendor.id);
                          setActionError(
                            "Couldn't update your saved places. Try again.",
                          );
                        });
                    }}
                    aria-label={`${dashboard.hunterState?.favoriteIds.includes(vendor.id) ? "Remove" : "Save"} ${vendor.name} ${dashboard.hunterState?.favoriteIds.includes(vendor.id) ? "from" : "to"} favorites`}
                    aria-pressed={
                      dashboard.hunterState?.favoriteIds.includes(vendor.id) ??
                      false
                    }
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-primary transition-colors duration-300 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                    data-ocid={`home.vendor.${index + 1}.save_button`}
                  >
                    <Heart
                      className="h-5 w-5"
                      fill={
                        dashboard.hunterState?.favoriteIds.includes(vendor.id)
                          ? "currentColor"
                          : "none"
                      }
                      aria-hidden="true"
                    />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {selected && (
        <div
          className="fixed inset-x-3 bottom-[calc(var(--dashboard-tabbar-height)+env(safe-area-inset-bottom,0px)+0.75rem)] z-20 mx-auto max-h-[calc(100dvh-var(--dashboard-tabbar-height)-5rem)] max-w-lg overflow-y-auto rounded-xl border border-border bg-card p-5 shadow-map-overlay animate-view-in"
          data-ocid="home.vendor.detail.panel"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-primary">
                {selected.isSample ? "Sample listing · " : ""}
                {selected.category}
              </p>
              <h2 className="mt-1 truncate font-display text-xl">
                {selected.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              aria-label="Close place details"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-ocid="home.vendor.detail.close_button"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
            {detail.data?.description ||
              selected.description ||
              "A nearby place to explore."}
          </p>
          {detail.isError && (
            <p
              className="mt-1 text-xs text-destructive"
              data-ocid="home.vendor.detail.error_state"
            >
              More details could not be loaded.
            </p>
          )}
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              disabled={dashboard.actionPending}
              onClick={() =>
                void dashboard
                  .setFavorite({ id: selected.id, saved: !saved })
                  .catch(() =>
                    setActionError(
                      "Couldn't update your saved places. Try again.",
                    ),
                  )
              }
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-border text-sm font-medium transition-colors duration-300 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
              data-ocid="home.vendor.save.button"
            >
              <Heart
                className="h-4 w-4"
                fill={saved ? "currentColor" : "none"}
                aria-hidden="true"
              />
              {saved ? "Remove saved" : "Save"}
            </button>
            <button
              type="button"
              disabled={dashboard.actionPending}
              onClick={() => {
                setActionError("");
                void (
                  inRoute
                    ? dashboard.removeStop(selected.id)
                    : dashboard.addStop(selected.id)
                ).catch(() =>
                  setActionError("Couldn't update your route. Try again."),
                );
              }}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-medium text-primary-foreground transition-opacity duration-300 hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
              data-ocid="home.vendor.add_stop.button"
            >
              <Navigation className="h-4 w-4" aria-hidden="true" />
              {inRoute ? "Remove stop" : "Add stop"}
            </button>
          </div>
          {actionError && (
            <p
              role="alert"
              className="mt-2 text-xs text-destructive"
              data-ocid="home.vendor.action.error_state"
            >
              {actionError}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
