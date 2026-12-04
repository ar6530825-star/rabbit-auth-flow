import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSetTwilioConfig, useTwilioConfigured } from "@/hooks/useOnboarding";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageSquareText,
  ShieldCheck,
} from "lucide-react";
import { type FormEvent, useState } from "react";

const E164 = /^\+[1-9]\d{7,15}$/;

const CONSOLE_STEPS = [
  "Sign in at console.twilio.com.",
  "Copy the Account SID (AC…) from the dashboard.",
  "Account → API keys & tokens → Create API key (Standard); copy the SID (SK…) and the Secret — the Secret is displayed only once.",
  "Phone Numbers → Manage → Buy a number with the SMS capability.",
  "Paste the three values plus the number below and save.",
  "On a trial account, verify each recipient under Verified Caller IDs.",
];

function StatusBadge({
  configured,
  loading,
}: {
  configured: boolean;
  loading: boolean;
}) {
  if (loading) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground"
        data-ocid="settings.status.loading_state"
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        Checking…
      </span>
    );
  }
  if (configured) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-xs font-medium text-success"
        data-ocid="settings.status.success_state"
      >
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        Configured
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full bg-warning/10 px-3 py-1 text-xs font-medium text-warning"
      data-ocid="settings.status.error_state"
    >
      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
      Not configured
    </span>
  );
}

export default function TwilioSettingsPage() {
  const { identity } = useInternetIdentity();
  const principal = identity?.getPrincipal().toString();
  const configuredQuery = useTwilioConfigured(true, principal);
  const save = useSetTwilioConfig(principal);

  const [accountSid, setAccountSid] = useState("");
  const [keySid, setKeySid] = useState("");
  const [keySecret, setKeySecret] = useState("");
  const [fromNumber, setFromNumber] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const numberValid = fromNumber.trim() === "" || E164.test(fromNumber.trim());
  const canSubmit =
    accountSid.trim() !== "" &&
    keySid.trim() !== "" &&
    keySecret.trim() !== "" &&
    E164.test(fromNumber.trim()) &&
    !save.isPending;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSaved(false);
    if (!E164.test(fromNumber.trim())) {
      setError("Enter the sending number in +15551234567 format.");
      return;
    }
    const payload = {
      accountSid: accountSid.trim(),
      keySid: keySid.trim(),
      keySecret: keySecret.trim(),
      fromNumber: fromNumber.trim(),
    };
    save.mutate(payload, {
      onSuccess: () => {
        setKeySecret("");
        setSaved(true);
      },
      onError: (err) => {
        setError(
          err instanceof Error
            ? err.message
            : "We couldn't save the credentials. Please try again.",
        );
      },
    });
  };

  return (
    <section
      className="mx-auto w-full max-w-2xl animate-view-in px-4 py-8 sm:px-10 sm:py-12"
      data-ocid="settings.page"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-primary">
          <MessageSquareText
            className="h-5 w-5"
            strokeWidth={1.6}
            aria-hidden="true"
          />
        </span>
        <div className="min-w-0">
          <h1 className="font-display text-2xl tracking-tight text-foreground">
            Text-message settings
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Connect Twilio so sign-in codes can be sent by text message.
          </p>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-2">
        <span className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Delivery status
        </span>
        <StatusBadge
          configured={configuredQuery.data ?? false}
          loading={configuredQuery.isPending}
        />
      </div>

      <div
        className="mt-6 rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6"
        data-ocid="settings.guide.panel"
      >
        <h2 className="flex items-center gap-2 font-display text-lg tracking-tight text-foreground">
          <ShieldCheck
            className="h-4 w-4 text-primary"
            strokeWidth={1.8}
            aria-hidden="true"
          />
          How to get your Twilio credentials
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          A one-time setup that takes about five minutes.
        </p>
        <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-foreground">
          {CONSOLE_STEPS.map((step, index) => (
            <li key={step} className="flex gap-3">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                {index + 1}
              </span>
              <span className="min-w-0">{step}</span>
            </li>
          ))}
        </ol>
        <a
          href="https://console.twilio.com"
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 transition-opacity hover:opacity-80 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          data-ocid="settings.console.link"
        >
          Open the Twilio console
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>

      <div
        className="mt-4 rounded-xl border border-warning/30 bg-warning/5 p-5 text-sm leading-relaxed text-foreground sm:p-6"
        data-ocid="settings.a2p.panel"
      >
        <h2 className="flex items-center gap-2 font-display text-base tracking-tight">
          <AlertTriangle
            className="h-4 w-4 text-warning"
            strokeWidth={1.8}
            aria-hidden="true"
          />
          Before texting US numbers
        </h2>
        <p className="mt-2 text-muted-foreground">
          US text messaging requires A2P 10DLC registration of a brand and a
          campaign. Registration carries fees and several weeks of lead time,
          and each message costs money. A trial account can only text verified
          numbers and prefixes every message with a trial notice.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-6 rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6"
        data-ocid="settings.form"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="twilio-account-sid">Account SID</Label>
            <Input
              id="twilio-account-sid"
              value={accountSid}
              onChange={(event) => setAccountSid(event.target.value)}
              placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
              autoComplete="off"
              spellCheck={false}
              className="h-11 font-mono text-sm"
              data-ocid="settings.account_sid.input"
            />
            <p className="text-xs text-muted-foreground">
              Found on the Twilio console dashboard. Not a secret.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="twilio-key-sid">API Key SID</Label>
            <Input
              id="twilio-key-sid"
              value={keySid}
              onChange={(event) => setKeySid(event.target.value)}
              placeholder="SKxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
              autoComplete="off"
              spellCheck={false}
              className="h-11 font-mono text-sm"
              data-ocid="settings.key_sid.input"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="twilio-key-secret">API Key Secret</Label>
            <Input
              id="twilio-key-secret"
              type="password"
              value={keySecret}
              onChange={(event) => setKeySecret(event.target.value)}
              placeholder="Your API key secret"
              autoComplete="new-password"
              className="h-11 font-mono text-sm"
              data-ocid="settings.key_secret.input"
            />
            <p className="text-xs text-muted-foreground">
              Twilio shows this secret only once. If you lose it, create a new
              API key.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="twilio-from-number">Sending number</Label>
            <Input
              id="twilio-from-number"
              type="tel"
              value={fromNumber}
              onChange={(event) => setFromNumber(event.target.value)}
              placeholder="+15551234567"
              autoComplete="off"
              inputMode="tel"
              aria-invalid={!numberValid}
              className="h-11 font-mono text-sm"
              data-ocid="settings.from_number.input"
            />
            <p className="text-xs text-muted-foreground">
              E.164 format, for example +15551234567. The number must have SMS
              capability.
            </p>
          </div>
        </div>

        {error && (
          <p
            className="mt-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
            role="alert"
            data-ocid="settings.error_state"
          >
            {error}
          </p>
        )}
        {saved && !error && (
          <output
            className="mt-4 block rounded-lg bg-success/10 px-3 py-2 text-sm text-success"
            data-ocid="settings.success_state"
          >
            Credentials saved. Text delivery is ready when all four values are
            set.
          </output>
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          data-ocid="settings.submit_button"
        >
          {save.isPending && (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          )}
          {save.isPending ? "Saving…" : "Save credentials"}
        </button>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          The secret is stored only on the canister and is never shown again.
          Re-save any time to rotate keys.
        </p>
      </form>
    </section>
  );
}
