# Figma Handoff

Code-derived handoff for recreating HelmUI in Figma and designing a new themeable version. No Figma source existed in repo; this is extracted from `apps/web/src`.

## What to import/use
- `../tokens.json` — canonical extracted tokens (themes, type, radius, motion, layout, breakpoints).
- `tokens-studio.json` — Tokens Studio-friendly token sets/modes starter (verify in your plugin version before large import).
- `figma-frames.md` — desktop/tablet/mobile frame sizes and per-screen layout specs.
- `component-checklist.md` — component variants/states to build in Figma.
- `../screens.md`, `../components.md`, `../flows-and-states.md`, `../layout-responsive.md` — detailed reference.

## Figma setup (recommended)
1. **Create file + frames**
   - Desktop: `1440x1024` (content max 860 centered; sidebar 248).
   - Tablet: `834x1194` (or 768 min width behavior).
   - Mobile: `390x844`.
2. **Create Variables / Modes**
   - Make collections for Color, Radius, Shadow, Typography/Layout as needed.
   - Create theme modes: `sand`, `muse`, `transparent`, `midnight`, `ocean`, `rose`, `graphite`.
   - Use semantic names (`bg`, `surface`, `text`, `accent`, etc.), not raw hex in components.
3. **Build components**
   - Start with primitives: Button, IconButton, Card, Chip, Field, Checkbox, Empty, Sheet, Toast, Nav item, Link row, Avatar, Mascot.
   - Add variants/states from `component-checklist.md`.
4. **Compose screens**
   - Use `figma-frames.md` + `../screens.md`.
   - Include states: default, empty, loading, error, busy, selected, disabled, awaiting review.
5. **Theme validation**
   - Switch variable modes. Fix any hardcoded fills/strokes/text styles.
6. **New design**
   - Duplicate theme mode or create new mode values; keep semantic token names. Whole design updates when components are token-bound.

## App implementation mapping
- Themes/CSS vars: `apps/web/src/styles.css`
- Theme state/picker: `apps/web/src/store.tsx`, `apps/web/src/App.tsx`
- Primitives: `apps/web/src/ui.tsx`
- Screens/details: `apps/web/src/Screens.tsx`, `apps/web/src/AgentScreens.tsx`, `apps/web/src/Details.tsx`, `apps/web/src/Chat.tsx`

## Caveats
- Code-derived, not pixel-perfect redlines.
- Some UI uses one-off inline styles in code; normalize during redesign.
- Placeholders in current replica: browser live preview, terminal, file preview/import behavior.
- I cannot create a `.fig` file directly; this package is the import/reference handoff.
