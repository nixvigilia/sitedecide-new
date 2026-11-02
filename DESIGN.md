---
name: Clarity & Insight
colors:
  surface: "#f8f9ff"
  surface-dim: "#ccdbf3"
  surface-bright: "#f8f9ff"
  surface-container-lowest: "#ffffff"
  surface-container-low: "#eff4ff"
  surface-container: "#e6eeff"
  surface-container-high: "#dce9ff"
  surface-container-highest: "#d5e3fc"
  on-surface: "#0d1c2e"
  on-surface-variant: "#45464e"
  inverse-surface: "#233144"
  inverse-on-surface: "#eaf1ff"
  outline: "#75777f"
  outline-variant: "#c6c6cf"
  surface-tint: "#515d82"
  primary: "#071637"
  on-primary: "#ffffff"
  primary-container: "#1e2b4d"
  on-primary-container: "#8693bb"
  inverse-primary: "#b9c5f0"
  secondary: "#11658b"
  on-secondary: "#ffffff"
  secondary-container: "#91d4ff"
  on-secondary-container: "#005c81"
  tertiary: "#001c14"
  on-tertiary: "#ffffff"
  tertiary-container: "#003327"
  on-tertiary-container: "#6a9e8c"
  error: "#ba1a1a"
  on-error: "#ffffff"
  error-container: "#ffdad6"
  on-error-container: "#93000a"
  primary-fixed: "#dae2ff"
  primary-fixed-dim: "#b9c5f0"
  on-primary-fixed: "#0c1a3b"
  on-primary-fixed-variant: "#394669"
  secondary-fixed: "#c6e7ff"
  secondary-fixed-dim: "#8ccef9"
  on-secondary-fixed: "#001e2d"
  on-secondary-fixed-variant: "#004c6b"
  tertiary-fixed: "#b8eeda"
  tertiary-fixed-dim: "#9cd1be"
  on-tertiary-fixed: "#002018"
  on-tertiary-fixed-variant: "#1b4f41"
  background: "#f8f9ff"
  on-background: "#0d1c2e"
  surface-variant: "#d5e3fc"
typography:
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 48px
    fontWeight: "700"
    lineHeight: 56px
    letterSpacing: -0.025em
  display-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 32px
    fontWeight: "700"
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-xl:
    fontFamily: Plus Jakarta Sans
    fontSize: 36px
    fontWeight: "700"
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-xl-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 26px
    fontWeight: "600"
    lineHeight: 34px
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: "600"
    lineHeight: 36px
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 22px
    fontWeight: "600"
    lineHeight: 30px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: "600"
    lineHeight: 26px
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: "400"
    lineHeight: 26px
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: "400"
    lineHeight: 22px
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: "400"
    lineHeight: 18px
  label-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: "600"
    lineHeight: 20px
    letterSpacing: 0.01em
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: "500"
    lineHeight: 16px
    letterSpacing: 0.015em
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 11px
    fontWeight: "500"
    lineHeight: 14px
    letterSpacing: 0.02em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-mobile: 1rem
  margin: 2rem
  margin-mobile: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style

This design system establishes a welcoming, human-first business intelligence environment tailored specifically for founders, independent operators, and growing teams. The emotional objective is to remove the clinical friction, visual noise, and cold opacity commonly associated with legacy enterprise analytics, replacing anxiety with clarity, confidence, and calm authority.

The aesthetic blends **Modern Corporate** structure with **Warm Editorial Minimalism**:

- Pristine white backdrops anchor readability and space.
- Expressive, rounded shapes mitigate software intimidation.
- Information architecture favors immediate executive comprehension over dense telemetry readouts.
- High-trust deep indigo and warm slate replace stark artificial blacks, rendering data human and inviting.

## Colors

The palette balances executive credibility with calming, restorative warmth:

- **Primary (`#1E2B4D` - Deep Indigo):** The bedrock tone used for structural navigation, brand presence, primary actions, and primary headline text. It establishes clarity and deep organizational trust without the harshness of pure black.
- **Secondary (`#4B90B8` - Approachable Sky Blue):** The primary interactive accent, selected for focus states, primary chart series, active selections, and interactive badges. Evokes transparency and lightness.
- **Tertiary (`#5B8E7D` - Sage Green):** A grounded botanical tone used for positive metrics, healthy trends, success states, and secondary visualizations, offering an organic alternative to jarring neon greens.
- **Neutral (`#475569` - Warm Slate):** Used for standard body text, secondary labels, and descriptive captions. Supported by a crisp pure canvas base (`#FFFFFF`) and warm surface tints (`#F8FAFC`, `#F1F5F9`) for structural grouping.

## Typography

The type system is powered universally by **Plus Jakarta Sans**. Its sculpted geometric curves, generous x-height, and open counters deliver a modern, welcoming presence while preserving high-density numeric legibility.

- **KPIs & Metrics:** Render key numbers in `headline-xl` or `display-lg` with `700` weight to grant instant visual hierarchy. Tabular numbers (`tnum`) should be enabled for all data tables and changing figures.
- **Hierarchy Rules:** Reserve Deep Indigo for headlines, KPI figures, and interactive labels. Apply Warm Slate (`#475569`) to descriptive body copy, contextual hints, and data labels to maintain an airy visual contrast without harsh drop-offs.

