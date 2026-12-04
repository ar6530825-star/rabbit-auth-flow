import type {
  CategoryPopularity,
  HunterState,
  Location,
  Vendor,
  VendorId,
} from "@/backend";

export type { CategoryPopularity, HunterState, Location, Vendor, VendorId };

export type DashboardView =
  | "home"
  | "routes"
  | "favorites"
  | "profile"
  | "settings";
export type DashboardLocationState = "locating" | "found" | "unavailable";

export interface DashboardCenter {
  latitude: number;
  longitude: number;
  source: "current" | "fallback";
}

export const FALLBACK_CENTER: DashboardCenter = {
  latitude: 40.7128,
  longitude: -74.006,
  source: "fallback",
};

export type SavedTown = { latitude: number; longitude: number; label: string };
export const SAVED_TOWN_KEY = "hopp:preferred-town";

export function getSavedTown(): SavedTown | null {
  try {
    const value: unknown = JSON.parse(
      window.localStorage.getItem(SAVED_TOWN_KEY) ?? "null",
    );
    if (
      value &&
      typeof value === "object" &&
      "latitude" in value &&
      "longitude" in value &&
      "label" in value &&
      typeof value.latitude === "number" &&
      typeof value.longitude === "number" &&
      typeof value.label === "string" &&
      Number.isFinite(value.latitude) &&
      Number.isFinite(value.longitude)
    )
      return value as SavedTown;
  } catch {
    /* Storage may be unavailable in private browsing. */
  }
  return null;
}

export function toBackendLocation(center: DashboardCenter): Location {
  return {
    latitudeE6: BigInt(Math.round(center.latitude * 1_000_000)),
    longitudeE6: BigInt(Math.round(center.longitude * 1_000_000)),
  };
}

export function fromBackendLocation(location: Location) {
  return {
    latitude: Number(location.latitudeE6) / 1_000_000,
    longitude: Number(location.longitudeE6) / 1_000_000,
  };
}
