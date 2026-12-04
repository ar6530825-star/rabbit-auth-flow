import { type ChallengeReceipt, DeliveryChannel } from "@/backend";
import {
  type OnboardingPageProps,
  timestampToDate,
} from "@/hooks/useOnboarding";
import {
  ArrowRight,
  Check,
  CircleAlert,
  Mail,
  MessageSquare,
  Rabbit,
  RotateCw,
} from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";

function remainingSeconds(receipt: ChallengeReceipt): number {
  const deadline =
    timestampToDate(receipt.nextResendAt)?.getTime() ?? Date.now();
  return Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
}

const PHONE_PATTERN = /^\+[1-9]\d{7,15}$/;

const CHANNELS: {
  value: DeliveryChannel;
  label: string;
  hint: string;
  Icon: typeof Mail;
}[] = [
  {
    value: DeliveryChannel.email,
    label: "Email",
    hint: "Sent to your inbox",
    Icon: Mail,
  },
  {
    value: DeliveryChannel.sms,
    label: "Text message",
    hint: "Sent to your phone",
    Icon: MessageSquare,
  },
];

export default function OnboardingPage({
  status,
  onBeginVerification,
  onResendCode,
  onConfirmCode,
  busy,
}: OnboardingPageProps) {
  const [receipt, setReceipt] = useState<ChallengeReceipt | null>(() =>
    status.__kind__ === "pending" ? status.pending : null,
  );
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState(() =>
    status.__kind__ === "pending" ? status.pending.email : "",
  );
  const [phone, setPhone] = useState(() =>
    status.__kind__ === "pending" ? (status.pending.phone ?? "") : "",
  );
  const [channel, setChannel] = useState<DeliveryChannel>(() =>
    status.__kind__ === "pending"
      ? status.pending.channel
      : DeliveryChannel.email,
  );
  const [nameError, setNameError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [sendError, setSendError] = useState("");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [resendError, setResendError] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(() =>
    receipt ? remainingSeconds(receipt) : 60,
  );
  const [resending, setResending] = useState(false);
  const [checking, setChecking] = useState(false);
  const autoAttempted = useRef<string | null>(null);
  const resendInFlight = useRef(false);
  const confirmInFlight = useRef(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const phoneInput = useRef<HTMLInputElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const showingForm = !receipt || editing;
  const activeChannel = receipt?.channel ?? channel;
  const sentBySms = activeChannel === DeliveryChannel.sms;
  const destination = sentBySms
    ? (receipt?.phone ?? "")
    : (receipt?.email ?? "");

  useEffect(() => {
    if (!receipt || editing) return;
    const key = receipt.nextResendAt.toString();
    const tick = () => setSecondsLeft(remainingSeconds(receipt));
    tick();
    const interval = window.setInterval(tick, 250);
    const deadline =
      timestampToDate(receipt.nextResendAt)?.getTime() ?? Date.now();
    const timeout = window.setTimeout(
      () => {
        setSecondsLeft(0);
        if (autoAttempted.current === key || resendInFlight.current) return;
        autoAttempted.current = key;
        resendInFlight.current = true;
        setResending(true);
        setResendError("");
        void onResendCode()
          .then((fresh) => {
            setReceipt(fresh);
            setCode("");
            setCodeError("");
            setSecondsLeft(remainingSeconds(fresh));
          })
          .catch((error: unknown) => {
            setResendError(
              error instanceof Error
                ? error.message
                : "We couldn't send a new code. Please retry.",
            );
          })
          .finally(() => {
            resendInFlight.current = false;
            setResending(false);
          });
      },
      Math.max(0, deadline - Date.now()),
    );
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
  }, [receipt, editing, onResendCode]);

  async function sendCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    const nextNameError = cleanName ? "" : "Please enter your name.";
    const nextEmailError = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
      ? ""
      : "Enter a valid email address.";
    const nextPhoneError =
      channel === DeliveryChannel.sms && !PHONE_PATTERN.test(cleanPhone)
        ? "Enter a phone number with country code, like +15551234567."
        : "";
    setNameError(nextNameError);
    setEmailError(nextEmailError);
    setPhoneError(nextPhoneError);
    setSendError("");
    if (nextNameError) {
      nameInput.current?.focus();
      return;
    }
    if (nextEmailError) {
      emailInput.current?.focus();
      return;
    }
    if (nextPhoneError) {
      phoneInput.current?.focus();
      return;
    }
    try {
      const fresh = await onBeginVerification(
        cleanName,
        cleanEmail,
        cleanPhone || undefined,
        channel,
      );
      setReceipt(fresh);
      setEmail(fresh.email);
      setPhone(fresh.phone ?? "");
      setChannel(fresh.channel);
      setEditing(false);
      setCode("");
      setCodeError("");
      setResendError("");
      setSecondsLeft(remainingSeconds(fresh));
    } catch (error) {
      setSendError(
        error instanceof Error
          ? error.message
          : "We couldn't send the code. Please try again.",
      );
    }
  }

  function enterCode(value: string) {
    const next = value.replace(/\D/g, "").slice(0, 6);
    setCode(next);
    setCodeError("");
    if (next.length !== 6 || confirmInFlight.current || busy) return;
    confirmInFlight.current = true;
    setChecking(true);
    void onConfirmCode(next)
      .catch((error: unknown) => {
        setCodeError(
          error instanceof Error
            ? error.message
            : "That code didn't work. Please try again.",
        );
        setCode("");
        codeInput.current?.focus();
      })
      .finally(() => {
        confirmInFlight.current = false;
        setChecking(false);
      });
  }

  async function resend() {
    if (secondsLeft > 0 || resendInFlight.current || busy) return;
    resendInFlight.current = true;
    setResending(true);
    setResendError("");
    try {
      const fresh = await onResendCode();
      setReceipt(fresh);
      setCode("");
      setCodeError("");
      setSecondsLeft(remainingSeconds(fresh));
    } catch (error) {
      setResendError(
        error instanceof Error
          ? error.message
          : "We couldn't send a new code. Please retry.",
      );
    } finally {
      resendInFlight.current = false;
      setResending(false);
    }
  }

  return (
    <section
      className="w-full max-w-[440px] animate-view-in rounded-xl border border-border bg-card px-6 py-8 shadow-sm sm:px-10 sm:py-11"
      data-ocid="onboarding.card"
    >
      <div className="flex items-center justify-between">
        <Rabbit
          className="h-9 w-9 text-primary"
          strokeWidth={1.2}
          aria-hidden="true"
        />
        <div
          className="flex items-center gap-2 text-xs font-medium text-muted-foreground"
          aria-label={`Step ${showingForm ? 1 : 2} of 2`}
        >
          <span>Step {showingForm ? "01" : "02"} / 02</span>
          <span className="flex gap-1" aria-hidden="true">
            <span className="h-1.5 w-5 rounded-full bg-primary" />
            <span
              className={`h-1.5 w-5 rounded-full ${showingForm ? "bg-muted" : "bg-primary"}`}
            />
          </span>
        </div>
      </div>

      {!receipt || editing ? (
        <div className="animate-view-in" key="registration">
          <p className="mt-10 text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
            A good place to begin
          </p>
          <h1 className="mt-3 font-display text-4xl leading-[1.12] tracking-tight text-foreground sm:text-[44px]">
            Find your way,
            <br /> gently.
          </h1>
          <p className="mt-4 max-w-[32ch] text-sm leading-relaxed text-muted-foreground">
            A little introduction, then we’ll send a code to make sure it’s
            really you.
          </p>
          {editing && (
            <p className="mt-4 rounded-lg bg-muted px-3 py-2 text-xs leading-relaxed text-muted-foreground">
              Changing your details? Enter your name again to send a new code.
            </p>
          )}
          <form
            className="mt-9 space-y-5"
            onSubmit={(event) => void sendCode(event)}
            noValidate
          >
            <div>
              <label
                htmlFor="onboarding-name"
                className="mb-2 block text-sm font-medium text-foreground"
              >
                Name
              </label>
              <input
                ref={nameInput}
                id="onboarding-name"
                name="name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setNameError("");
                }}
                aria-invalid={!!nameError}
                aria-describedby={
                  nameError ? "onboarding-name-error" : undefined
                }
                className="min-h-12 w-full rounded-lg border border-input bg-card px-3.5 text-base text-foreground outline-none transition-colors duration-300 placeholder:text-muted-foreground/60 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/20"
                placeholder="Your name…"
                data-ocid="onboarding.name.input"
              />
              {nameError && (
                <p
                  id="onboarding-name-error"
                  className="mt-1.5 flex items-center gap-1.5 text-xs text-destructive"
                  role="alert"
                  data-ocid="onboarding.name.error_state"
                >
                  <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  {nameError}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="onboarding-email"
                className="mb-2 block text-sm font-medium text-foreground"
              >
                Email Address
              </label>
              <input
                ref={emailInput}
                id="onboarding-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                spellCheck={false}
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setEmailError("");
                }}
                aria-invalid={!!emailError}
                aria-describedby={
                  emailError ? "onboarding-email-error" : undefined
                }
                className="min-h-12 w-full rounded-lg border border-input bg-card px-3.5 text-base text-foreground outline-none transition-colors duration-300 placeholder:text-muted-foreground/60 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/20"
                placeholder="you@example.com…"
                data-ocid="onboarding.email.input"
              />
              {emailError && (
                <p
                  id="onboarding-email-error"
                  className="mt-1.5 flex items-center gap-1.5 text-xs text-destructive"
                  role="alert"
                  data-ocid="onboarding.email.error_state"
                >
                  <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  {emailError}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="onboarding-phone"
                className="mb-2 flex items-baseline justify-between gap-2 text-sm font-medium text-foreground"
              >
                <span>Phone number</span>
                <span className="text-xs font-normal text-muted-foreground">
                  Optional
                </span>
              </label>
              <input
                ref={phoneInput}
                id="onboarding-phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                spellCheck={false}
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value);
                  setPhoneError("");
                }}
                aria-invalid={!!phoneError}
                aria-describedby={
                  phoneError
                    ? "onboarding-phone-error"
                    : "onboarding-phone-hint"
                }
                className="min-h-12 w-full rounded-lg border border-input bg-card px-3.5 text-base text-foreground outline-none transition-colors duration-300 placeholder:text-muted-foreground/60 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/20"
                placeholder="+1 555 123 4567"
                data-ocid="onboarding.phone.input"
              />
              {phoneError ? (
                <p
                  id="onboarding-phone-error"
                  className="mt-1.5 flex items-center gap-1.5 text-xs text-destructive"
                  role="alert"
                  data-ocid="onboarding.phone.error_state"
                >
                  <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  {phoneError}
                </p>
              ) : (
                <p
                  id="onboarding-phone-hint"
                  className="mt-1.5 text-xs leading-relaxed text-muted-foreground"
                >
                  Add a number to receive your code by text instead.
                </p>
              )}
            </div>

            <fieldset>
              <legend className="mb-2 block text-sm font-medium text-foreground">
                Send my code by
              </legend>
              <div className="grid grid-cols-2 gap-2">
                {CHANNELS.map(({ value, label, hint, Icon }) => {
                  const selected = channel === value;
                  return (
                    <label
                      key={value}
                      className={`flex min-h-16 cursor-pointer touch-manipulation flex-col gap-1 rounded-lg border px-3 py-2.5 transition-colors duration-300 focus-within:ring-2 focus-within:ring-ring/30 ${
                        selected
                          ? "border-primary bg-primary/5"
                          : "border-input bg-card hover:border-primary/50"
                      }`}
                      data-ocid={`onboarding.channel.${value}.radio`}
                    >
                      <input
                        type="radio"
                        name="delivery-channel"
                        value={value}
                        checked={selected}
                        onChange={() => {
                          setChannel(value);
                          setPhoneError("");
                          setSendError("");
                        }}
                        className="sr-only"
                      />
                      <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                        <Icon
                          className={`h-4 w-4 ${selected ? "text-primary" : "text-muted-foreground"}`}
                          aria-hidden="true"
                        />
                        {label}
                      </span>
                      <span className="text-[11px] leading-snug text-muted-foreground">
                        {hint}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <button
              type="submit"
              disabled={busy}
              className="group mt-2 inline-flex min-h-12 w-full touch-manipulation items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition-[opacity,transform] duration-300 hover:opacity-90 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
              data-ocid="onboarding.send.submit_button"
            >
              {channel === DeliveryChannel.sms ? (
                <MessageSquare
                  className={`h-4 w-4 ${busy ? "animate-pulse" : ""}`}
                  aria-hidden="true"
                />
              ) : (
                <Mail
                  className={`h-4 w-4 ${busy ? "animate-pulse" : ""}`}
                  aria-hidden="true"
                />
              )}
              {busy
                ? "Sending verification code…"
                : channel === DeliveryChannel.sms
                  ? "Text Me a Code"
                  : "Email Me a Code"}
              <ArrowRight
                className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
            {sendError && (
              <div
                className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5"
                role="alert"
                data-ocid="onboarding.send.error_state"
              >
                <p className="flex items-start gap-2 text-sm leading-relaxed text-destructive">
                  <CircleAlert
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{sendError}</span>
                </p>
                <button
                  type="submit"
                  disabled={busy}
                  className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-destructive underline underline-offset-4 transition-colors duration-300 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-60"
                  data-ocid="onboarding.send.retry_button"
                >
                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Try again
                </button>
              </div>
            )}
          </form>
          {editing && (
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setSendError("");
              }}
              className="mt-5 min-h-11 w-full text-sm text-muted-foreground underline underline-offset-4 transition-colors duration-300 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-ocid="onboarding.back.button"
            >
              Back to code entry
            </button>
          )}
        </div>
      ) : (
        <div className="animate-view-in" key="confirmation">
          <p className="mt-10 text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
            One last little step
          </p>
          <h1 className="mt-3 font-display text-4xl leading-[1.12] tracking-tight text-foreground sm:text-[44px]">
            {sentBySms ? "Check your messages." : "Check your inbox."}
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            We sent a six-digit code by {sentBySms ? "text message" : "email"}{" "}
            to{" "}
            <strong className="break-all font-medium text-foreground">
              {destination}
            </strong>
            . Enter it below and we’ll take you straight in.
          </p>
          <div
            className="mt-9 rounded-xl bg-muted/70 px-5 py-6 text-center sm:px-7"
            data-ocid="onboarding.confirm.panel"
          >
            <label
              htmlFor="onboarding-code"
              className="block text-sm font-medium text-foreground"
            >
              Verification code
            </label>
            <input
              ref={codeInput}
              id="onboarding-code"
              name="one-time-code"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="one-time-code"
              spellCheck={false}
              value={code}
              onChange={(event) => enterCode(event.target.value)}
              maxLength={6}
              disabled={checking}
              aria-invalid={!!codeError}
              aria-describedby={
                codeError ? "onboarding-code-error" : "onboarding-timer"
              }
              className="mt-4 min-h-14 w-full rounded-lg border border-input bg-card px-3 text-center font-mono text-2xl tracking-[0.28em] text-foreground outline-none transition-colors duration-300 placeholder:text-muted-foreground/40 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/20 disabled:opacity-60 sm:tracking-[0.45em]"
              placeholder="000000"
              data-ocid="onboarding.code.input"
            />
            <p
              id="onboarding-timer"
              className="mt-3 font-mono text-sm tabular-nums text-foreground"
              data-ocid="onboarding.timer"
            >
              {String(Math.floor(secondsLeft / 60)).padStart(1, "0")}:
              {String(secondsLeft % 60).padStart(2, "0")}
            </p>
            <p
              className="mt-1 text-xs text-muted-foreground"
              aria-live="polite"
            >
              {checking
                ? "Checking your code…"
                : resending
                  ? `Sending a fresh code by ${sentBySms ? "text" : "email"}…`
                  : secondsLeft > 0
                    ? `A fresh code will be sent by ${sentBySms ? "text" : "email"} when the timer ends.`
                    : resendError
                      ? "Automatic delivery failed. Try again below."
                      : "Request another code if you need one."}
            </p>
            {codeError && (
              <p
                id="onboarding-code-error"
                className="mt-4 flex items-start justify-center gap-1.5 text-sm text-destructive"
                role="alert"
                data-ocid="onboarding.code.error_state"
              >
                <CircleAlert
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                {codeError}
              </p>
            )}
            {resendError && (
              <div
                className="mt-4"
                role="alert"
                data-ocid="onboarding.resend.error_state"
              >
                <p className="flex items-start justify-center gap-1.5 text-sm text-destructive">
                  <CircleAlert
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  {resendError}
                </p>
                <button
                  type="button"
                  onClick={() => void resend()}
                  disabled={resending || busy}
                  className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-destructive underline underline-offset-4 transition-colors duration-300 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-60"
                  data-ocid="onboarding.resend.retry_button"
                >
                  <RotateCw
                    className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                  Try again
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => void resend()}
              disabled={secondsLeft > 0 || resending || busy}
              className="mt-5 inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium text-primary underline underline-offset-4 transition-colors duration-300 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"
              data-ocid="onboarding.resend.button"
            >
              <RotateCw
                className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              {resending
                ? "Sending code…"
                : resendError
                  ? "Retry sending code"
                  : `Resend code by ${sentBySms ? "text" : "email"}`}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(true);
                setEmail(receipt.email);
                setPhone(receipt.phone ?? "");
                setChannel(receipt.channel);
                setCodeError("");
              }}
              className="mt-1 flex min-h-11 w-full touch-manipulation items-center justify-center rounded-lg px-3 text-sm text-muted-foreground underline underline-offset-4 transition-colors duration-300 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-ocid="onboarding.change_details.button"
            >
              Change email, phone or delivery method
            </button>
          </div>
          <p className="mt-6 flex items-center justify-center gap-2 text-center text-xs text-muted-foreground">
            <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Your code is verified as soon as you finish typing.
          </p>
        </div>
      )}
    </section>
  );
}
