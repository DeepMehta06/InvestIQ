---
name: InvestIQ
description: Quantitative portfolio research, set like a security-printed certificate.
colors:
  paper: "#EDF0EA"
  plate: "#FFFFFF"
  sunk: "#E3E8E1"
  ink: "#17302A"
  ink-2: "#53655E"
  ink-3: "#5A6963"
  rule: "#CDD6CF"
  rule-strong: "#A9B7AF"
  intaglio: "#1E3A33"
  on-intaglio: "#EDF0EA"
  engraving: "#5B7F73"
  bronze: "#8A5E33"
  gain: "#2E6B4F"
  loss: "#A2463A"
  tint: "#DDE7E0"
  gain-tint: "#DEECE3"
  loss-tint: "#F5E1DD"
  focus: "#2F6B57"
  series-1: "#1E3A33"
  series-2: "#4F6A86"
  series-3: "#9A6B3F"
  series-4: "#A2463A"
  series-5: "#7C8455"
  series-6: "#6F5873"
  series-7: "#2F7C7C"
  series-8: "#6E9484"
typography:
  display-hero:
    fontFamily: "Bodoni Moda Variable, Bodoni Moda, Didot, Georgia, serif"
    fontSize: "clamp(2.5rem, 4.05vw, 4.25rem)"
    fontWeight: 500
    lineHeight: 1.02
    letterSpacing: "-0.025em"
    fontVariation: "opsz auto"
  display:
    fontFamily: "Bodoni Moda Variable, Bodoni Moda, Didot, Georgia, serif"
    fontSize: "2.5rem"
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  display-md:
    fontFamily: "Bodoni Moda Variable, Bodoni Moda, Didot, Georgia, serif"
    fontSize: "3.5rem"
    fontWeight: 500
    lineHeight: "3.6rem"
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Bodoni Moda Variable, Bodoni Moda, Didot, Georgia, serif"
    fontSize: "1.75rem"
    fontWeight: 400
    lineHeight: "2.1rem"
  value:
    fontFamily: "Public Sans Variable, Public Sans, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 500
    lineHeight: "1.75rem"
    fontFeature: "'tnum', 'lnum'"
  heading:
    fontFamily: "Public Sans Variable, Public Sans, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: "1.5rem"
  subheading:
    fontFamily: "Public Sans Variable, Public Sans, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: "1.4rem"
  base:
    fontFamily: "Public Sans Variable, Public Sans, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: "1.55rem"
  body:
    fontFamily: "Public Sans Variable, Public Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: "1.35rem"
    fontFeature: "'kern', 'liga'"
  small:
    fontFamily: "Public Sans Variable, Public Sans, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: "1.15rem"
  micro:
    fontFamily: "Public Sans Variable, Public Sans, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 400
    lineHeight: "1rem"
  serial:
    fontFamily: "Azeret Mono Variable, Azeret Mono, ui-monospace, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: "1.15rem"
    letterSpacing: "0.04em"
rounded:
  none: "0"
  sm: "3px"
  DEFAULT: "4px"
  md: "5px"
  lg: "6px"
  xl: "8px"
  full: "9999px"
spacing:
  "1": "4px"
  "1.5": "6px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "8": "32px"
  "12": "48px"
  "20": "80px"
  "28": "112px"
