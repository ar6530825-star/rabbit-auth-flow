import { useDashboardContext, useVendorDetails } from "@/hooks/useDashboard";
import type { VendorId } from "@/types/dashboard";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronDown,
  Heart,
  MapPin,
  Plus,
  RotateCw,
  X,
} from "lucide-react";
import { useState } from "react";

function SavedPlace({ id, position }: { id: VendorId; position: number }) {
  const { setFavorite, addStop, hunterState } = useDashboardContext();
  const details = useVendorDetails(id);
  const [expanded, setExpanded] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState(false);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState(false);
  const name = details.data?.name?.trim() || "Unavailable place";
  const onRoute = hunterState?.routeIds.includes(id) ?? false;

  const addToRoute = async () => {
    setAdding(true);
    setAddError(false);
    try {
      await addStop(id);
    } catch {
      setAddError(true);
    } finally {
      setAdding(false);
    }
  };

  const remove = async () => {
    setRemoving(true);
    setRemoveError(false);
    try {
      await setFavorite({ id, saved: false });
    } catch {
      setRemoveError(true);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <li
      className="overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-colors duration-300 hover:border-input motion-reduce:transition-none"
      data-ocid={`favorites.place.item.${position}`}
    >
      <div
        className="flex h-32 items-center justify-center bg-secondary sm:h-40"
        aria-hidden="true"
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-full border border-border/70 bg-card/60 text-primary">
          <MapPin className="h-6 w-6" strokeWidth={1.45} />
        </div>
      </div>
      <div className="min-w-0 px-4 pb-4 pt-4 sm:px-5">
        {details.isPending ? (
          <div
            className="space-y-2 py-1"
            data-ocid={`favorites.place.loading_state.${position}`}
          >
            <div className="h-4 w-2/3 animate-pulse rounded bg-muted motion-reduce:animate-none" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-muted motion-reduce:animate-none" />
            <span className="sr-only">Loading saved place…</span>
          </div>
        ) : details.isError ? (
          <div data-ocid={`favorites.place.error_state.${position}`}>
            <p className="text-sm font-medium">This place couldn’t load.</p>
            <button
              type="button"
              onClick={() => void details.refetch()}
              className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-ocid={`favorites.place.retry_button.${position}`}
            >
              <RotateCw className="h-4 w-4" aria-hidden="true" /> Try again
            </button>
          </div>
        ) : (
          <>
            <h2 className="break-words font-display text-xl leading-tight tracking-tight text-foreground sm:text-2xl">
              {name}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {details.data ? (
                <>
                  <span className="font-medium uppercase tracking-[0.12em]">
                    {details.data.category}
                  </span>
                  {details.data.isSample && (
                    <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                      Sample listing
                    </span>
                  )}
                </>
              ) : (
                <span>This listing is no longer available.</span>
              )}
            </div>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2 sm:px-4">
        {details.data && (
          <>
            <button
              type="button"
              onClick={() => void addToRoute()}
              disabled={adding || removing || onRoute}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-opacity duration-300 hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-60 motion-reduce:transition-none"
              data-ocid={`favorites.place.route_button.${position}`}
            >
              {!onRoute && <Plus className="h-4 w-4" aria-hidden="true" />}
              {onRoute ? "On your route" : adding ? "Adding…" : "Add to route"}
            </button>
            <button
              type="button"
              onClick={() => setExpanded((open) => !open)}
              aria-expanded={expanded}
              aria-controls={`favorite-detail-${position}`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-primary transition-colors duration-300 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              data-ocid={`favorites.place.detail_button.${position}`}
            >
              {expanded ? "Hide details" : "View details"}
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-300 motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </button>
          </>
        )}
        {!confirming ? (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            disabled={adding}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm text-muted-foreground transition-colors duration-300 hover:bg-muted hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            data-ocid={`favorites.place.remove_button.${position}`}
          >
            <X className="h-4 w-4" aria-hidden="true" /> Remove
          </button>
        ) : (
          <div
            className="flex flex-wrap items-center gap-1"
            aria-label={`Remove ${name} from favorites?`}
          >
            <button
              type="button"
              onClick={() => {
                setConfirming(false);
                setRemoveError(false);
              }}
              disabled={removing}
              className="min-h-11 rounded-lg px-3 text-sm text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
              data-ocid={`favorites.place.cancel_button.${position}`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void remove()}
              disabled={removing}
              className="min-h-11 rounded-lg bg-destructive px-3 text-sm font-medium text-destructive-foreground transition-opacity duration-300 hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
              data-ocid={`favorites.place.confirm_button.${position}`}
            >
              {removing ? "Removing…" : "Remove favorite"}
            </button>
          </div>
        )}
      </div>
      {addError && (
        <p
          className="px-5 pb-3 text-sm text-destructive"
          role="alert"
          data-ocid={`favorites.place.route_error_state.${position}`}
        >
          Couldn’t add this place to your route. Please try again.
        </p>
      )}
      {removeError && (
        <p
          className="px-5 pb-3 text-sm text-destructive"
          role="alert"
          data-ocid={`favorites.place.remove_error_state.${position}`}
        >
          Couldn’t remove this place. Please try again.
        </p>
      )}
      {expanded && details.data && (
        <div
          id={`favorite-detail-${position}`}
          className="border-t border-border bg-secondary/40 px-5 py-5 sm:px-6"
          data-ocid={`favorites.place.detail_panel.${position}`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.17em] text-primary">
            About this place
          </p>
          <p className="mt-2 whitespace-pre-line break-words text-sm leading-relaxed text-foreground">
            {details.data.description?.trim() ||
              "No description is available for this place yet."}
          </p>
          {details.data.isSample && (
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              Sample listing · for exploring the experience, not a live business
              listing.
            </p>
          )}
        </div>
      )}
    </li>
  );
}

export default function FavoritesPage() {
  const { hunterState, hunterError } = useDashboardContext();
  const queryClient = useQueryClient();
  const favoriteIds = hunterState?.favoriteIds ?? [];

  return (
    <section
      className="mx-auto w-full max-w-5xl animate-view-in px-5 pb-12 pt-9 sm:px-8 sm:pt-14"
      data-ocid="favorites.section"
    >
      <div className="border-b border-border pb-7 sm:pb-9">
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
          <Heart className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />{" "}
          Your collection
        </p>
        <h1 className="mt-3 font-display text-4xl tracking-tight text-foreground sm:text-5xl">
          Favorites<span className="text-accent">.</span>
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
          The places you want to keep close, all in one spot.
        </p>
      </div>

      {hunterError ? (
        <div
          className="mt-8 rounded-xl border border-border bg-card p-7"
          role="alert"
          data-ocid="favorites.error_state"
        >
          <h2 className="font-display text-2xl">
            We couldn’t find your saved places.
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Your collection is still yours. Try loading it again.
          </p>
          <button
            type="button"
            onClick={() =>
              void queryClient.invalidateQueries({
                predicate: (query) =>
                  query.queryKey[0] === "dashboard" &&
                  query.queryKey[2] === "hunter",
              })
            }
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            data-ocid="favorites.retry_button"
          >
            <RotateCw className="h-4 w-4" aria-hidden="true" /> Try again
          </button>
        </div>
      ) : !hunterState ? (
        <div
          className="mt-7 space-y-3"
          aria-label="Loading favorites"
          data-ocid="favorites.loading_state"
        >
          {["first", "second", "third"].map((item) => (
            <div
              key={item}
              className="flex items-center gap-4 rounded-xl border border-border bg-card p-5"
            >
              <div className="h-14 w-14 shrink-0 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />
              <div className="w-full space-y-2">
                <div className="h-4 w-2/3 animate-pulse rounded bg-muted motion-reduce:animate-none" />
                <div className="h-3 w-1/3 animate-pulse rounded bg-muted motion-reduce:animate-none" />
              </div>
            </div>
          ))}
        </div>
      ) : favoriteIds.length === 0 ? (
        <div
          className="mt-8 rounded-xl border border-border bg-card px-6 py-12 text-center sm:px-12"
          data-ocid="favorites.empty_state"
        >
          <div
            className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-secondary text-primary"
            aria-hidden="true"
          >
            <Heart className="h-7 w-7" strokeWidth={1.5} />
          </div>
          <h2 className="mt-6 font-display text-2xl tracking-tight">
            Your favorite places start here.
          </h2>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Find a place you like on Home and save it to make it easy to find
            again.
          </p>
          <p className="mx-auto mt-5 inline-flex items-center gap-2 text-sm font-medium text-primary">
            Explore places on the Home tab{" "}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </p>
        </div>
      ) : (
        <div className="mt-7" data-ocid="favorites.list">
          <p className="mb-4 text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            {favoriteIds.length} saved{" "}
            {favoriteIds.length === 1 ? "place" : "places"}
          </p>
          <ul className="grid gap-4 sm:grid-cols-2">
            {favoriteIds.map((id, index) => (
              <SavedPlace key={id} id={id} position={index + 1} />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
