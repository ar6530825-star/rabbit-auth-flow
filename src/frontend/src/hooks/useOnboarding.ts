import {
  type ChallengeReceipt,
  DeliveryChannel,
  type OnboardingError,
  type OnboardingStatus,
  type Profile,
  type Timestamp,
  createActor,
} from "@/backend";
import { useActor, useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

export type RegistrationStatus = Extract<
  OnboardingStatus,
  { __kind__: "newUser" | "pending" }
>;

export interface OnboardingPageProps {
  status: RegistrationStatus;
  onBeginVerification: (
    name: string,
    email: string,
    phone?: string,
    channel?: DeliveryChannel,
  ) => Promise<ChallengeReceipt>;
  onResendCode: () => Promise<ChallengeReceipt>;
  onConfirmCode: (code: string) => Promise<Profile>;
  busy: boolean;
}

export interface HomePageProps {
  profile: Profile;
}

export function timestampToDate(timestamp: Timestamp): Date | null {
  const date = new Date(Number(timestamp / 1_000_000n));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function onboardingErrorMessage(error: OnboardingError): string {
  switch (error.__kind__) {
    case "invalidName":
      return "Please enter your name.";
    case "invalidEmail":
      return "Please enter a valid email address.";
    case "invalidPhone":
      return "Please enter a valid phone number, including the country code.";
    case "emailInUse":
      return "That email is already linked to another account.";
    case "sendFailed": {
      const reason = error.sendFailed.trim();
      return reason || "We couldn't send the code. Please try again.";
    }
    case "noPendingCode":
      return "There is no active code. Start again with your email address.";
    case "resendTooSoon":
      return "Please wait for the countdown before requesting another code.";
    case "incorrectCode":
      return "That code didn't match. Check your email and try again.";
    case "expiredCode":
      return "That code expired. Request a new one.";
    case "tooManyAttempts":
      return "Too many attempts. Request a new code to continue.";
    case "anonymous":
      return "Your session has ended. Please sign in again.";
  }
}

export function useOnboarding(suspended = false) {
  const { identity, isAuthenticated, isInitializing } = useInternetIdentity();
  const { actor, isFetching: actorFetching } = useActor(createActor);
  const queryClient = useQueryClient();
  const principal = isAuthenticated
    ? identity?.getPrincipal().toString()
    : undefined;
  const hintKey = principal ? `hopp:verified:${principal}` : undefined;
  // This is only a visual hint. Access is always based on a fresh backend status.
  const hasVerifiedHint = (() => {
    if (!hintKey) return false;
    try {
      return window.localStorage.getItem(hintKey) === "1";
    } catch {
      return false;
    }
  })();
  const queryKey = ["onboarding-status", principal] as const;

  const statusQuery = useQuery({
    queryKey,
    queryFn: async () => {
      if (!actor) throw new Error("Account service is not ready");
      return actor.getOnboardingStatus();
    },
    enabled:
      !suspended &&
      isAuthenticated &&
      !isInitializing &&
      !!principal &&
      !!actor &&
      !actorFetching,
    retry: 1,
    staleTime: 0,
  });

  useEffect(() => {
    if (!hintKey || !statusQuery.data || statusQuery.isFetching) return;
    try {
      if (statusQuery.data.__kind__ === "verified") {
        window.localStorage.setItem(hintKey, "1");
      } else {
        window.localStorage.removeItem(hintKey);
      }
    } catch {
      // Storage can be disabled; backend verification still controls access.
    }
  }, [hintKey, statusQuery.data, statusQuery.isFetching]);

  const begin = useMutation({
    mutationFn: async ({
      name,
      email,
      phone,
      channel,
    }: {
      name: string;
      email: string;
      phone?: string;
      channel?: DeliveryChannel;
    }) => {
      if (!actor || !isAuthenticated) throw new Error("Please sign in first.");
      const trimmedPhone = phone?.trim() ?? "";
      const result = await actor.beginEmailVerification(
        name,
        email,
        trimmedPhone ? trimmedPhone : null,
        channel ?? DeliveryChannel.email,
      );
      if (result.__kind__ === "err")
        throw new Error(onboardingErrorMessage(result.err));
      return result.ok;
    },
    onSuccess: (receipt) => {
      queryClient.setQueryData<OnboardingStatus>(queryKey, {
        __kind__: "pending",
        pending: receipt,
      });
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const resend = useMutation({
    mutationFn: async () => {
      if (!actor || !isAuthenticated) throw new Error("Please sign in first.");
      const result = await actor.resendEmailCode();
      if (result.__kind__ === "err")
        throw new Error(onboardingErrorMessage(result.err));
      return result.ok;
    },
    onSuccess: (receipt) => {
      queryClient.setQueryData<OnboardingStatus>(queryKey, {
        __kind__: "pending",
        pending: receipt,
      });
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const confirm = useMutation({
    mutationFn: async (code: string) => {
      if (!actor || !isAuthenticated) throw new Error("Please sign in first.");
      const result = await actor.confirmEmailCode(code);
      if (result.__kind__ === "err")
        throw new Error(onboardingErrorMessage(result.err));
      return result.ok;
    },
    onSuccess: (profile) => {
      queryClient.setQueryData<OnboardingStatus>(queryKey, {
        __kind__: "verified",
        verified: profile,
      });
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  return {
    status: statusQuery.data,
    isAuthenticated,
    principal,
    hasVerifiedHint,
    isLoading:
      (!suspended && isInitializing) ||
      (!suspended &&
        isAuthenticated &&
        (!principal ||
          actorFetching ||
          statusQuery.isPending ||
          statusQuery.isFetching)),
    error: isAuthenticated && !suspended ? statusQuery.error : null,
    retry: statusQuery.refetch,
    clearVerifiedHint: () => {
      if (!hintKey) return;
      try {
        window.localStorage.removeItem(hintKey);
      } catch {
        // A blocked storage API cannot block sign-out.
      }
    },
    beginVerification: (
      name: string,
      email: string,
      phone?: string,
      channel?: DeliveryChannel,
    ) => begin.mutateAsync({ name, email, phone, channel }),
    resendCode: () => resend.mutateAsync(),
    confirmCode: (code: string) => confirm.mutateAsync(code),
    busy: begin.isPending || resend.isPending || confirm.isPending,
  };
}

/**
 * Whether the signed-in caller is an administrator. Used to gate the Twilio
 * settings entry point; the backend still enforces the admin boundary.
 */
export function useIsCallerAdmin(enabled: boolean, principal?: string) {
  const { actor, isFetching } = useActor(createActor);
  const query = useQuery({
    queryKey: ["caller-admin", principal],
    queryFn: async () => {
      if (!actor) return false;
      return actor.isCallerAdmin();
    },
    enabled: enabled && !!principal && !!actor && !isFetching,
    staleTime: 60_000,
  });
  return query.data ?? false;
}

export interface TwilioConfigInput {
  accountSid: string;
  keySid: string;
  keySecret: string;
  fromNumber: string;
}

/**
 * Whether the canister has all four Twilio values needed to send sign-in codes
 * by text message. Administrator-only; the backend enforces the boundary.
 */
export function useTwilioConfigured(enabled: boolean, principal?: string) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["twilio-configured", principal],
    queryFn: async () => {
      if (!actor) return false;
      return actor.isTwilioConfigured();
    },
    enabled: enabled && !!principal && !!actor && !isFetching,
    staleTime: 30_000,
  });
}

/** Saves the administrator's Twilio credentials and sending number. */
export function useSetTwilioConfig(principal?: string) {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: TwilioConfigInput) => {
      if (!actor) throw new Error("Account service is not ready");
      return actor.setTwilioConfig(
        input.accountSid,
        input.keySid,
        input.keySecret,
        input.fromNumber,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["twilio-configured", principal],
      });
    },
  });
}
