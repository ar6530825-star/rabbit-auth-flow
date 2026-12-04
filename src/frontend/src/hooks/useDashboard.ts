import { createActor } from "@/backend";
import type {
  DashboardCenter,
  DashboardLocationState,
  SavedTown,
  VendorId,
} from "@/types/dashboard";
import {
  FALLBACK_CENTER,
  getSavedTown,
  toBackendLocation,
} from "@/types/dashboard";
import { useActor } from "@caffeineai/core-infrastructure";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

const RADIUS_METERS = 10000n;

/** Invoke only after the authenticated account has a verified backend status. */
export function useDashboard(enabled: boolean, principal?: string) {
  const { actor, isFetching } = useActor(createActor);
  const queryClient = useQueryClient();
  const [center, setCenter] = useState<DashboardCenter>(FALLBACK_CENTER);
  const [locationState, setLocationState] =
    useState<DashboardLocationState>("locating");
  const [savedTown, setSavedTown] = useState<SavedTown | null>(getSavedTown);
  const [selectedTown, setSelectedTown] = useState<SavedTown | null>(null);
  const activeTown =
    selectedTown ?? (locationState === "unavailable" ? savedTown : null);

  const locate = useCallback(() => {
    setLocationState("locating");
    if (!navigator.geolocation) {
      setCenter(FALLBACK_CENTER);
      setLocationState("unavailable");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCenter({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          source: "current",
        });
        setLocationState("found");
      },
      () => {
        setCenter(FALLBACK_CENTER);
        setLocationState("unavailable");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }, []);

  useEffect(() => {
    if (enabled) locate();
  }, [enabled, locate]);

  const location = toBackendLocation(center);
  const nearbyKey = [
    "dashboard",
    principal,
    "nearby",
    location.latitudeE6.toString(),
    location.longitudeE6.toString(),
  ] as const;
  const categoriesKey = [
    "dashboard",
    principal,
    "categories",
    location.latitudeE6.toString(),
    location.longitudeE6.toString(),
  ] as const;
  const hunterKey = ["dashboard", principal, "hunter"] as const;
  const ready = enabled && !!principal && !!actor && !isFetching;

  const nearby = useQuery({
    queryKey: nearbyKey,
    queryFn: () => {
      if (!actor) throw new Error("Places are unavailable right now.");
      return actor.listNearbyVendors(location, RADIUS_METERS);
    },
    enabled: ready,
  });
  const categories = useQuery({
    queryKey: categoriesKey,
    queryFn: () => {
      if (!actor) throw new Error("Categories are unavailable right now.");
      return actor.getLocalCategories(location, RADIUS_METERS);
    },
    enabled: ready,
  });
  const hunter = useQuery({
    queryKey: hunterKey,
    queryFn: () => {
      if (!actor) throw new Error("Saved places are unavailable right now.");
      return actor.getMyHunterState();
    },
    enabled: ready,
  });

  const favorite = useMutation({
    mutationFn: async ({ id, saved }: { id: VendorId; saved: boolean }) => {
      if (!ready || !actor) throw new Error("Please sign in again.");
      return actor.setMyFavorite(id, saved);
    },
    onSuccess: (state) => {
      queryClient.setQueryData(hunterKey, state);
      void queryClient.invalidateQueries({ queryKey: hunterKey });
    },
  });
  const addStop = useMutation({
    mutationFn: async (id: VendorId) => {
      if (!ready || !actor) throw new Error("Please sign in again.");
      return actor.addMyRouteStop(id);
    },
    onSuccess: (state) => {
      queryClient.setQueryData(hunterKey, state);
      void queryClient.invalidateQueries({ queryKey: hunterKey });
    },
  });
  const removeStop = useMutation({
    mutationFn: async (id: VendorId) => {
      if (!ready || !actor) throw new Error("Please sign in again.");
      return actor.removeMyRouteStop(id);
    },
    onSuccess: (state) => {
      queryClient.setQueryData(hunterKey, state);
      void queryClient.invalidateQueries({ queryKey: hunterKey });
    },
  });
  const recordView = useMutation({
    mutationFn: async (id: VendorId) => {
      if (!ready || !actor) throw new Error("Please sign in again.");
      return actor.recordMyVendorView(id);
    },
    onSuccess: (state) => {
      queryClient.setQueryData(hunterKey, state);
      void queryClient.invalidateQueries({ queryKey: hunterKey });
    },
  });

  return {
    center,
    locationState,
    locate,
    savedTown,
    setSavedTown,
    activeTown,
    setSelectedTown,
    vendors: nearby.data ?? [],
    categories: categories.data ?? [],
    hunterState: hunter.data,
    isInitialLoading:
      enabled &&
      ((nearby.isPending && !nearby.isError) ||
        (hunter.isPending && !hunter.isError)),
    nearbyError: nearby.error,
    retryNearby: nearby.refetch,
    categoriesError: categories.error,
    hunterError: hunter.error,
    retryHunter: hunter.refetch,
    setFavorite: favorite.mutateAsync,
    addStop: addStop.mutateAsync,
    removeStop: removeStop.mutateAsync,
    recordView: recordView.mutateAsync,
    actionPending:
      favorite.isPending ||
      addStop.isPending ||
      removeStop.isPending ||
      recordView.isPending,
  };
}

export type DashboardState = ReturnType<typeof useDashboard>;
export const DashboardContext = createContext<DashboardState | null>(null);

/** Page owners consume shared backend data and actions via this context. */
export function useDashboardContext(): DashboardState {
  const value = useContext(DashboardContext);
  if (!value) throw new Error("Dashboard context is not available.");
  return value;
}

export function useVendorDetails(id: VendorId | null, enabled = true) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["dashboard", "vendor", id],
    queryFn: () => {
      if (!actor || !id) throw new Error("Place is unavailable.");
      return actor.getVendorDetails(id);
    },
    enabled: enabled && !!actor && !isFetching && !!id,
  });
}
