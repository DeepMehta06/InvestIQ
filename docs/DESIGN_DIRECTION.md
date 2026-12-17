# InvestIQ — Design Direction

> Written before the redesign build (2026-12-17). It records what was studied, what was chosen and why. The shipped system is documented in `DESIGN.md`.

## 1. Research, honestly scoped

What was actually examined in this pass:

| Source | What was looked at | Observation used |
|---|---|---|
| Awwwards listings (Technology, colour pages) | 2026 fintech Sites of the Day such as Cleo AI and Razorpay Sprint 26; Synthesis Capital (honourable mention) | Winning finance sites carry one strong idea per viewport and let product truth (a real interface, a real number) do the persuading. Dark-plus-neon is saturated. |
| EUIPO anti-counterfeiting technology guide, guilloche entries | How guilloche and rainbow printing are produced and why they signal authenticity | Guilloche is literally "nested additions and multiplications of sinusoids" — it can be computed from data, so a portfolio can generate its own seal. |
| USPTO guilloche-generation patents (8681387, 10453230) | The maths of periodic engraved line families | Each stroke interacts with its rotated replicas; drawing many phase-shifted copies of one harmonic curve gives the engraved look. |
| Swiss National Bank, ninth series design pages | How a modern banknote system pairs one key colour per note with precise typography | Modern security print is restrained: one dominant ink, generous paper, data set small and exact. |
| Spline Community, Sketchfab API (searched for this project) | Abstract, glass, metallic and data-viz 3D assets; licences (Spline community files are CC0; most Sketchfab abstracts are CC-BY) | 3D is deferred until a modern abstract asset is shown in a real hero mockup (owner's decision). |
| shadcn/ui v4 via the shadcn MCP, Radix | Dialog, Sheet, Dropdown, Tooltip, Command, Tabs, Select, Slider, Switch | Accessible behaviour comes from Radix; every visual is restyled to InvestIQ tokens. |

Not done: Dribbble, Behance and Mobbin were not browsed in this pass (Mobbin needs an account). This is stated rather than padded with unvisited links.

## 2. Direction: Security Engraving

Chosen by the owner from the first Impeccable direction round (seed 97cab0c8). Engraving is the **design language**, not the subject of imagery: no coins, banknotes or antique instruments are pictured.

**Thesis.** Precision you can trust, engraved. Every portfolio becomes a security-printed certificate: its weights generate a unique guilloche rosette (its seal), figures are set like serial numbers, and the working is printed on the back (the LaTeX explanations).

Why it suits InvestIQ: security printing exists to make a document *verifiable*. InvestIQ's positioning is verifiability — every figure traceable to a formula, in-sample and out-of-sample labelled. The seal is not decoration: it is a deterministic fingerprint of the weights, so two saved portfolios that look alike in a list are told apart at a glance.

## 3. Colour

| Token | Light | Dark ("night proof") | Role |
|---|---|---|---|
| paper | `#EDF0EA` | `#101917` | page ground (cool certificate paper, not cream; dark is deep green-black, never pure black) |
| plate | `#FFFFFF` | `#16221F` | raised surfaces: tables, inputs, plates |
| sunk | `#E3E8E1` | `#0C1412` | wells, code, inactive tracks |
| ink | `#17302A` | `#E4EBE6` | primary text |
| ink-2 | `#53655E` | `#9DB0A8` | secondary text (≥4.5:1 on paper) |
| rule | `#CDD6CF` | `#2A3A35` | hairlines |
| intaglio | `#1E3A33` | `#A9D3BE` | primary action, engraved headline ink |
| engraving | `#5B7F73` | `#7FA597` | guilloche strokes, secondary lines |
| bronze | `#8A5E33` | `#D3A36C` | serials, seals, highlighted marker (used sparingly) |
| gain | `#2E6B4F` | `#7CC49E` | positive values, always with a sign and icon |
| loss | `#A2463A` | `#E28B7B` | negative values, always with a sign and icon |

Data series use a muted, distinguishable set derived from inks (green, slate, bronze, rust, olive, plum, teal, sage), validated for adjacent-hue separation; profit/loss never relies on colour alone.

## 4. Typography

| Role | Face | Why |
|---|---|---|
| Engraved display (landing headlines, page titles) | Bodoni Moda (variable, optical size) | Didone hairlines are the burin's mark; the world's own voice. Never used for data. |
| Interface and body | Public Sans (variable) | Civic, sober, excellent tabular lining figures for dense tables. |
| Serials and identifiers | Azeret Mono | Serial numbers, analysis IDs, tickers in seals only. |

Numbers in the interface use Public Sans with tabular lining figures (`num` utility, aliased by `font-mono` so the existing rule "numbers use font-mono" keeps its meaning). All three are self-hosted via Fontsource.

Scale (rem): 0.75 / 0.8125 / 0.875 / 1 / 1.125 / 1.375 / 1.75 / 2.5 / 3.5 / 5 (display max).

## 5. Layout principles

- 4 px base unit; plates align to a 12-column grid on landing, to a sidebar + fluid content grid in the app.
- Plates, not cards: content sits on white plates separated by hairline rules; plates are used where content is a document (a result, a table), not as a default wrapper. Radii are small (4–6 px) and square-shouldered.
- Microprint rules (tiny repeated text) only as landing section breaks and report headers, aria-hidden.
- Dense where analysts read numbers, quiet where people decide.

## 6. Motion language

- Signature: the guilloche seal draws stroke by stroke when an allocation appears or changes.
- Landing: one choreographed hero entrance (GSAP), scroll-linked reveal of the product preview, Lenis smooth scroll on the landing page only.
- App: calm. 120–200 ms state transitions, chart data transitions, sidebar collapse, dialog enter/exit. No scroll effects.
- Everything respects `prefers-reduced-motion` (seal renders complete, no entrance motion).

## 7. Components and libraries

- shadcn/ui (Radix primitives) for dialog, sheet, dropdown, tooltip, command palette, tabs, select, slider, switch — restyled to tokens.
- Recharts for charts (already in the project), with a shared chart theme.
- KaTeX for formulas (already in the project).
- GSAP + ScrollTrigger + `@gsap/react` for motion, Lenis on the landing page.
- React Bits patterns vendored as source with credit where used (its npm namesake `react-bits` is an unrelated package and is not installed).
- Lucide icons, 1.5 stroke.

## 8. Pages and navigation

Public: Landing `/`, Methodology `/methodology`, Sign in `/sign-in`, Sign up `/sign-up`, Forgot `/forgot-password`, Reset `/reset-password`.

App (protected, `/app`): Overview, Optimize, Strategy Lab, Risk Analytics, Backtesting, Reports, Saved, Settings. Black-Litterman is shown as planned, never as a working option.
