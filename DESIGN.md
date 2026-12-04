# Design Brief

## Direction

Paper Route — a map-first Hunter Dashboard whose four mobile destinations stay accessible without losing the gentle Hopp welcome.

## Tone

Refined cartographic editorial minimalism: preserve warm onboarding, miniature-city map geometry, and quieter, thumb-ready mobile controls.

## Differentiation

The white rabbit's rhythmic hop hands off to a tactile, miniature-city map with discreet coral wayfinding pins.

## Color Palette

| Token | OKLCH | Role |
| --- | --- | --- |
| splash | 1 0 0 | Pure white opening; never inherit warm page color |
| background | 0.975 0.009 75 | Warm porcelain onboarding field |
| foreground | 0.19 0.025 50 | Soft near-black editorial ink |
| card | 1 0 0 | Crisp form and floating map controls |
| primary | 0.38 0.073 205 | Deep petroleum actions and focus |
| accent | 0.61 0.118 30 | Tiny coral wayfinding highlights only |
| muted | 0.935 0.014 75 | Secondary surfaces and disabled timer area |
| map-ground | 0.93 0.014 78 | Quiet neutral map fallback plane |
| map-water | 0.85 0.035 215 | Cool, unobtrusive water indication |
| map-road | 0.99 0.002 75 | Bright legible streets |
| map-building / map-building-top | 0.83 0.012 220 / 0.95 0.008 215 | Extruded blocks and lit rooftops |
| map-park | 0.87 0.035 155 | Restrained green pocket spaces |
| map-route / map-pin | 0.38 0.073 205 / 0.61 0.118 30 | Direction and point-of-interest cues |

## Typography

- Display: Fraunces — expressive onboarding titles and sparing dashboard section headings.
- Body: General Sans — search, category pills, vendor metadata, form values, and map controls.
- Scale: hero `text-4xl md:text-5xl tracking-tight`, section `text-xl md:text-2xl`, label `text-xs font-semibold`, body `text-sm md:text-base`.

## Elevation & Depth

White vendor cards and opaque map controls use hairline borders and quiet shadows; no fixed control obscures the last content row.

## Structural Zones

| Zone | Background | Border | Notes |
| --- | --- | --- | --- |
| Splash | `bg-splash` | None | Full viewport, centered rabbit, no navigation or footer |
| Onboarding header | Transparent over `bg-background` | None | Small mark and quiet progress label above the card |
| Onboarding content | `bg-background` with `bg-card` form | `border-border` on card | Narrow centered column; no side rail |
| Onboarding footer | `bg-muted/40` | `border-t` | Only essential reassurance / support text when needed |
| Dashboard header | `bg-card` | `border-b` | Compact location/search, scrollable category pills, safe-area side gutters |
| Home map | `bg-map-ground` with cool blocks, parks, roads and water | Subtle map frame | Responsive 17–22rem minimum height on phones; preserve visible OpenFreeMap attribution |
| Home / Favorites | `bg-background` with `bg-card` vendor cards | `border-border` on cards | Wrapping metadata/actions, visible save controls, explicitly labeled Sample listing |
| Routes / Profile | `bg-background` with `bg-card` panels | `border-border` on panels | Ordered stops and directions; verified account and recent places, without clipped actions |
| Dashboard footer | `bg-card` | `border-t` | Fixed four-column labeled tabs, 44px targets, device-safe bottom inset |

## Spacing & Rhythm

Dashboard uses 16px phone gutters, a viewport-aware map, 44px minimum controls, and bottom content clearance; desktop retains 32px gutters.

## Component Patterns

- Buttons: 12px corners, petrol primary, 44px minimum touch target; wrap compact action groups rather than clipping directions or save.
- Cards: 12px white vendor surfaces, hairline border and quiet shadow, compact thumbnail and readable distance metadata.
- Badges: full-pill category controls and small neutral Sample listing labels; active category uses petrol with light text.
- Tabs: four equal minmax(0,1fr) columns with labels, 44px-minimum targets and safe-area padding; active petrol, inactive muted ink.
- Code entry: six legible positions or a single accessible field; put `1:00` directly below and disable resend until expiry.

## Motion

- Entrance: preserve existing 480ms opacity-and-8px `animate-view-in` fade; avoid layout jumps into the dashboard.
- Hover: 300ms restrained color / opacity shift; visible keyboard focus via `ring` token.
- Decorative: centered rabbit hops continuously at 1.15s; honor reduced-motion by disabling hop and transitions.

## Constraints

- Pure white splash is distinct from the warm onboarding background; keep rabbit centered at every viewport size.
- Confirmation errors remain readable, address correction stays visible, and timer never implies an active resend control.
- Map stays dominant; distinguish permitted current position, New York City fallback, and illustrative sample vendor pins.
- Keep category pills scrollable, every page's final action above the fixed tab bar, and sample vendor data explicitly labeled.
- Wrap long addresses, route stops, account details and mobile action rows instead of truncating primary content or causing page-wide overflow.
- Use semantic OKLCH tokens and existing bundled fonts; preserve onboarding styles and social-preview metadata.

## Signature Detail

A single paper-white rabbit hop yields to a navigable miniature city: a quiet 3D map rather than a mascot-heavy dashboard.