components:
  button-primary:
    backgroundColor: "{colors.intaglio}"
    textColor: "{colors.on-intaglio}"
    rounded: "{rounded.md}"
    typography: "{typography.body}"
    padding: "0 16px"
    height: "36px"
  button-primary-lg:
    backgroundColor: "{colors.intaglio}"
    textColor: "{colors.on-intaglio}"
    rounded: "{rounded.md}"
    typography: "{typography.base}"
    padding: "0 20px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.plate}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "36px"
  button-secondary-hover:
    backgroundColor: "{colors.tint}"
  button-ghost:
    textColor: "{colors.ink-2}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "36px"
  button-ghost-hover:
    backgroundColor: "{colors.tint}"
    textColor: "{colors.ink}"
  button-danger:
    backgroundColor: "{colors.plate}"
    textColor: "{colors.loss}"
    rounded: "{rounded.md}"
    height: "36px"
  input:
    backgroundColor: "{colors.plate}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    typography: "{typography.body}"
    padding: "8px 12px"
    height: "40px"
  plate:
    backgroundColor: "{colors.plate}"
    rounded: "{rounded.lg}"
    padding: "16px"
  certificate:
    backgroundColor: "{colors.plate}"
    rounded: "{rounded.xl}"
    padding: "32px"
  tab-active:
    textColor: "{colors.ink}"
    padding: "8px 12px"
  tooltip:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.DEFAULT}"
    typography: "{typography.small}"
    padding: "4px 8px"
  serial:
    textColor: "{colors.bronze}"
    typography: "{typography.serial}"
  figure-value:
    textColor: "{colors.ink}"
    typography: "{typography.value}"
---

# Design System: InvestIQ

## Overview

**Creative North Star: "The Engraved Certificate"**

InvestIQ treats every portfolio as a security-printed document. The ground is cool certificate paper, content sits on white plates with hairline rules, and the ink is a single bottle-green intaglio. The signature is the guilloche seal: a rosette computed from the portfolio's own weights, so the same allocation always engraves the same mark and a different allocation never does. Figures are set like serial numbers (tabular, lining), serials themselves are printed in bronze mono, and microprint lettering replaces decorative dividers.

The density is that of a printed financial document rather than a dashboard: generous section rhythm on public pages (80 to 112px between sections), compact but airy plates in the workspace. Depth is almost entirely tonal and linear (paper, plate, sunk; hairline and strong rules), with two soft shadows reserved for the plates that carry the product's evidence. A high-contrast Didone does all headline work; a civic sans does everything else.

The one photographic-material exception is deliberate and scoped: on the public landing hero, from 768px, a CC0 Spline Community scene ("Metallic material study") of machined metal rings fills the background behind a paper wash, so the headline reads on paper and the metal shows through on the certificate side. It is credited in the footer and keeps Spline's free-plan badge. Every other surface is paper, plate and ink.

**Key Characteristics:**
- Cool paper ground, white plates, hairline rules; one ink colour carries all emphasis.
- Guilloche seal generated from weights, drawn stroke by stroke when an allocation changes.
- Bodoni Moda for engraved headlines, Public Sans for UI and every figure, Azeret Mono for serials and tickers only.
- Profit and loss always paired with an arrow, sign or word; never colour alone.
- Every chart of measured or forecast evidence names its sample: in sample, out of sample or forecast.
- Light and dark themes share token names; only values change.

## Colors

A restrained banknote palette: cool sage-grey paper, one deep bottle-green ink, a sage engraving line and bronze kept for serials and cautions.

### Primary
- **Bottle-Green Intaglio** (intaglio): primary buttons, active tab underline, active nav marker, slider range, selection highlight, text caret, links, inner seal strokes and the full-bleed final call-to-action band. The only colour that asks for action.
- **Paper on Intaglio** (on-intaglio): text and icons on intaglio fills.

### Secondary
- **Sage Engraving** (engraving): outer guilloche strokes, the certificate's inner frame line, microprint lettering and info-notice icons. A line colour, not a text colour for body copy.

### Tertiary
- **Banknote Bronze** (bronze): serial numbers, numbered step markers, "Planned" status, caution notices and the equal-weight comparison tick. The shipped value is darker than the direction contract's #9A6B3F (kept as series-3) so bronze text clears 4.5:1 on paper.

