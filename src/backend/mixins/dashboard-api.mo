import AccessControl "mo:caffeineai-authorization/access-control";
import Principal "mo:core/Principal";
import Runtime "mo:core/Runtime";
import Dashboard "../lib/dashboard";
import Onboarding "../types/onboarding";
import Types "../types/dashboard";

mixin (state : Types.State, onboarding : Onboarding.State, accessControl : AccessControl.AccessControlState) {
  func requireVerified(caller : Principal) {
    if (not AccessControl.hasPermission(accessControl, caller, #user)) {
      Runtime.trap("Access denied: sign in and register first");
    };
    switch (onboarding.profiles.get(caller)) {
      case (?profile) {
        if (profile.verifiedAt <= 0) { Runtime.trap("Verified onboarding required") };
      };
      case null { Runtime.trap("Verified onboarding required") };
    };
  };

  public query func listNearbyVendors(center : Types.Location, radiusMeters : Nat) : async [Types.Vendor] {
    Dashboard.listNearby(state, center, radiusMeters)
  };

  public query func getLocalCategories(center : Types.Location, radiusMeters : Nat) : async [Types.CategoryPopularity] {
    Dashboard.popularCategories(state, center, radiusMeters)
  };

  public query func getVendorDetails(id : Text) : async ?Types.Vendor {
    Dashboard.getVendor(state, id)
  };

  public shared query ({ caller }) func getMyHunterState() : async Types.HunterState {
    requireVerified(caller);
    Dashboard.getHunter(state, caller)
  };

  public shared ({ caller }) func setMyFavorite(id : Text, saved : Bool) : async Types.HunterState {
    requireVerified(caller);
    Dashboard.setFavorite(state, caller, id, saved)
  };

  public shared ({ caller }) func addMyRouteStop(id : Text) : async Types.HunterState {
    requireVerified(caller);
    Dashboard.addRouteStop(state, caller, id)
  };

  public shared ({ caller }) func removeMyRouteStop(id : Text) : async Types.HunterState {
    requireVerified(caller);
    Dashboard.removeRouteStop(state, caller, id)
  };

  public shared ({ caller }) func recordMyVendorView(id : Text) : async Types.HunterState {
    requireVerified(caller);
    Dashboard.recordVendorView(state, caller, id)
  };
};
