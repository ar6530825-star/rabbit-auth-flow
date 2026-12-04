import { createActor } from "@/backend";
import { useDashboardContext, useVendorDetails } from "@/hooks/useDashboard";
import { fromBackendLocation, toBackendLocation } from "@/types/dashboard";
import type { Vendor, VendorId } from "@/types/dashboard";
import { useActor } from "@caffeineai/core-infrastructure";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  Compass,
  MapPin,
  Plus,
  RotateCw,
  Trash2,
} from "lucide-react";
import type { FormEvent } from "react";
import { useCallback, useEffect, useState } from "react";

function StopDetails({
  id,
  onResolved,
}: {
  id: VendorId;
  onResolved: (id: VendorId, vendor: Vendor | null) => void;
}) {
  const { data, isSuccess, isError } = useVendorDetails(id);

  useEffect(() => {
    if (isSuccess || isError) onResolved(id, data ?? null);
  }, [id, data, isSuccess, isError, onResolved]);

  return null;
}

function distanceKm(
  latitude1: number,
  longitude1: number,
  latitude2: number,
  longitude2: number,
) {
  const radians = Math.PI / 180;
  const deltaLatitude = (latitude2 - latitude1) * radians;
  const deltaLongitude = (longitude2 - longitude1) * radians;
  const haversine =
    Math.sin(deltaLatitude / 2) ** 2 +
    Math.cos(latitude1 * radians) *
      Math.cos(latitude2 * radians) *
      Math.sin(deltaLongitude / 2) ** 2;
  return 6371.0088 * 2 * Math.asin(Math.sqrt(Math.min(1, haversine)));
}