### Neutral
- **Certificate Paper** (paper): page ground on every surface.
- **White Plate** (plate): cards, charts, dialogs, inputs, the certificate.
- **Sunk Paper** (sunk): recessed wells (formula blocks, skeletons, slider track, kbd) and alternating section bands at 50% opacity.
- **Bottle Ink** (ink): headlines, body emphasis, figures.
- **Ink 2** (ink-2): secondary text, captions, axis ticks, inactive nav and tabs.
- **Ink 3** (ink-3): placeholders and the quietest footnotes (disclaimers, credits).
- **Hairline Rule** (rule) and **Strong Rule** (rule-strong): plate borders and dividers; strong rule for table heads, secondary-button borders and section-top rules.
- **Intaglio Tint** (tint): hover ground for ghost and secondary controls.
- **Gain / Loss** (gain, loss) with **Gain Tint / Loss Tint** (gain-tint, loss-tint): signed figures and their notice grounds.
- **Focus Green** (focus): the 2px focus outline.

### Chart Series
Eight series tokens (series-1 to series-8) read from CSS variables at runtime by the chart theme, so Recharts SVG follows the active theme. Series-1 is intaglio and series-4 is loss; assign series by index, never by gain/loss meaning.

### Named Rules
**The One Ink Rule.** Intaglio is the only action colour. Bronze marks serials, steps and cautions; it never fills a button.

**The Token-Only Rule.** Every colour comes from a token (`rgb(var(--name) / alpha)`). No literal hex in components; alpha variants of tokens are allowed.

**The Never-Colour-Alone Rule.** Gain and loss carry an up-right or down-right arrow, a sign, or a word alongside their colour. Notices carry an icon per tone.

## Typography

**Display Font:** Bodoni Moda Variable (with Didot, Georgia, serif), optical sizing on
**Body Font:** Public Sans Variable (with system-ui, sans-serif)
**Label/Mono Font:** Azeret Mono Variable (with ui-monospace), serials and tickers only

**Character:** An engraved Didone with hairline contrast set against a plain civic sans: the certificate's headline above the clerk's ledger. Figures stay in Public Sans with tabular, lining numerals (`font-mono` and `.num` both map to Public Sans tabular), so numbers align without looking like code.

### Hierarchy
- **Display, hero** (500, clamp(2.5rem, 4.05vw, 4.25rem), 1.02, -0.025em): the landing headline only, two lines, revealed line by line.
- **Display** (500, 2.5rem rising to 3rem from 640px, tight leading): public section headings.
- **Display, medium** (500, 3.5rem): the final call-to-action heading from 640px.
- **Title** (Bodoni, 400, 1.75rem; 500 in dialogs): result, report, empty-state and dialog titles in the workspace. Bodoni italic at 1.35rem names a document ("Certificate of allocation", "Optimized weights").
- **Value** (Public Sans tabular, 500, 1.375rem): metric figures.
- **Heading / Subheading** (Public Sans, 600, 1.125rem / 1rem): plate and chart titles.
- **Base** (400, 1rem, 1.55rem): lead paragraphs on public pages, held to about 36rem (max-w-xl / max-w-lg).
- **Body** (400, 0.875rem, 1.35rem): default UI text.
- **Small** (400, 0.8125rem): labels, captions, hints, sample labels. The most used size.
- **Micro** (400, 0.6875rem): table captions and kbd hints.
- **Serial** (Azeret Mono, 400, 0.8125rem, 0.04em tracking): serials and tickers.

### Named Rules
**The Mono-Means-Serial Rule.** Azeret Mono appears only on serial numbers, tickers and microprint. Figures use Public Sans tabular numerals.

**The Engraved-Headline Rule.** Bodoni Moda is for headlines, titles and named documents, never for UI controls, labels or body copy.

## Layout

Public pages use a 1280px container (max-w-7xl) with 20px side padding rising to 32px from 640px; sections stack at 80px vertical padding rising to 112px from 1024px, alternating paper, plate and sunk-at-50% bands separated by hairline rules. Asymmetric two-column grids are the norm (1.2fr / 1fr in the hero, 0.8fr / 1.2fr and 0.75fr / 1.6fr in content sections), collapsing to one column below 1024px. Grids default to `minmax(0, 1fr)` columns so wide formulas or tables cannot push the page sideways.

