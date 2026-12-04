import Blob "mo:core/Blob";
import Nat8 "mo:core/Nat8";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Random "mo:core/Random";
import Result "mo:core/Result";
import Text "mo:core/Text";
import Time "mo:core/Time";
import Error "mo:core/Error";
import EmailClient "mo:caffeineai-email/emailClient";
import Tokens "mo:caffeineai-email-verification/tokens";
import { createMessage } "mo:twilio-client/Apis/Api20100401MessageApi";
import { defaultConfig; type Config } "mo:twilio-client/Config";
import Types "../types/onboarding";

module {
  let resendInterval : Int = 60_000_000_000;
  let codeLifetime : Int = 600_000_000_000;
  let maxAttempts : Nat = 5;

  // Admin-held Twilio credentials. Never returned to the frontend.
  public type TwilioConfig = {
    var accountSid : Text;
    var keySid : Text;
    var keySecret : Text;
    var fromNumber : Text;
  };

  public func isTwilioConfigured(config : TwilioConfig) : Bool {
    config.accountSid.size() > 0 and config.keySid.size() > 0 and config.keySecret.size() > 0 and config.fromNumber.size() > 0;
  };

  // Persist the admin-supplied Twilio credentials. Values are trimmed; the
  // secret is stored only and never returned by any endpoint.
  public func setTwilioConfig(config : TwilioConfig, accountSid : Text, keySid : Text, keySecret : Text, fromNumber : Text) : () {
    let trim = func(t : Text) : Text = t.trim(#predicate(func(c) = c == ' '));
    config.accountSid := trim(accountSid);
    config.keySid := trim(keySid);
    config.keySecret := trim(keySecret);
    config.fromNumber := trim(fromNumber);
  };

  // E.164: a leading '+', a non-zero country code digit, then 7-14 more digits.
  func isValidPhone(phone : Text) : Bool {
    let chars = phone.toArray();
    if (chars.size() < 8 or chars.size() > 16) { return false };
    switch (chars[0]) {
      case ('+') {};
      case (_) { return false };
    };
    switch (chars[1]) {
      case ('0') { return false };
      case (c) {
        if (not c.isDigit()) { return false };
      };
    };
    var ok = true;
    for (c in chars.values()) {
      if (c != '+' and not c.isDigit()) { ok := false };
    };
    ok;
  };

  func normalizeEmail(email : Text) : Text {
    email.trim(#predicate(func(c) = c == ' ')).toLower();
  };

  func isValidEmail(email : Text) : Bool {
    email.size() >= 5 and email.size() <= 254 and email.contains(#char '@') and email.contains(#char '.');
  };

  func mintCode() : async Text {
    let seed = await Random.blob();
    let digest = Tokens.derive(seed, 0, ["code"]);
    // Six decimal digits derived from the hex digest.
    let hex = digest.toArray();
    var value : Nat = 0;
    var i = 0;
    while (i < 6) {
      let c = hex[i];
      let d : Nat = if (c >= '0' and c <= '9') {
        (c.toNat32() - '0'.toNat32()).toNat();
      } else {
        (c.toNat32() - 'a'.toNat32() + 10).toNat();
      };
      value := value * 16 + d;
      i += 1;
    };
    let code = value % 1_000_000;
    let text = code.toText();
    // Left-pad to six digits.
    var padded = text;
    var pad = 0;
    while (pad < 6) {
      if (padded.size() >= 6) { pad := 6 } else { padded := "0" # padded; pad += 1 };
    };
    padded;
  };

  func digestOf(salt : Blob, code : Text) : Blob {
    Tokens.derive(salt, 0, [code]).encodeUtf8();
  };

  func deliverEmail(email : Text, code : Text) : async Result.Result<(), Text> {
    let body = "<p>Your Hunter sign-in code is <strong>" # code # "</strong>.</p><p>It expires in 10 minutes.</p>";
    switch (await EmailClient.sendServiceEmail("no-reply", [email], "Your Hunter sign-in code", body)) {
      case (#ok) { #ok };
      case (#err(reason)) { #err(reason) };
    };
  };

  // Turn a Twilio client reject into a short, actionable reason. The client
  // rejects with "HTTP <status> body[...]=...: <reason>"; the status code is
  // what tells an admin whether the credentials, the sender, or the recipient
  // is the problem.
  func smsFailureReason(message : Text) : Text {
    if (message.contains(#text "HTTP 401") or message.contains(#text "HTTP 403")) {
      "Twilio rejected the credentials. Check the Account SID, API Key SID and API Key Secret in Settings.";
    } else if (message.contains(#text "HTTP 400")) {
      "Twilio rejected the message. Check the sending number and that the recipient can receive texts. " # message;
    } else if (message.contains(#text "HTTP 429")) {
      "Twilio is rate limiting messages. Please wait a moment and try again.";
    } else {
      message;
    };
  };

  func deliverSms(config : TwilioConfig, phone : Text, code : Text) : async Result.Result<(), Text> {
    if (not isTwilioConfigured(config)) {
      return #err("Text messaging is not configured yet. An administrator must add Twilio credentials in Settings.");
    };
    let clientConfig : Config = {
      defaultConfig with
      auth = ?#basicAuth { user = config.keySid; password = config.keySecret };
      max_response_bytes = ?(200_000 : Nat64);
    };
    let body = "Your Hunter sign-in code is " # code # ". It expires in 10 minutes.";
    try {
      let _ = await* createMessage(
        clientConfig,
        config.accountSid,
        phone,
        "",
        "",
        0.0,
        false,
        0,
        0,
        false,
        null,
        null,
        false,
        [],
        null,
        false,
        null,
        "",
        false,
        "",
        null,
        config.fromNumber,
        "",
        "",
        body,
        [],
        "",
      );
      #ok;
    } catch (e) {
      #err(smsFailureReason(e.message()));
    };
  };

  func deliver(config : TwilioConfig, channel : Types.DeliveryChannel, email : Text, phone : ?Text, code : Text) : async Result.Result<(), Text> {
    switch (channel) {
      case (#email) { await deliverEmail(email, code) };
      case (#sms) {
        switch (phone) {
          case (?p) { await deliverSms(config, p, code) };
          case null { #err("A phone number is required for text delivery") };
        };
      };
    };
  };

  func receipt(challenge : Types.Challenge, issuedAt : Int) : Types.ChallengeReceipt {
    {
      email = challenge.email;
      channel = challenge.channel;
      phone = challenge.phone;
      nextResendAt = issuedAt + resendInterval;
    };
  };

  // Issue a fresh code for the caller and deliver it on the chosen channel.
  // Only a successful delivery persists the challenge.
  func issue(state : Types.State, config : TwilioConfig, caller : Principal, name : Text, email : Text, phone : ?Text, channel : Types.DeliveryChannel) : async Result.Result<Types.ChallengeReceipt, Types.OnboardingError> {
    let code = await mintCode();
    let salt = await Random.blob();
    let challenge : Types.Challenge = {
      name;
      email;
      channel;
      phone;
      codeDigest = digestOf(salt, code);
      codeSalt = salt;
      issuedAt = 0;
      failedAttempts = 0;
      deliveryPending = true;
    };
    // Mark pending before the outcall so a concurrent resend is blocked.
    state.challenges.add(caller, challenge);
    switch (await deliver(config, channel, email, phone, code)) {
      case (#ok) {
        let now = Time.now();
        let delivered : Types.Challenge = { challenge with issuedAt = now; deliveryPending = false };
        state.challenges.add(caller, delivered);
        #ok(receipt(delivered, now));
      };
      case (#err(reason)) {
        state.challenges.remove(caller);
        #err(#sendFailed(reason));
      };
    };
  };

  public func beginVerification(state : Types.State, config : TwilioConfig, caller : Principal, name : Text, email : Text, phone : ?Text, channel : Types.DeliveryChannel) : async Result.Result<Types.ChallengeReceipt, Types.OnboardingError> {
    if (caller.isAnonymous()) { return #err(#anonymous) };
    let trimmedName = name.trim(#predicate(func(c) = c == ' '));
    if (trimmedName.size() == 0 or trimmedName.size() > 100) { return #err(#invalidName) };
    let normalizedEmail = normalizeEmail(email);
    if (not isValidEmail(normalizedEmail)) { return #err(#invalidEmail) };
    let normalizedPhone : ?Text = switch (channel) {
      case (#sms) {
        switch (phone) {
          case (?p) {
            let trimmed = p.trim(#predicate(func(c) = c == ' '));
            if (not isValidPhone(trimmed)) { return #err(#invalidPhone) };
            ?trimmed;
          };
          case null { return #err(#invalidPhone) };
        };
      };
      case (#email) { null };
    };
    // A verified profile or an email owned by another principal blocks sign-in.
    switch (state.profiles.get(caller)) {
      case (?_) { return #err(#emailInUse) };
      case null {};
    };
    switch (state.emailOwners.get(normalizedEmail)) {
      case (?owner) {
        if (owner != caller) { return #err(#emailInUse) };
      };
      case null {};
    };
    // Respect the cooldown of an existing delivered challenge.
    switch (state.challenges.get(caller)) {
      case (?existing) {
        if (not existing.deliveryPending) {
          let now = Time.now();
          let next = existing.issuedAt + resendInterval;
          if (now < next) { return #err(#resendTooSoon(next)) };
        };
      };
      case null {};
    };
    await issue(state, config, caller, trimmedName, normalizedEmail, normalizedPhone, channel);
  };

  public func resendCode(state : Types.State, config : TwilioConfig, caller : Principal) : async Result.Result<Types.ChallengeReceipt, Types.OnboardingError> {
    if (caller.isAnonymous()) { return #err(#anonymous) };
    let existing = switch (state.challenges.get(caller)) {
      case (?c) { c };
      case null { return #err(#noPendingCode) };
    };
    if (existing.deliveryPending) { return #err(#resendTooSoon(Time.now() + resendInterval)) };
    let now = Time.now();
    let next = existing.issuedAt + resendInterval;
    if (now < next) { return #err(#resendTooSoon(next)) };
    // Reuse the pending challenge's channel and phone number.
    await issue(state, config, caller, existing.name, existing.email, existing.phone, existing.channel);
  };

  public func confirmCode(state : Types.State, caller : Principal, code : Text) : async Result.Result<Types.Profile, Types.OnboardingError> {
    if (caller.isAnonymous()) { return #err(#anonymous) };
    let challenge = switch (state.challenges.get(caller)) {
      case (?c) { c };
      case null { return #err(#noPendingCode) };
    };
    if (challenge.deliveryPending) { return #err(#noPendingCode) };
    if (challenge.failedAttempts >= maxAttempts) { return #err(#tooManyAttempts) };
    let now = Time.now();
    if (now > challenge.issuedAt + codeLifetime) {
      state.challenges.remove(caller);
      return #err(#expiredCode);
    };
    let trimmed = code.trim(#predicate(func(c) = c == ' '));
    if (digestOf(challenge.codeSalt, trimmed) != challenge.codeDigest) {
      state.challenges.add(caller, { challenge with failedAttempts = challenge.failedAttempts + 1 });
      return #err(#incorrectCode);
    };
    let profile : Types.Profile = {
      name = challenge.name;
      email = challenge.email;
      phone = challenge.phone;
      verifiedAt = now;
    };
    state.profiles.add(caller, profile);
    state.emailOwners.add(challenge.email, caller);
    state.challenges.remove(caller);
    #ok(profile);
  };

  public func getStatus(state : Types.State, caller : Principal) : Types.OnboardingStatus {
    if (caller.isAnonymous()) { return #signedOut };
    switch (state.profiles.get(caller)) {
      case (?profile) { return #verified(profile) };
      case null {};
    };
    switch (state.challenges.get(caller)) {
      case (?challenge) {
        if (challenge.deliveryPending) { return #newUser };
        #pending(receipt(challenge, challenge.issuedAt));
      };
      case null { #newUser };
    };
  };
};
