# RULES.md — Development Rules

These rules govern all contributions to the Portfolio Optimization Engine. Read before touching any file.

---

## General

1. **No `any` type** in TypeScript — ever. Use `unknown` and narrow properly.
2. **No inline styles** — Tailwind classes only in TSX files. The one exception is data-driven geometry (a bar width, a heatmap cell's alpha, a CSS variable such as `--i` for staggered seal strokes), which cannot be a static class.
3. **No hardcoded API URLs** — all via `import.meta.env.VITE_API_URL`.
4. **No ASCII art diagrams** — all architecture diagrams must be Mermaid in Markdown.
5. **All numeric values** in the UI must use the `font-mono` Tailwind class. In this design system `font-mono` renders Public Sans with tabular lining figures; serial numbers and tickers use `font-serial` (Azeret Mono).
6. **All components** export exactly one default export. Exceptions: shadcn-derived primitives in `components/ui/` (named exports, as upstream), and small companions of a component (for example `FrontierLegend` beside `FrontierChart`).
7. **All React component prop interfaces** must have JSDoc comments on every property.
8. **Colours come from tokens.** Use the Tailwind colour names backed by CSS variables in `src/styles/global.css`; never hard-code hex values in components. Charts read the same tokens through `useChartTheme`.
9. **Motion.** GSAP (with `@gsap/react`) for orchestrated motion, Lenis only on public marketing pages, never in `/app`. Everything respects `prefers-reduced-motion`.

---

## Branch Strategy

- There is a single branch, `main`. Commit directly to it; do not create feature or fix branches.
- Keep `main` green: every commit must pass the quality gates below.
- Split work into small commits by section (for example types, components, docs), each with a clear message.

---

## Commit Messages

Format: `<type>(<scope>): <summary>`

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`

Examples:
```
feat(frontend): add AssetSelector chip grid
fix(backend): handle empty frontier in optimizer
docs(phase1): update checklist status
```

---

## File Naming

| Artifact | Convention |
|---|---|
| React components | `PascalCase.tsx` |
| Hooks | `useCamelCase.ts` |
| Services | `camelCaseService.ts` |
| Types | `camelCase.ts` or `index.ts` |
| Python modules | `snake_case.py` |
| Test files | `<module>.test.ts` / `test_<module>.py` |

---

## API Contract

The TypeScript interfaces in `frontend/src/types/index.ts` are the **single source of truth** for the API shape.  
**Change the TypeScript types, the Pydantic models in `backend/api/models.py` and `docs/ARCHITECTURE.md` section 8 together, in the same commit.** Add new fields as optional so existing behaviour is unchanged.

---

## Code Quality Gates

Before every commit to `main`:
- `black backend/ --check` and `isort backend/ --check-only` — clean
- `npm run type-check` — zero errors
- `npm run lint` — zero errors (max-warnings 0)
- `npm run build` — clean production build
- `python -m pytest backend/tests/` — all tests pass

---

## Phase Discipline

- No Phase N+1 code until Phase N checklists are fully checked
- Update the README, `docs/ARCHITECTURE.md` and the phase file in the same step as the code, never later
- Report model and strategy results honestly: never state a benchmark or result that was not measured, and say plainly when a method does not beat its baseline
- Backend logic changes come with tests

---

## Component Libraries — Approved Sources

Decided by the project owner on 2026-12-17 (this replaces the earlier ban on UI kits):

| Library | How to use | Allowed for |
|---|---|---|
| **shadcn/ui** (Radix primitives via `radix-ui`) | Copy components from the shadcn registry into `src/components/ui/` and restyle them to InvestIQ tokens | Dialog, sheet, dropdown, tooltip, select, slider, switch, tabs, command palette |
| **Lucide React** (`lucide-react`) | Named imports | **All icons** — no emoji or unicode glyphs as icons |
| **React Bits** | Vendor the source under `src/components/vendor/react-bits/` with its licence file | Selected interaction patterns (currently `Magnet`). The npm package named `react-bits` is unrelated; do not install it |
| **Recharts** | Through the shared chart theme | All charts |
| **KaTeX** | Through `components/common/Tex` | All formulas |

### Constraints

1. Every external component is restyled to InvestIQ tokens; no stock shadcn colours or radii remain.
2. Do not mix in other kits (MUI, Ant Design, Chakra, FlyonUI).
3. All pasted external code must pass TypeScript strict, ESLint and the no-`any` rule.
4. Credit non-trivial copied patterns in a header comment and keep the upstream licence beside vendored code.
5. 3D assets must be professionally made and licensed for the use; record the source and licence in `docs/DESIGN.md`.
