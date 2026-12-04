import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Common "common";

module {
  // Delivery channel chosen for a sign-in challenge.
  public type DeliveryChannel = {
    #email;
    #sms;
  };

  public type Profile = {
    name : Text;
    email : Text;
    // Present only when the profile was verified through a text message.
    phone : ?Text;
    verifiedAt : Common.Timestamp;
  };

  public type Challenge = {
    name : Text;
    email : Text;
    // The channel this challenge's code was delivered on.
    channel : DeliveryChannel;
    // The phone number the code was sent to, when channel is #sms.
    phone : ?Text;
    codeDigest : Blob;
    codeSalt : Blob;
    issuedAt : Common.Timestamp;
    failedAttempts : Nat;
    deliveryPending : Bool;
  };

  public type State = {
    profiles : Map.Map<Principal, Profile>;
    challenges : Map.Map<Principal, Challenge>;
    emailOwners : Map.Map<Text, Principal>;
  };

  public type ChallengeReceipt = {
    email : Text;
    channel : DeliveryChannel;
    phone : ?Text;
    nextResendAt : Common.Timestamp;
  };

  public type OnboardingStatus = {
    #signedOut;
    #newUser;
    #pending : ChallengeReceipt;
    #verified : Profile;
  };

  public type OnboardingError = {
    #anonymous;
    #invalidName;
    #invalidEmail;
    #invalidPhone;
    #emailInUse;
    // Delivery failed; the payload carries the provider's failure reason.
    #sendFailed : Text;
    #noPendingCode;
    #resendTooSoon : Common.Timestamp;
    #incorrectCode;
    #expiredCode;
    #tooManyAttempts;
  };
};