export default function RoutesPage() {
  const {
    center,
    activeTown,
    locationState,
    vendors,
    hunterState,
    hunterError,
    retryHunter,
    addStop,
    removeStop,
    actionPending,
  } = useDashboardContext();
  const { actor, isFetching } = useActor(createActor);
  const origin = activeTown ?? center;
  const townLocation = activeTown
    ? toBackendLocation({ ...activeTown, source: "fallback" })
    : null;
  const townVendors = useQuery({
    queryKey: [
      "dashboard",
      "town-nearby",
      townLocation?.latitudeE6.toString(),
      townLocation?.longitudeE6.toString(),
    ],
    queryFn: () => {
      if (!actor || !townLocation)
        throw new Error("Places are unavailable right now.");
      return actor.listNearbyVendors(townLocation, 10000n);
    },
    enabled: !!activeTown && !!actor && !isFetching,
  });
  const pickerVendors = activeTown ? (townVendors.data ?? []) : vendors;
  const [details, setDetails] = useState<Record<VendorId, Vendor | null>>({});
  const [removingId, setRemovingId] = useState<VendorId | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<VendorId | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<VendorId>("");
  const [confirmingId, setConfirmingId] = useState<VendorId | null>(null);
  const onResolved = useCallback((id: VendorId, vendor: Vendor | null) => {
    setDetails((previous) =>
      previous[id] === vendor ? previous : { ...previous, [id]: vendor },
    );
  }, []);

  const routeIds = hunterState?.routeIds ?? [];
  const nearbyById = new Map(
    pickerVendors.map((vendor) => [vendor.id, vendor]),
  );
  const availableVendors = pickerVendors
    .filter((vendor) => vendor.active && !routeIds.includes(vendor.id))
    .sort((a, b) => a.name.localeCompare(b.name));
  const missingIds = routeIds.filter((id) => !nearbyById.has(id));
  const waitingForDetails = missingIds.some((id) => !(id in details));
  const stops = routeIds
    .map((id) => ({ id, vendor: nearbyById.get(id) ?? details[id] ?? null }))
    .sort((a, b) => {
      const aPosition = a.vendor && fromBackendLocation(a.vendor.location);
      const bPosition = b.vendor && fromBackendLocation(b.vendor.location);
      const aDistance = aPosition
        ? distanceKm(
            origin.latitude,
            origin.longitude,
            aPosition.latitude,
            aPosition.longitude,
          )
        : Number.POSITIVE_INFINITY;
      const bDistance = bPosition
        ? distanceKm(
            origin.latitude,
            origin.longitude,
            bPosition.latitude,
            bPosition.longitude,
          )
        : Number.POSITIVE_INFINITY;
      return aDistance - bDistance || a.id.localeCompare(b.id);
    });

  const handleRemove = async (id: VendorId) => {
    setRemoveError(null);
    setRemovingId(id);
    try {
      await removeStop(id);
      setConfirmingId(null);
    } catch {
      setRemoveError("Couldn't remove that stop. Please try again.");
    } finally {
      setRemovingId(null);
    }
  };

  const handleAdd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (
      !selectedId ||
      !availableVendors.some((vendor) => vendor.id === selectedId)
    )
      return;
    setAddError(null);
    setAddingId(selectedId);
    try {
      await addStop(selectedId);
      setSelectedId("");
      setPickerOpen(false);
    } catch {
      setAddError("Couldn't add that place. Please try again.");
    } finally {
      setAddingId(null);
    }
  };

  return (
    <section
      className="mx-auto w-full max-w-3xl animate-view-in px-5 pb-12 pt-8 sm:px-8 sm:pt-12"
      aria-labelledby="routes-title"
      data-ocid="routes.page"
    >
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
        The way ahead
      </p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <h1
          id="routes-title"
          className="font-display text-4xl tracking-tight sm:text-5xl"
        >
          Routes
        </h1>
        {!!routeIds.length && (
          <span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground">
            {routeIds.length} {routeIds.length === 1 ? "stop" : "stops"}
          </span>
        )}
      </div>
      <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">
        Your stops, shown nearest first. Add a nearby place or get walking
        directions to any stop.
      </p>
      <p
        className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"
        aria-live="polite"
      >
        <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        {activeTown
          ? `Distances from ${activeTown.label}`
          : locationState === "locating"
            ? "Checking your location; distances may change."
            : center.source === "current"
              ? "Distances from your current location"
              : "Location unavailable · distances from New York City"}
      </p>

      {removeError && (
        <p
          className="mt-6 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
          data-ocid="routes.remove.error_state"
        >
          {removeError}
        </p>
      )}

      {hunterError ? (
        <div
          className="mt-8 rounded-xl border border-border bg-card p-7 text-center shadow-sm"
          role="alert"
          data-ocid="routes.error_state"
        >
          <Compass
            className="mx-auto h-8 w-8 text-primary"
            aria-hidden="true"
          />
          <h2 className="mt-4 font-display text-2xl">We lost your stops.</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Please check your connection and try again.
          </p>
          <button
            type="button"
            onClick={() => void retryHunter()}
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity duration-300 hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            data-ocid="routes.retry.button"
          >
            <RotateCw className="h-4 w-4" aria-hidden="true" /> Try again
          </button>
        </div>
      ) : !hunterState || waitingForDetails ? (
        <output
          className="mt-8 rounded-xl border border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground"
          data-ocid="routes.loading_state"
        >
          Gathering your stops…
        </output>
      ) : stops.length === 0 ? (
        <div
          className="mt-8 rounded-xl border border-border bg-card px-6 py-10 text-center shadow-sm"
          data-ocid="routes.empty_state"
        >
          <span
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-primary"
            aria-hidden="true"
          >
            <Compass className="h-7 w-7" strokeWidth={1.5} />
          </span>
          <h2 className="mt-5 font-display text-2xl tracking-tight">
            Your journey starts here.
          </h2>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
            No stops saved yet. Explore nearby places on Home, or add one from
            here to start your route.
          </p>
        </div>
      ) : (
        <ol
          className="mt-8 space-y-3"
          aria-label="Saved stops, nearest first"
          data-ocid="routes.list"
        >
          {stops.map(({ id, vendor }, index) => {
            const position = vendor && fromBackendLocation(vendor.location);
            const kilometers = position
              ? distanceKm(
                  origin.latitude,
                  origin.longitude,
                  position.latitude,
                  position.longitude,
                )
              : null;
            const destination =
              position &&
              `${position.latitude.toFixed(6)},${position.longitude.toFixed(6)}`;
            const mapsUrl = destination
              ? /iPad|iPhone|iPod/i.test(navigator.userAgent)
                ? `https://maps.apple.com/?daddr=${destination}&dirflg=w`
                : `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=walking`
              : null;

            return (
              <li
                key={id}
                className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5"
                data-ocid={`routes.item.${index + 1}`}
              >
                <div className="flex items-start gap-4">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary font-mono text-xs font-semibold tabular-nums text-primary"
                    aria-label={`Stop ${index + 1}`}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="min-w-0 break-words font-display text-xl leading-tight text-foreground">
                        {vendor?.name ?? "Place unavailable"}
                      </h2>
                      {vendor?.isSample && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          Sample listing
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {vendor
                        ? `${vendor.category} · ${kilometers === null ? "Distance unavailable" : kilometers < 1 ? `${Math.round(kilometers * 1000)} m away` : `${kilometers.toFixed(1)} km away`}`
                        : "This saved place is no longer available."}
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4 sm:pl-[3.25rem]">
                  {mapsUrl && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity duration-300 hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none"
                      data-ocid={`routes.navigate.link.${index + 1}`}
                      aria-label={`Get walking directions to ${vendor?.name}`}
                    >
                      Get directions{" "}
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </a>
                  )}
                  {confirmingId === id ? (
                    <fieldset className="m-0 flex min-w-0 flex-wrap items-center gap-2 border-0 p-0">
                      <legend className="sr-only">
                        Remove {vendor?.name ?? "unavailable place"} from route?
                      </legend>
                      <span className="text-xs text-muted-foreground">
                        Remove this stop?
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleRemove(id)}
                        disabled={actionPending}
                        className="min-h-11 rounded-xl bg-destructive px-4 text-sm font-medium text-destructive-foreground transition-opacity duration-300 hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 motion-reduce:transition-none"
                        data-ocid={`routes.confirm.button.${index + 1}`}
                      >
                        {removingId === id ? "Removing…" : "Yes, remove"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingId(null)}
                        className="min-h-11 rounded-xl px-4 text-sm font-medium text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        data-ocid={`routes.cancel.button.${index + 1}`}
                      >
                        Cancel
                      </button>
                    </fieldset>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmingId(id)}
                      disabled={actionPending}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium text-muted-foreground transition-colors duration-300 hover:bg-muted hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-50 motion-reduce:transition-none"
                      data-ocid={`routes.remove.button.${index + 1}`}
                      aria-label={`Remove ${vendor?.name ?? "unavailable place"} from route`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" /> Remove
                      stop
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {!hunterError && hunterState && !waitingForDetails && (
        <div
          className="mt-6 border-t border-border pt-5"
          data-ocid="routes.add.panel"
        >
          {!pickerOpen ? (
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium text-primary transition-colors duration-300 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              data-ocid="routes.add.open_modal_button"
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> Add a stop
            </button>
          ) : (
            <form
              onSubmit={(event) => void handleAdd(event)}
              className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5"
              data-ocid="routes.add.section"
            >
              <label
                htmlFor="route-vendor"
                className="block text-sm font-medium text-foreground"
              >
                Add a nearby place
              </label>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {activeTown
                  ? `Choose a place near ${activeTown.label}.`
                  : center.source === "current"
                    ? "Choose a place near your current location."
                    : "Choose a place near New York City."}
              </p>
              {activeTown && townVendors.isPending ? (
                <p
                  className="mt-4 text-sm text-muted-foreground"
                  data-ocid="routes.add.loading_state"
                >
                  Finding places near {activeTown.label}…
                </p>
              ) : activeTown && townVendors.isError ? (
                <div
                  className="mt-4 text-sm"
                  role="alert"
                  data-ocid="routes.add.error_state"
                >
                  <p>Places near {activeTown.label} didn’t load.</p>
                  <button
                    type="button"
                    onClick={() => void townVendors.refetch()}
                    className="mt-2 min-h-11 font-medium text-primary underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Try again
                  </button>
                </div>
              ) : availableVendors.length ? (
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <select
                    id="route-vendor"
                    value={selectedId}
                    onChange={(event) => setSelectedId(event.target.value)}
                    className="min-h-11 min-w-0 w-full flex-1 rounded-xl border border-input bg-card px-3 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                    data-ocid="routes.add.select"
                  >
                    <option value="">Choose a place…</option>
                    {availableVendors.map((vendor) => (
                      <option key={vendor.id} value={vendor.id}>
                        {vendor.name}
                        {vendor.isSample ? " · Sample listing" : ""}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={!selectedId || actionPending}
                    className="min-h-11 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity duration-300 hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
                    data-ocid="routes.add.submit_button"
                  >
                    {addingId ? "Adding…" : "Add stop"}
                  </button>
                </div>
              ) : (
                <p
                  className="mt-4 text-sm text-muted-foreground"
                  data-ocid="routes.add.empty_state"
                >
                  No other nearby places to add. Explore a different area on
                  Home.
                </p>
              )}
              {addError && (
                <p
                  className="mt-3 text-sm text-destructive"
                  role="alert"
                  data-ocid="routes.add.error_state"
                >
                  {addError}
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  setPickerOpen(false);
                  setAddError(null);
                }}
                className="mt-3 min-h-11 rounded-xl px-3 text-sm text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-ocid="routes.add.cancel_button"
              >
                Cancel
              </button>
            </form>
          )}
        </div>
      )}
      {missingIds.map((id) => (
        <StopDetails key={id} id={id} onResolved={onResolved} />
      ))}
    </section>
  );
}
