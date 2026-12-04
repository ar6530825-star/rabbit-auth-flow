import Map "mo:core/Map";
import AccessControl "mo:caffeineai-authorization/access-control";
import VerifiedEmails "mo:caffeineai-email-verification/verifiedEmails";
import VerificationTokens "mo:caffeineai-email-verification/verificationTokens";

module {
  type Profile = { name : Text; email : Text; verifiedAt : Int };
  type Challenge = {
    name : Text;
    email : Text;
    codeDigest : Blob;
    codeSalt : Blob;
    issuedAt : Int;
    failedAttempts : Nat;
    deliveryPending : Bool;
  };
  type OnboardingState = {
    profiles : Map.Map<Principal, Profile>;
    challenges : Map.Map<Principal, Challenge>;
    emailOwners : Map.Map<Text, Principal>;
  };
  type Location = { latitudeE6 : Int; longitudeE6 : Int };
  type Vendor = {
    id : Text;
    name : Text;
    description : Text;
    location : Location;
    category : Text;
    active : Bool;
    isSample : Bool;
  };
  type HunterState = { favoriteIds : [Text]; routeIds : [Text]; recentIds : [Text] };
  type DashboardState = {
    vendors : Map.Map<Text, Vendor>;
    hunters : Map.Map<Principal, HunterState>;
  };
  type OldActor = {
    accessControlState : AccessControl.AccessControlState;
    onboardingState : OnboardingState;
    verifiedEmails : VerifiedEmails.State;
    verificationTokens : VerificationTokens.State;
  };
  type NewActor = {
    accessControlState : AccessControl.AccessControlState;
    onboardingState : OnboardingState;
    verifiedEmails : VerifiedEmails.State;
    verificationTokens : VerificationTokens.State;
    dashboardState : DashboardState;
  };

  public func migration(old : OldActor) : NewActor {
    let vendors = Map.empty<Text, Vendor>();
    vendors.add("sample-nyc-eggs-001", {
      id = "sample-nyc-eggs-001"; name = "Sample Egg Stand";
      description = "Sample listing — eggs near New York City, not a live vendor.";
      location = { latitudeE6 = 40_730_000; longitudeE6 = -73_995_000 };
      category = "Eggs"; active = true; isSample = true;
    });
    vendors.add("sample-nyc-pumpkins-001", {
      id = "sample-nyc-pumpkins-001"; name = "Sample Pumpkin Patch";
      description = "Sample listing — pumpkins near New York City, not a live vendor.";
      location = { latitudeE6 = 40_743_000; longitudeE6 = -73_985_000 };
      category = "Pumpkins"; active = true; isSample = true;
    });
    vendors.add("sample-nyc-yard-sale-001", {
      id = "sample-nyc-yard-sale-001"; name = "Sample Yard Sale";
      description = "Sample listing — yard sale near New York City, not a live vendor.";
      location = { latitudeE6 = 40_719_000; longitudeE6 = -73_985_000 };
      category = "Yard Sales"; active = true; isSample = true;
    });
    vendors.add("sample-nyc-firewood-001", {
      id = "sample-nyc-firewood-001"; name = "Sample Firewood Stand";
      description = "Sample listing — firewood near New York City, not a live vendor.";
      location = { latitudeE6 = 40_756_000; longitudeE6 = -73_965_000 };
      category = "Firewood"; active = true; isSample = true;
    });
    {
      accessControlState = old.accessControlState;
      onboardingState = old.onboardingState;
      verifiedEmails = old.verifiedEmails;
      verificationTokens = old.verificationTokens;
      dashboardState = { vendors; hunters = Map.empty() };
    }
  };
};
