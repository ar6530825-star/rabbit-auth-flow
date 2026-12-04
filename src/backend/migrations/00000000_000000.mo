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
  type State = {
    profiles : Map.Map<Principal, Profile>;
    challenges : Map.Map<Principal, Challenge>;
    emailOwners : Map.Map<Text, Principal>;
  };
  public type OldActor = {};
  public type NewActor = {
    accessControlState : AccessControl.AccessControlState;
    onboardingState : State;
    verifiedEmails : VerifiedEmails.State;
    verificationTokens : VerificationTokens.State;
  };

  public func migration(_ : OldActor) : NewActor {
    {
      accessControlState = AccessControl.initState();
      onboardingState = {
        profiles = Map.empty();
        challenges = Map.empty();
        emailOwners = Map.empty();
      };
      verifiedEmails = VerifiedEmails.new();
      verificationTokens = VerificationTokens.new();
    };
  };
};
