# Module 1 — Foundation (implementation notes)

## Goal

Establish the visual and technical foundation before adding persistence, authentication or external APIs.

## Files by responsibility

- `src/app/App.tsx`: the route map. Future feature routes have deliberate placeholders instead of broken links.
- `src/layouts/AppShell.tsx`: shared page frame.
- `src/components/Navbar.tsx`: sticky desktop navigation, responsive menu and local campus selector.
- `src/components/FoodPreviewRail.tsx`: horizontal inspiration content, reduced-motion-aware card movement.
- `src/components/DishCard.tsx`: shared food-card presentation.
- `src/components/MealPeriodCard.tsx`: meal-period discovery shortcut.
- `src/pages/HomePage.tsx`: hero, search, filters, inspiration rail, demo food, AI preview and Local Gems CTA.
- `src/data/food.ts`: demo data. No order metrics or live availability are asserted.
- `src/lib/discovery.ts`: deterministic search/filter function, covered by unit tests.
- `src/styles/globals.css`: tokens, component styling, responsive breakpoints and reduced-motion fallback.

## Interactions to test manually

1. Change the campus dropdown, refresh the page and confirm the selected value persists.
2. Enter `momos` in the hero search and press Enter. Only matching sample dish cards should remain. Try `Dosa under ₹100`, `Veg lunch` and `Late-night bites` too.
3. Click `Vegetarian`, `Under ₹100`, `South Indian` and `Snacks` to filter the grid.
4. Select a food-inspiration card. The matching sample dish should be searched and the discovery grid should scroll into view.
5. Click meal-period cards and confirm the grid updates to relevant sample items.
6. Open the mobile menu at a narrow viewport, follow a route, and confirm the menu closes. Confirm the fixed bottom navigation also switches routes.
7. Turn on the operating system's reduced-motion setting and confirm non-essential motion is suppressed.
8. Visit a future route such as `/ai`. It should explain which module will implement it and provide a working return link.

## Module acceptance criteria

- The landing page renders at desktop, tablet and mobile widths.
- Search, filters, campus selection and navigation work without a backend.
- Demo content is clearly labelled; no fake campus order counts are shown.
- The page uses semantic headings, labelled controls, keyboard-visible focus and reduced-motion support.
- `npm run typecheck`, `npm test` and `npm run build` pass in an environment where dependencies are installed.
