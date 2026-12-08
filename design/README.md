# HelmUI Design Extraction

This folder is a code-derived design extraction of the current HelmUI web app. It is intended as a handoff/reference for implementing a new design across desktop, mobile, web, and other device sizes.

## Source of truth
- `apps/web/src/styles.css` — themes, design tokens, layout, component styles, responsive rules.
- `apps/web/src/ui.tsx` — shared UI primitives.
- `apps/web/src/App.tsx` — shell, navigation, topbar/sidebar, theme picker, menu.
- `apps/web/src/Chat.tsx` — chat screen and inline cards.
- `apps/web/src/Screens.tsx` — Today/Activity/Mail/Calendar/Browser/Files screens.
- `apps/web/src/AgentScreens.tsx` — Ideas/Goals/Apps/Memory/Task detail/Notifications.
- `apps/web/src/Details.tsx` — sheets/details for review, mail, email, event, file, browser, delegate, computer.
- `apps/web/src/device.tsx` — responsive breakpoints/device kind.
- `apps/web/src/types.ts` — UI/domain model used by screens.
- `apps/web/index.html`, `apps/web/public/capybara.png` — metadata and mascot asset.

## Important notes
- There is no Figma source in the repo (`design/` was empty before extraction). This is an implementation-derived design inventory, not a pixel-perfect Figma export.
- The app is a React + Vite SPA. “Desktop/mobile/web across all devices” is represented by responsive behavior and device breakpoints in code, not separate native builds.
- Theme system supports 7 presets: `sand`, `muse`, `transparent`, `midnight`, `ocean`, `rose`, `graphite`.
- Existing visual identity: warm sand/light surfaces with teal accent by default, Plus Jakarta Sans typography, rounded cards/sheets/pills, mascot-led agent identity.

## Files
- `tokens.json` — machine-readable design tokens/themes.
- `design-tokens.md` — human-readable tokens, themes, typography, spacing, shape, motion.
- `layout-responsive.md` — shell, breakpoints, navigation, safe areas, responsive behavior.
- `components.md` — UI primitives and reusable patterns.
- `screens.md` — screen-by-screen inventory, states, and key interactions.
- `flows-and-states.md` — navigation, overlays/details, chat/cards, data/status states.
- `assets.md` — assets, icons, fonts, external/runtime UI.
