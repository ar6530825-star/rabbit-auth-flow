# Project Guidance

## User Preferences

- Responsive, uncluttered mobile-first layout with smooth fades.
- Preserve existing verified onboarding, email flow, and social preview metadata.
- Clearly label sample vendors as test listings, not live user-created listings.
- Do not claim simulated account tests verify a live account.

## Accepted Requirements

- Fix the sign-in verification code not arriving
- Add an optional phone number for verification only, keeping email as well

## Verified Commands

- **typecheck**: `pnpm typecheck`
- **fix**: `pnpm fix`
- **build**: `pnpm build`

## Learnings

- Preserve existing social-preview metadata when editing the frontend HTML.
- Preserve existing social-preview metadata when editing frontend HTML.
- Align the code resend deadline with successful email delivery, and allow corrected addresses through verification.
- The home view uses the existing animate-view-in utility for its entry fade.
- OpenFreeMap offers a public keyless MapLibre style at https://tiles.openfreemap.org/styles/liberty with required map attribution.
- Zippopotam.us supports public CORS-enabled lookup by US ZIP or state and city via https://api.zippopotam.us/us/... .
- The backend initializes three or four labeled sample vendors once in the Enhanced Migration chain near the New York City fallback.
- MapLibre uses the public OpenFreeMap style with visible attribution, while town/ZIP fallback resolves through Zippopotam.us.
- Keep Home-specific nearby-data errors within Home so Routes, Favorites and Profile remain accessible.
- Suggested categories must follow the same selected center as displayed vendors.
- Email-code onboarding prevents unauthenticated browser checks of verified dashboard views.
- Routes must follow Home's active center, not merely a saved town preference.
- Keep the fallback center immutable when switching between town and device location.
- The verified email-code gate prevents runtime checks of dashboard journeys without a verified account; simulated regression tests do not replace live verification.
- Email and SMS delivery both depend on the integrations gateway; in local preflight no code is delivered, so code entry, resend and profile verification cannot be exercised there.
- The backend persists a challenge only after a successful send and returns an explicit sendFailed reason, so the code screen never appears on failure.
- Resend reuses the stored challenge's channel and phone, so email and SMS share one 60s cooldown path.
- Twilio credentials live in the stable twilioConfig field, reachable only through the administrator-only isTwilioConfigured and setTwilioConfig methods.
- After a backend method is added, run pnpm bindgen to refresh src/frontend/src/backend.d.ts before wiring frontend hooks.
- Biome rejects role=status on a p element; use an output element for status messages.
- twilio-client createMessage rejects with 'HTTP <status> body[...]=...: <reason>'; e.message() carries it and try/catch catches it.
- api.twilio.com Messages.json form POST is outcall-compliant; 403 without real credentials is expected, not a code defect.
- SMS delivery persists the challenge only after createMessage resolves #ok; failures remove it and return #sendFailed(reason).
- onboardingErrorMessage surfaces the provider reason for sendFailed, falling back to generic copy only when the reason is empty.
