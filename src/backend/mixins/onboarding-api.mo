import Principal "mo:core/Principal";
import Result "mo:core/Result";
import AccessControl "mo:caffeineai-authorization/access-control";
import Runtime "mo:core/Runtime";
import Onboarding "../lib/onboarding";
import Types "../types/onboarding";

mixin (state : Types.State, twilioConfig : Onboarding.TwilioConfig, accessControlState : AccessControl.AccessControlState) {
  func requireRegistered(caller : Principal) {
    if (not AccessControl.hasPermission(accessControlState, caller, #user)) {
      Runtime.trap("Unauthorized");
    };
  };

  public shared ({ caller }) func beginEmailVerification(name : Text, email : Text, phone : ?Text, channel : Types.DeliveryChannel) : async Result.Result<Types.ChallengeReceipt, Types.OnboardingError> {
    requireRegistered(caller);
    await Onboarding.beginVerification(state, twilioConfig, caller, name, email, phone, channel);
  };

  public shared ({ caller }) func resendEmailCode() : async Result.Result<Types.ChallengeReceipt, Types.OnboardingError> {
    requireRegistered(caller);
    await Onboarding.resendCode(state, twilioConfig, caller);
  };

  public shared ({ caller }) func confirmEmailCode(code : Text) : async Result.Result<Types.Profile, Types.OnboardingError> {
    requireRegistered(caller);
    await Onboarding.confirmCode(state, caller, code);
  };

  public query ({ caller }) func getOnboardingStatus() : async Types.OnboardingStatus {
    Onboarding.getStatus(state, caller);
  };

  func requireAdmin(caller : Principal) {
    if (not AccessControl.hasPermission(accessControlState, caller, #admin)) {
      Runtime.trap("Unauthorized: Only admins can manage text-message delivery");
    };
  };

  // Admin-only. Reports whether text delivery is configured without exposing
  // any stored secret.
  public query ({ caller }) func isTwilioConfigured() : async Bool {
    requireAdmin(caller);
    Onboarding.isTwilioConfigured(twilioConfig);
  };

  // Admin-only. Saves the Twilio account details used to send sign-in codes by
  // text message. The secret is stored only and never returned.
  public shared ({ caller }) func setTwilioConfig(accountSid : Text, keySid : Text, keySecret : Text, fromNumber : Text) : async () {
    requireAdmin(caller);
    Onboarding.setTwilioConfig(twilioConfig, accountSid, keySid, keySecret, fromNumber);
  };
};
