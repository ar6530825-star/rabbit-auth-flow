import Map "mo:core/Map";
import Common "common";

module {
  public type Location = { latitudeE6 : Common.CoordinateE6; longitudeE6 : Common.CoordinateE6 };
  public type Vendor = {
    id : Common.VendorId;
    name : Text;
    description : Text;
    location : Location;
    category : Text;
    active : Bool;
    isSample : Bool;
  };
  public type CategoryPopularity = { category : Text; activeListings : Nat };
  public type HunterState = {
    favoriteIds : [Common.VendorId];
    routeIds : [Common.VendorId];
    recentIds : [Common.VendorId];
  };
  public type State = {
    vendors : Map.Map<Common.VendorId, Vendor>;
    hunters : Map.Map<Principal, HunterState>;
  };
};
