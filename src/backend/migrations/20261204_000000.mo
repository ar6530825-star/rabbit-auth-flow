import Map "mo:core/Map";
import AccessControl "mo:caffeineai-authorization/access-control";
import VerifiedEmails "mo:caffeineai-email-verification/verifiedEmails";
import VerificationTokens "mo:caffeineai-email-verification/verificationTokens";

module {
  // Old shapes (as deployed by 20261023_000000.mo).
  type OldProfile = { name : Text; email : Text; verifiedAt : Int };
  type OldChallenge = {
    name : Text;
    email : Text;
    codeDigest : Blob;
    codeSalt : Blob;
    issuedAt : Int;
    failedAttempts : Nat;
    deliveryPending : Bool;
  };
  type OldOnboardingState = {
    profiles : Map.Map<Principal, OldProfile>;
    challenges : Map.Map<Principal, OldChallenge>;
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

  // New shapes.
  type DeliveryChannel = { #email; #sms };
  type Profile = { name : Text; email : Text; phone : ?Text; verifiedAt : Int };
  type Challenge = {
    name : Text;
    email : Text;
    channel : DeliveryChannel;
    phone : ?Text;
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

  type OldActor = {
    accessControlState : AccessControl.AccessControlState;
    onboardingState : OldOnboardingState;
    verifiedEmails : VerifiedEmails.State;
    verificationTokens : VerificationTokens.State;
    dashboardState : DashboardState;
  };
  type TwilioConfig = {
    var accountSid : Text;
    var keySid : Text;
    var keySecret : Text;
    var fromNumber : Text;
  };
  type NewActor = {
    accessControlState : AccessControl.AccessControlState;
    onboardingState : OnboardingState;
    verifiedEmails : VerifiedEmails.State;
    verificationTokens : VerificationTokens.State;
    dashboardState : DashboardState;
    twilioConfig : TwilioConfig;
  };

  public func migration(old : OldActor) : NewActor {
    let profiles = old.onboardingState.profiles.map<Principal, OldProfile, Profile>(
      func(_, profile) { { profile with phone = null } }
    );
    let challenges = old.onboardingState.challenges.map<Principal, OldChallenge, Challenge>(
      func(_, challenge) { { challenge with channel = #email; phone = null } }
    );
    {
      accessControlState = old.accessControlState;
      onboardingState = {
        profiles;
        challenges;
        emailOwners = old.onboardingState.emailOwners;
      };
      verifiedEmails = old.verifiedEmails;
      verificationTokens = old.verificationTokens;
      dashboardState = old.dashboardState;
      twilioConfig = {
        var accountSid = "";
        var keySid = "";
        var keySecret = "";
        var fromNumber = "";
      };
    };
  };
};
