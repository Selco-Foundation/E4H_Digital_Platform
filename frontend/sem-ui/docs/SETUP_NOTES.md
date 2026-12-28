# sem-ui — setup notes (handoff)

Temporary handoff notes from the session that scaffolded this app. Read this,
then `AGENTS.md`. Delete this file once the items under "Next steps" are done
or tracked somewhere else.

## What sem-ui is

The new Saura-eMitra (SEM / E4H) employee UI. It replaces the DIGIT
`micro-ui` app gradually: both live side by side under `frontend/`, and
`micro-ui` gets removed once sem-ui covers its screens.

- **Stack and structure:** copied as-is from `livelihood-ui` in the
  Selco-Livelihood repo (`~/Selco-Livelihood/frontend/livelihood-ui`): Vite +
  React 19, TanStack Router/Query, Zustand, Tailwind v4, shadcn/ui, pnpm.
  Same module pattern (`createXModule`), same `@/ui` / `@/shared` /
  `@/modules/*` boundaries.
- **Styling:** the Saura-eMitra style guide (`~/Downloads/Style Guidelines (1).pdf`).
- **Backend:** the same DIGIT services as `micro-ui`, so `src/shared/api`
  (auth, MDMS, localization, HRMS, boundary, filestore) should carry over.

## Done so far

All of it is uncommitted, on branch `feature/sem-ui-setup` (cut from `develop`).

1. Copied livelihood-ui into `frontend/sem-ui/`, leaving out `node_modules`,
   `dist`, `coverage` and `.git`.
2. Replaced `src/ui/globals.css` with a Saura-eMitra version (details below).
3. Renamed the shared CSS classes `livelihood-{card,filter-select,radio,sla-badge*}`
   to `sem-*` everywhere in `src/`, tests included.
4. Set `package.json` `name` to `sem-ui` and the `index.html` `<title>` to
   `Saura-eMitra`. Poppins weights 300/400/500/600 were already loaded.

**Livelihood code still in here:** the `amc`, `eu`, `im`, `ir`, `org` and
`pm` modules, `AGENTS.md`, `docs/CSS_STYLE_GUIDE.md` (the SELCO green guide,
now outdated), `Jenkinsfile`, `docker/`, the tenant, the logo and the login
carousel.

**Unrelated changes on this branch's working tree:** the repo already had
modified `backend/**/.classpath` and `.factorypath` files and untracked
`.idea/` and `yarn.lock` files when the branch was cut. Don't include them in
sem-ui commits.

## globals.css: how it maps to the style guide

| Style guide | Tokens / utilities |
|---|---|
| Typography: H1–H7, Body Text 1–13, Pre-Title 24/20/16 | `text-h1`…`text-h7`, `text-body-1`…`text-body-13`, `text-pretitle-lg/md/sm`. Each one sets size, line height and weight. `body` defaults to `text-body-6`. |
| Primary 25–950 (brand = 500, `#047BBD`) | `primary-25`…`primary-950`; shadcn `--primary` = `#047BBD` |
| Neutral 25–950 | `neutral-25`…`neutral-950` (replaces Tailwind's neutral palette). The spec lists 950 `#1C1C1C` as lighter than 900 `#1A1A1E`; kept verbatim. |
| Backgrounds | page = Neutral_50, cards/popovers = Neutral_25 |
| System colors | `success-100`, `warning-100`, `failure-100`; `--destructive` = `#D92D20` |
| Shadows: Default / Active / Floating | `shadow-default`, `shadow-active`, `shadow-floating` |
| Gradients | `bg-gradient-brand` (top → bottom), `bg-gradient-mist` (left → right, with the `#EDF5FB` stroke) |
| Grid: 4/6/12 columns at 375/768/1280 | `.sem-grid` |
| Button corner radius 6/8/10px | `rounded-md` / `rounded-lg` / `rounded-xl` |
| Spacing: 4/8pt | Tailwind's default spacing scale already matches |
| Icons: shadcn icons, 20px, Neutral_950 | lucide `size={20}`; color follows the text color |

`ink-*` and `brand-primary` remain as aliases so code copied from
livelihood-ui still compiles. Use `neutral-*` / `primary-500` in new code.

**Not in the style guide, so these are guesses. Confirm with design:**
- Sidebar / navigation bar fill: brand blue `#047BBD` with white text.
- The whole `.dark` theme.
- Warning text `#B54708` instead of `#F79009`, because `#F79009` fails the
  guide's own 4.5:1 contrast rule on a light background.
- The light tint backgrounds for info/warning/success tiles.

## Verification state

- `pnpm typecheck`: passes.
- `vite build` (with `VITE_CONTEXT_PATH=sem-ui`): passes.
- `pnpm test`: 2393 pass, 3 fail.
  - **Node version:** use Node 24 (`.nvmrc`). On Node 25+ the built-in
    `localStorage` hides jsdom's and about 226 test files fail at import.
    Workaround on Node 26: `NODE_OPTIONS="--no-experimental-webstorage" pnpm test`.
    The system default `node` on this machine is v14; Node 26 is at
    `~/.nvm/versions/node/v26.13.0`. pnpm runs through `corepack pnpm`.
  - **The 3 failures** (`src/shared/env.test.ts`, `src/shared/i18n/provider.test.tsx`)
    expect `VITE_STATE_LEVEL_TENANT_ID=livelihood`, which nothing sets on this
    machine. Update them when sem-ui's tenant is set (next steps, item 2).

## Next steps

1. Remove the livelihood feature modules (`amc`, `eu`, `im`, `ir`, `org`, `pm`)
   and their entries in `src/modules.ts`, keeping `core`. Then delete
   whatever in `src/ui/components/` only those modules used (e.g.
   `activity-review/`), and remove their `rainmaker-*` localization module codes.
2. Configure for SEM: tenant (`VITE_STATE_LEVEL_TENANT_ID` and the tests
   above), `VITE_CONTEXT_PATH` (e.g. `sem-ui`), logo and favicon in `public/`,
   login carousel content, and the restyled AppShell sidebar.
3. Docs: replace `docs/CSS_STYLE_GUIDE.md` with the Saura-eMitra guide (the
   table above is a starting point). Rewrite `AGENTS.md` for sem-ui: module
   list, localization module codes, and the env var for the localization
   staging repo. Add sem-ui to the app list in `frontend/AGENTS.md`.
4. Deployment: `Jenkinsfile`, the `docker/nginx.conf` base path, a CI job and
   an ingress route. Agree these with whoever owns E4H deployments.
5. Commit as separate logical commits, using `type: description` prefixes
   (`feature:`, not `feat:`). For example: scaffold → strip modules → SEM
   config. Then open a PR into `develop`.