The landing hero places the headline, one-sentence description and two calls to action on the left and the certificate on the right, with a microprint rule spanning beneath. From 768px (and only with WebGL2, no reduced motion and no Save-Data) the Spline scene fills the hero behind a left-to-right paper wash (94% to 0% paper across the width) and a bottom fade into paper.

The workspace is a sticky 240px sidebar (68px collapsed) from 1024px, a mobile sheet below it, a 56px sticky top bar and a main column capped at 1440px with 16 to 32px padding. Spacing follows a 4px base; the common steps are 8, 12, 16, 20 and 24px inside plates and 48px between major blocks. Breakpoints are Tailwind defaults (640, 768, 1024, 1280).

## Elevation & Depth

Depth is tonal first: paper ground, white plates outlined by a hairline rule, sunk wells for recessed content. Two shadows exist, both tinted with ink (black in dark theme) and both soft and downward, never offset hard. Most plates have no shadow at all; the shadow marks a plate that carries evidence or floats above the page.

### Shadow Vocabulary
- **Plate** (`box-shadow: 0 1px 0 rgb(var(--shadow) / 0.06), 0 8px 24px -12px rgb(var(--shadow) / 0.18)`): evidence figures on the landing page, the active nav item, the dark tooltip, slider thumb.
- **Lift** (`box-shadow: 0 2px 4px rgb(var(--shadow) / 0.06), 0 18px 40px -18px rgb(var(--shadow) / 0.32)`): the hero certificate, dialogs, menus, selects, sheets, chart tooltips, info popovers and toasts.

### Named Rules
**The Hairline-First Rule.** A plate is defined by its 1px rule. Add a shadow only when the plate floats (dialog, menu, certificate) or presents the page's proof.

## Shapes

Square-shouldered with small radii: 3 to 8px throughout (controls 5px, plates 6px, certificate, dialogs and large figures 8px). Full rounding is reserved for pills, switches, avatars, slider tracks and thumbs. The certificate doubles its frame: an 8px outer plate with a second engraving-coloured hairline inset by 8px. The guilloche seal is the recurring circular form, framed by two concentric rings at full detail. Microprint rules are 9px bands of 5.5px repeated lettering between two hairlines, clipped so they never widen the layout.

## Components

### Buttons
Quiet, square-shouldered, ink-on-paper.
- **Shape:** gently squared (5px), heights 32 / 36 / 44px for sm / md / lg.
- **Primary:** intaglio fill, paper text, medium weight; hover at 90% intaglio; presses down 1px on active.
- **Secondary:** white plate with a strong-rule border; hover shifts the border to intaglio and the ground to tint.
- **Ghost:** ink-2 text, tint ground on hover. **Quiet:** intaglio text link that underlines on hover. **Danger:** plate with a 40% loss border and loss text.
- **Inverse (on the intaglio band):** paper fill with intaglio text; ghost uses on-intaglio text with a 10% on-intaglio hover.
- Transitions are 150ms ease-out on colour, border and transform. The hero primary sits inside a vendored React Bits Magnet (MIT + Commons Clause, licence in `vendor/react-bits`), which ignores touch and reduced motion.

### Chips (segmented choice)
- **Style:** a plate group with a hairline border and 2px inset; each option is a 4px-rounded small-text button.
- **State:** selected options fill intaglio with paper text; unselected are ink-2, ink on hover. Exposed as a radio group.

### Cards / Containers
- **Corner Style:** 6px plates; 8px for the certificate, preview and evidence figures.
- **Background:** plate on paper; sunk for inner wells such as formula blocks.
- **Shadow Strategy:** none by default; Plate or Lift per Elevation.
- **Border:** 1px rule. Loss-tinted figures use a 30% loss border on loss-tint.
- **Internal Padding:** 16 to 20px in the workspace, 24 to 32px on public plates.

