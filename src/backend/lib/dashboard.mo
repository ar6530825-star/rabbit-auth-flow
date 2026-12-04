import Array "mo:core/Array";
import Iter "mo:core/Iter";
import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Runtime "mo:core/Runtime";
import Text "mo:core/Text";
import Types "../types/dashboard";

module {
  public func listNearby(state : Types.State, center : Types.Location, radiusMeters : Nat) : [Types.Vendor] {
    if (center.latitudeE6 < -90_000_000 or center.latitudeE6 > 90_000_000 or center.longitudeE6 < -180_000_000 or center.longitudeE6 > 180_000_000 or radiusMeters == 0 or radiusMeters > 50_000) {
      Runtime.trap("Invalid location or radius (1-50000 meters)");
    };
    let radius = radiusMeters.toInt();
    let nearby = state.vendors.values().toArray().filter(func vendor = do {
      let latMeters = (vendor.location.latitudeE6 - center.latitudeE6) * 111_320 / 1_000_000;
      let lonMeters = (vendor.location.longitudeE6 - center.longitudeE6) * 85_000 / 1_000_000;
      vendor.active and latMeters * latMeters + lonMeters * lonMeters <= radius * radius
    });
    nearby.sort(func (a, b) = Text.compare(a.id, b.id))
  };

  public func popularCategories(state : Types.State, center : Types.Location, radiusMeters : Nat) : [Types.CategoryPopularity] {
    let counts = Map.empty<Text, Nat>();
    for (vendor in listNearby(state, center, radiusMeters).values()) {
      counts.add(vendor.category, (counts.get(vendor.category) ?? 0) + 1);
    };
    counts.entries().toArray().map(func (category, count) { { category; activeListings = count } }).sort(func (a, b) {
      if (a.activeListings > b.activeListings) { #less } else if (a.activeListings < b.activeListings) { #greater } else { Text.compare(a.category, b.category) }
    })
  };

  public func getVendor(state : Types.State, id : Text) : ?Types.Vendor {
    state.vendors.get(id)
  };

  public func getHunter(state : Types.State, owner : Principal) : Types.HunterState {
    state.hunters.get(owner) ?? { favoriteIds = []; routeIds = []; recentIds = [] }
  };

  func requireVendor(state : Types.State, id : Text) {
    if (state.vendors.get(id) == null) { Runtime.trap("Unknown vendor ID") };
  };

  public func setFavorite(state : Types.State, owner : Principal, id : Text, saved : Bool) : Types.HunterState {
    requireVendor(state, id);
    let previous = getHunter(state, owner);
    if (previous.favoriteIds.contains(id) == saved) { return previous };
    let retained = previous.favoriteIds.filter(func existing = existing != id);
    let updated = { previous with favoriteIds = if (saved) { retained.concat([id]) } else { retained } };
    state.hunters.add(owner, updated);
    updated
  };

  public func addRouteStop(state : Types.State, owner : Principal, id : Text) : Types.HunterState {
    requireVendor(state, id);
    let previous = getHunter(state, owner);
    if (previous.routeIds.contains(id)) { return previous };
    let updated = { previous with routeIds = previous.routeIds.concat([id]) };
    state.hunters.add(owner, updated);
    updated
  };

  public func removeRouteStop(state : Types.State, owner : Principal, id : Text) : Types.HunterState {
    requireVendor(state, id);
    let previous = getHunter(state, owner);
    let updated = { previous with routeIds = previous.routeIds.filter(func existing = existing != id) };
    state.hunters.add(owner, updated);
    updated
  };

  public func recordVendorView(state : Types.State, owner : Principal, id : Text) : Types.HunterState {
    requireVendor(state, id);
    let previous = getHunter(state, owner);
    let updated = { previous with recentIds = [id].concat(previous.recentIds.filter(func existing = existing != id)) };
    state.hunters.add(owner, updated);
    updated
  };
};
