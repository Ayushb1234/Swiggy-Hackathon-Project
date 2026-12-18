# CampusLoop — Module 1: Foundation

CampusLoop is a campus food-discovery and community-intelligence product. This restarted repository begins with **Module 1 only**: the product foundation, visual system, responsive navigation, landing page, food-inspiration rail and working local discovery interactions.

> **Scope boundary:** Module 1 is a frontend-only demo. Food cards and prices are illustrative sample content, not live campus rankings, confirmed restaurant offers or Swiggy data. Authentication, database, AI chat, Swiggy connection and campus analytics are intentionally reserved for later modules.

## What Module 1 includes

- React 18 + Vite + TypeScript
- Tailwind CSS setup and a reusable shadcn-style Button primitive (CVA + `cn` utility)
- Responsive sticky navbar, collapsible mobile menu and fixed mobile bottom navigation
- Campus selector persisted in browser local storage
- Premium food-led landing page and responsive visual layout
- Food-inspiration preview rail with reduced-motion support
- Local food search and cuisine / vegetarian / budget filters
- Sample food cards and meal-period discovery shortcuts
- AI assistant preview and Local Gems call-to-action
- Placeholder routes for future modules, so navigation never lands on a broken page
- Vitest unit tests for the discovery filter
- Accessibility basics: labels, keyboard focus styles, semantic landmarks and reduced motion

## Requirements

- Node.js 20+ (Node 22 recommended)
- npm 10+
- Internet access for the initial package install and remote Unsplash / Google Fonts assets

## Start in VS Code

```bash
# 1. Open this folder in VS Code
cd campusloop-module-1

# 2. Install packages
npm install

# 3. Start the development server
npm run dev
```

Open **http://localhost:5173**.

## Quality checks

```bash
npm run typecheck
npm test
npm run build
```

## Repository structure

```text
campusloop-module-1/
├── public/
├── public/
│   └── campusloop-mark.svg
├── src/
│   ├── app/                 # Router and app entry
│   ├── components/          # Navbar, bottom nav, food cards, sections, footer
│   │   └── ui/              # shadcn-style reusable primitives
│   ├── data/                # Clearly labelled illustrative food data
│   ├── layouts/             # Shared page shell
│   ├── lib/                 # Search/filter logic and class utility
│   ├── pages/               # Landing page and future-module placeholder
│   ├── styles/              # Global design system and responsive styles
│   └── main.tsx
├── docs/
│   └── MODULE-1.md
├── components.json         # shadcn/ui CLI configuration
├── index.html
├── package.json
├── tailwind.config.js
├── postcss.config.js
├── tsconfig.json
└── vite.config.ts
```

## Module 1 architecture

`App` owns route definitions. `AppShell` provides the shared navbar and footer. `HomePage` composes feature sections and owns the search/filter state. `FoodPreviewRail`, `DishCard`, `MealPeriodCard` and `SectionHeading` are reusable UI components. `src/data/food.ts` is the temporary demo-data source; `src/lib/discovery.ts` contains pure filtering logic so Module 3 can later replace sample data with API data without rewriting the UI components.

The campus selector currently saves the chosen campus locally. It does not claim that the selection is verified or connected to a university directory.

## Routes in this module

| Route | Current behaviour |
|---|---|
| `/` | Working CampusLoop landing / discover page |
| `/trending` | Module 3 placeholder |
| `/ai` | Module 5 placeholder |
| `/gems` | Module 6 placeholder |
| `/insights` | Module 7 placeholder |
| `/login`, `/register` | Module 2 placeholder |
| `/integrations/swiggy` | Module 4 placeholder |

## Build order after Module 1

1. **Module 2 — Student Platform:** backend setup, MongoDB, registration/login, student profile, preferences and protected dashboard.
2. **Module 3 — Food Discovery:** connect the current food UI to API-backed dishes/restaurants and build trending / meal-period pages.
3. **Module 4 — Swiggy MCP:** implement only approved OAuth and provider capabilities, on the backend.
4. **Module 5 — CampusLoop AI:** chat UI, server-side model calls and grounded food recommendations.
5. **Module 6 — Local Gems:** restaurant submissions, support votes and moderation.
6. **Module 7 — Campus Intelligence:** consented activity collection and privacy-preserving insights.
7. **Module 8 — Quality & Deployment:** end-to-end tests, security review, performance and deployment.

## Notes

- Do not put API keys, OAuth tokens or other secrets in `VITE_*` variables. Live integrations will be server-side when their modules are implemented.
- The current hero and food images are remote image assets. For production, replace them with approved/licensed local assets and configure image optimization/CDN delivery.
- The `mail` / social links in the footer are placeholders and should be changed to official project links before launch.