## Layout & Spacing

The layout is built upon an 8pt base grid implemented through a flexible 12-column system on desktop and tablet, collapsing to a single-column stack on mobile viewports.

- **Desktop (1024px+):** 12-column layout with fixed outer margin (`margin`: `2rem`) and `1.5rem` gutters. Metric overview cards default to 3-column spans (4 across) or 4-column spans (3 across).
- **Tablet (768px - 1023px):** 6-column reflow with `1.5rem` gutters and `1.5rem` margins. Metric cards collapse to 2-column or 3-column spans.
- **Mobile (< 768px):** Single-column stacked stream with `1rem` outer margins (`margin-mobile`) and `1rem` gutters (`gutter-mobile`). Data tables transition into scrollable cards with fixed left headers.
- **Internal Component Spacing:** Strict adherence to component padding ensures cards feel spacious and breathable, avoiding the crammed appearance of standard enterprise suites.

## Elevation & Depth

Visual depth is achieved through **ambient diffused shadows** and **subtle warm tonal layers**, completely steering clear of harsh drop shadows or dense black outlines:

- **Base Layer (Canvas):** Pure `#FFFFFF` provides light and clarity.
- **Inset / Sub-surface:** `#F8FAFC` for page header backgrounds, table header bars, and inner metric card groupings.
- **Resting Depth (Level 1 - Cards & Modules):** A hairline border of `rgba(30, 43, 77, 0.06)` combined with a soft, warm ambient shadow: `0 4px 20px -2px rgba(30, 43, 77, 0.04)`.
- **Hover & Interaction Depth (Level 2 - Actionable Cards & Flyouts):** Slight vertical lift with `0 12px 28px -4px rgba(30, 43, 77, 0.08)`.
- **Modals & Overlays (Level 3):** `0 24px 48px -8px rgba(30, 43, 77, 0.12)`, supported by a tinted backdrop blur (`rgba(30, 43, 77, 0.25)` with `backdrop-filter: blur(6px)`).

## Shapes

The interface embraces a visibly friendly, organic geometry (`roundedness: 2`):

- **Standard Containers & Cards:** Styled with `rounded-xl` (1.5rem / 24px) to soften the perimeter of complex charts and high-density tables.
- **Interactive Controls (Buttons, Inputs, Selectors):** Utilize `rounded-lg` (1rem / 16px) for an approachable, tactile handheld feel.
- **Pills & Status Indicators:** Use fully rounded pill geometries (`rounded-full`) for status chips, delta badges, and contextual filter tags to contrast against rectangular grid modules.

## Components

### Buttons

- **Primary:** Background in Deep Indigo (`#1E2B4D`), text `#FFFFFF`, radius `rounded-lg`, padding `space-sm` `space-lg`. Hover shifts to `#2A3C6B` with a subtle Y-translation (-1px).
- **Secondary / Soft:** Sky Blue tinted background (`rgba(75, 144, 184, 0.12)`), text `#1E2B4D`, radius `rounded-lg`. Hover increases background tint to `rgba(75, 144, 184, 0.2)`.
- **Ghost:** Transparent background with Warm Slate (`#475569`) text; active state reveals `#F1F5F9`.

### Cards & Metric Containers

- Surface is `#FFFFFF` with `rounded-xl`, surrounded by the Level 1 hairline border and soft ambient shadow.
- Interior layout incorporates `space-lg` padding, featuring a compact category label (`label-md` in Warm Slate), an oversized metric number (`display-lg` in Deep Indigo), and an inline pill badge showing trend direction.

### Chips & Badges

- **Positive Trend:** Sage Green background tint (`rgba(91, 142, 125, 0.14)`), text `#3E6659`, font `label-sm`, pill-shaped (`rounded-full`), paired with a mini upward trending arrow icon.
- **Informational / Neutral:** Slate tint (`#F1F5F9`), text `#475569`, `rounded-full`.
- **Attention / Alert:** Soft peach/coral tint (`rgba(224, 107, 85, 0.12)`), text `#B3412B`.

### Form Controls & Filter Pickers

- **Input Fields & Dropdowns:** Pure white surface, `rounded-lg`, border `1px solid rgba(71, 85, 105, 0.2)`. On focus, transitions to Sky Blue border (`#4B90B8`) accompanied by a 3px ambient focus ring (`rgba(75, 144, 184, 0.15)`).
- **Checkboxes & Radios:** `rounded-md` (checkbox) and `rounded-full` (radio), Deep Indigo active fill with an inner white glyph, ensuring accessible contrast against white backgrounds.

### Data Visualizations & Tables

- **Charts:** Chart grids should use dashed strokes in `rgba(71, 85, 105, 0.1)`. Data lines utilize Sky Blue (`#4B90B8`) and Sage Green (`#5B8E7D`) with soft rounded caps and gradient area fills fading toward transparent white.
- **Data Tables:** Alternating rows avoid heavy zebra fills; instead, rows sit on `#FFFFFF` with clean `1px solid rgba(71, 85, 105, 0.08)` horizontal dividers and highlight smoothly to `#F8FAFC` on hover.
