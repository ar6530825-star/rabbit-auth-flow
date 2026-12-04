import AccessControl "mo:caffeineai-authorization/access-control";
import MixinAuthorization "mo:caffeineai-authorization/MixinAuthorization";
import Expose "mo:caffeineai-oql/Expose";
import OQL "mo:caffeineai-oql";
import Entity "mo:caffeineai-oql/Entity";
import PrincipalValue "mo:caffeineai-oql/PrincipalValue";
import TextValue "mo:caffeineai-oql/TextValue";
import IntValue "mo:caffeineai-oql/IntValue";
import NatValue "mo:caffeineai-oql/NatValue";
import BoolValue "mo:caffeineai-oql/BoolValue";
import Principal "mo:core/Principal";
import Text "mo:core/Text";
import VerifiedEmails "mo:caffeineai-email-verification/verifiedEmails";
import VerificationTokens "mo:caffeineai-email-verification/verificationTokens";
import MixinEmailVerification "mo:caffeineai-email-verification/verificationMixin";
import Types "types/onboarding";
import OnboardingLib "lib/onboarding";
import OnboardingApi "mixins/onboarding-api";
import ApiDocMixin "mixins/api-doc";
import DashboardTypes "types/dashboard";
import DashboardApi "mixins/dashboard-api";

actor {
  let accessControlState : AccessControl.AccessControlState;
  let onboardingState : Types.State;
  let verifiedEmails : VerifiedEmails.State;
  let verificationTokens : VerificationTokens.State;
  let dashboardState : DashboardTypes.State;
  let twilioConfig : OnboardingLib.TwilioConfig;
  include MixinAuthorization(accessControlState, null);
  include MixinEmailVerification(verifiedEmails, verificationTokens);
  include OnboardingApi(onboardingState, twilioConfig, accessControlState);
  include DashboardApi(dashboardState, onboardingState, accessControlState);
  include ApiDocMixin();
  include Expose({ entities = [
    OQL.Entity.manual<(Principal, Types.Profile)>("profile", func () = onboardingState.profiles.entries(), "Profile", "owner")
      .sample((Principal.fromText("aaaaa-aa"), { name = ""; email = ""; phone = null; verifiedAt = 0 }))
      .payload("owner", func ((owner, _)) = owner)
      .payload("name", func ((_, profile)) = profile.name)
      .payload("email", func ((_, profile)) = profile.email)
      .payload("phone", func ((_, profile)) = profile.phone ?? "")
      .payload("verifiedAt", func ((_, profile)) = profile.verifiedAt)
      .controllerOnly()
      .build(),
    OQL.Entity.manual<(Principal, Types.Challenge)>("challenge", func () = onboardingState.challenges.entries(), "Challenge", "owner")
      .sample((Principal.fromText("aaaaa-aa"), { name = ""; email = ""; channel = #email; phone = null; codeDigest = "".encodeUtf8(); codeSalt = "".encodeUtf8(); issuedAt = 0; failedAttempts = 0; deliveryPending = false }))
      .payload("owner", func ((owner, _)) = owner)
      .payload("name", func ((_, challenge)) = challenge.name)
      .payload("email", func ((_, challenge)) = challenge.email)
      .payload("channel", func ((_, challenge)) = switch (challenge.channel) { case (#email) "email"; case (#sms) "sms" })
      .payload("phone", func ((_, challenge)) = challenge.phone ?? "")
      .payload("issuedAt", func ((_, challenge)) = challenge.issuedAt)
      .payload("failedAttempts", func ((_, challenge)) = challenge.failedAttempts)
      .payload("deliveryPending", func ((_, challenge)) = challenge.deliveryPending)
      .controllerOnly()
      .build(),
    OQL.Entity.manual<(Text, Principal)>("emailOwner", func () = onboardingState.emailOwners.entries(), "EmailOwner", "email")
      .sample(("", Principal.fromText("aaaaa-aa")))
      .payload("email", func ((email, _)) = email)
      .payload("owner", func ((_, owner)) = owner)
      .controllerOnly()
      .build(),
    OQL.Entity.manual<Text>("verifiedEmail", func () = VerifiedEmails.iter(verifiedEmails), "VerifiedEmail", "email")
      .sample("")
      .payload("email", func email = email)
      .controllerOnly()
      .build(),
    OQL.Entity.manual<DashboardTypes.Vendor>("vendor", func () = dashboardState.vendors.values(), "Vendor", "id")
      .sample({ id = "sample"; name = ""; description = ""; location = { latitudeE6 = 0; longitudeE6 = 0 }; category = ""; active = true; isSample = true })
      .payload("id", func vendor = vendor.id)
      .payload("name", func vendor = vendor.name)
      .payload("description", func vendor = vendor.description)
      .payload("latitudeE6", func vendor = vendor.location.latitudeE6)
      .payload("longitudeE6", func vendor = vendor.location.longitudeE6)
      .payload("category", func vendor = vendor.category)
      .payload("active", func vendor = vendor.active)
      .payload("isSample", func vendor = vendor.isSample)
      .public_()
      .build(),
    OQL.Entity.manual<(Principal, DashboardTypes.HunterState)>("hunter", func () = dashboardState.hunters.entries(), "HunterState", "owner")
      .sample((Principal.fromText("aaaaa-aa"), { favoriteIds = ["sample"]; routeIds = ["sample"]; recentIds = ["sample"] }))
      .payload("owner", func ((owner, _)) = owner)
      .payload("favoriteIds", func ((_, hunter)) = hunter.favoriteIds.values().join(","))
      .payload("routeIds", func ((_, hunter)) = hunter.routeIds.values().join(","))
      .payload("recentIds", func ((_, hunter)) = hunter.recentIds.values().join(","))
      .payload("favoriteCount", func ((_, hunter)) = hunter.favoriteIds.size())
      .payload("routeCount", func ((_, hunter)) = hunter.routeIds.size())
      .payload("recentCount", func ((_, hunter)) = hunter.recentIds.size())
      .ownedBy("owner")
      .controllerOrScoped()
      .build()
  ] });
};