### Inputs / Fields
- **Style:** white plate, 1px rule, 5px radius, 40px tall, body text, ink-3 placeholder, intaglio caret.
- **Focus:** border turns intaglio plus the global 2px focus outline. Hover strengthens the border to rule-strong.
- **Error / Disabled:** a small loss-coloured message under the control, announced as an alert; disabled at 60% opacity. Labels sit above in small medium-weight ink.

### Navigation
- **Public header:** 64px, wordmark left, ink-2 body links, ghost "Sign in" and primary "Open a workspace" right. Transparent at rest; after 12px of scroll it gains a hairline and a 92% paper ground. Below 768px a menu button opens a sheet.
- **Workspace sidebar:** 36px rows with 16px Lucide icons at 1.6 stroke; active row is a white plate with Plate shadow and a 2px intaglio bar on its left edge; hover uses tint.
- **Tabs:** an underline strip on a hairline; active tab gets a 2px intaglio underline and medium weight.

### Guilloche Seal (signature)
An SVG rosette built from the weights: each asset adds one harmonic whose amplitude is its weight and whose phase comes from its ticker hash. Outer strokes in engraving, inner strokes in intaglio, 0.5px hairlines at full detail and 1.2 to 1.4px at mini detail (wordmark, saved list, top bar). When animated, strokes draw in sequence (1.6s, 22ms stagger, expo-out); under reduced motion they render complete. Each seal pairs with a bronze serial derived from the same weights.

### Certificate
The hero plate: Lift shadow, double frame, an italic Bodoni name, a bronze serial, the seal beside a coupon table (tickers in Azeret Mono, weights in tabular Public Sans), closed by a microprint rule.

### Figure (metric)
Small ink-2 label, a tabular value at 1.375rem, a one-line small hint. Gain and loss tones add an arrow icon.

### Chart Frame
A plate titled with the literal quantity and units, a small line naming the sample (in sample, out of sample or forecast), a screen-reader description and an optional caption. Axis ticks are ink-2 Public Sans at 11px.

### Notice
Rounded 6px, icon per tone: error (loss border, loss-tint ground), caution (bronze border, plate), info (rule border, engraving icon).

## Do's and Don'ts

### Do:
- **Do** take every colour from a token, including inside charts (resolved through the chart theme).
- **Do** pair every gain or loss colour with an arrow, sign or word.
- **Do** label every chart of measured or forecast results as in sample, out of sample or forecast.
- **Do** set figures in Public Sans tabular lining numerals and serials or tickers in Azeret Mono.
- **Do** use the guilloche seal, bronze serial and microprint rule as the brand's marks; generate seals from real weights.
- **Do** drive public-page motion with GSAP (expo-out reveals, line-by-line headline, clip-path plate reveal) inside a `prefers-reduced-motion: no-preference` match, and use Lenis on public pages only; the workspace keeps native scroll.
- **Do** keep the Spline hero scene behind its paper wash, from 768px only, with its footer credit and the "Built with Spline" badge.
- **Do** restyle shadcn/Radix primitives to these tokens rather than shipping their defaults.

### Don't:
- **Don't** use bronze or engraving as a button or fill colour; intaglio is the only action ink.
- **Don't** use gradients as decoration. The only gradients are functional: the hero paper wash and the correlation heatmap's diverging legend.
- **Don't** use hard offset shadows or radii above 8px on plates.
- **Don't** set body copy, labels or controls in Bodoni Moda, or figures in Azeret Mono.
- **Don't** add 3D or WebGL backgrounds beyond the landing hero, and never show the scene on phones, under reduced motion or Save-Data.
- **Don't** let a chart, formula or table widen the page; keep `minmax(0, 1fr)` columns and scroll the overflow inside its plate.
