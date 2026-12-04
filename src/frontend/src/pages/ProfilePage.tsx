import type { Profile } from "@/backend";
import { useDashboardContext, useVendorDetails } from "@/hooks/useDashboard";
import { timestampToDate } from "@/hooks/useOnboarding";
import type { VendorId } from "@/types/dashboard";
import {
  ArrowRight,
  Check,
  Clock3,
  LogOut,
  Mail,
  MapPin,
  Phone,
  UserRound,
} from "lucide-react";

interface ProfilePageProps {
  profile: Profile;
  onSignOut: () => void;
}

function RecentPlace({ id, position }: { id: VendorId; position: number }) {
  const { data: vendor, isPending, isError } = useVendorDetails(id);

  return (
    <li
      className="min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-sm"
      data-ocid={`profile.history.item.${position}`}
    >
      <div
        className="flex h-24 items-center justify-center bg-map-ground sm:h-28"
        aria-hidden="true"
      >
        <MapPin className="h-6 w-6 text-muted-foreground" strokeWidth={1.5} />
      </div>
      <div className="min-w-0 px-4 py-3.5">
        {isPending ? (
          <p
            className="text-sm text-muted-foreground"
            data-ocid={`profile.history.loading_state.${position}`}
          >
            Finding place…
          </p>
        ) : isError ? (
          <p
            className="text-sm text-muted-foreground"
            data-ocid={`profile.history.error_state.${position}`}
          >
            Place details unavailable
          </p>
        ) : (
          <>
            <p className="dashboard-wrap-text text-sm font-semibold text-foreground">
              {vendor?.name ?? "Place no longer available"}
            </p>
            {vendor && (
              <p className="dashboard-wrap-text mt-1 text-xs text-muted-foreground">
                {vendor.category}
                {vendor.isSample ? " · Sample listing" : ""}
              </p>
            )}
          </>
        )}
      </div>
    </li>
  );
}

export default function ProfilePage({ profile, onSignOut }: ProfilePageProps) {
  const { hunterState, hunterError, retryHunter } = useDashboardContext();
  const verifiedDate = timestampToDate(profile.verifiedAt);
  const verifiedLabel = verifiedDate
    ? new Intl.DateTimeFormat(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      }).format(verifiedDate)
    : null;
  const recentIds = hunterState?.recentIds ?? [];
  const phone = profile.phone?.trim() || null;

  return (
    <div
      className="dashboard-gutter mx-auto w-full max-w-5xl animate-view-in pb-12 pt-8 sm:pt-12"
      data-ocid="profile.content.section"
    >
      <div className="mb-7 border-b border-border pb-6 sm:mb-10 sm:pb-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
          Your corner of the map
        </p>
        <h1 className="mt-2 font-display text-4xl tracking-tight text-foreground sm:text-5xl">
          Profile
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Your account and the places you’ve explored, in one place.
        </p>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-12">
        <section
          aria-labelledby="profile-account-heading"
          data-ocid="profile.account.card"
        >
          <div className="mb-4 flex items-center gap-3">
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-secondary text-primary"
              aria-hidden="true"
            >
              <UserRound className="h-6 w-6" strokeWidth={1.5} />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                Account details
              </p>
              <h2
                id="profile-account-heading"
                className="dashboard-wrap-text font-display text-2xl leading-tight tracking-tight text-foreground"
              >
                {profile.name}
              </h2>
            </div>
          </div>
          <dl className="mb-5 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <Mail
                className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                strokeWidth={1.6}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                  Email
                </dt>
                <dd
                  className="dashboard-wrap-text text-sm text-foreground"
                  data-ocid="profile.email.text"
                >
                  {profile.email}
                </dd>
              </div>
            </div>
            {phone && (
              <div className="flex items-start gap-2.5">
                <Phone
                  className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                    Phone
                  </dt>
                  <dd
                    className="dashboard-wrap-text text-sm text-foreground"
                    data-ocid="profile.phone.text"
                  >
                    {phone}
                  </dd>
                </div>
              </div>
            )}
          </dl>
          <div className="flex items-start gap-3 border-y border-border py-4">
            <span
              className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
              aria-hidden="true"
            >
              <Check className="h-3 w-3" strokeWidth={2.5} />
            </span>
            <div>
              <p
                className="text-sm font-medium text-foreground"
                data-ocid="profile.verification.status"
              >
                Verified hunter account
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {verifiedLabel
                  ? `${phone ? "Email and phone" : "Email"} verified on ${verifiedLabel}.`
                  : `Your ${phone ? "email and phone are" : "email address is"} verified.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="group mt-5 inline-flex min-h-11 w-full items-center justify-between rounded-xl border border-border bg-card px-4 text-sm font-medium text-foreground shadow-sm transition-colors duration-300 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none"
            data-ocid="profile.signout.button"
          >
            <span className="inline-flex items-center gap-2">
              <LogOut className="h-4 w-4 text-primary" aria-hidden="true" />{" "}
              Sign out
            </span>
            <ArrowRight
              className="h-4 w-4 text-muted-foreground transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </button>
        </section>

        <section
          aria-labelledby="profile-history-heading"
          data-ocid="profile.history.card"
        >
          <div className="mb-4 flex items-center gap-2.5">
            <Clock3
              className="h-5 w-5 text-primary"
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <h2
              id="profile-history-heading"
              className="font-display text-2xl tracking-tight text-foreground"
            >
              Recent places
            </h2>
          </div>
          {hunterError ? (
            <div
              className="rounded-xl border border-border bg-card px-5 py-7"
              data-ocid="profile.history.error_state"
            >
              <p className="text-sm text-muted-foreground">
                Your recent places couldn’t be loaded right now.
              </p>
              <button
                type="button"
                onClick={() => void retryHunter()}
                className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity duration-300 hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                data-ocid="profile.history.retry.button"
              >
                Try again
              </button>
            </div>
          ) : !hunterState ? (
            <div
              className="rounded-xl border border-border bg-card px-5 py-8 text-sm text-muted-foreground"
              data-ocid="profile.history.loading_state"
            >
              Finding your recent places…
            </div>
          ) : recentIds.length === 0 ? (
            <div
              className="rounded-xl border border-border bg-card px-5 py-10 text-center"
              data-ocid="profile.history.empty_state"
            >
              <MapPin
                className="mx-auto h-7 w-7 text-primary"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <p className="mt-3 text-sm font-medium text-foreground">
                Your trail starts here.
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Places you explore will show up here.
              </p>
            </div>
          ) : (
            <ol
              className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              data-ocid="profile.history.list"
            >
              {recentIds.map((id, index) => (
                <RecentPlace key={id} id={id} position={index + 1} />
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
