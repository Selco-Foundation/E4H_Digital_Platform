# Saura-eMitra — CSS Style Guide

Source of truth: the **"Saura-eMitra Style Guidelines"** (Figma / PDF export). This document turns
that spec into rules for sem-ui: the tokens in [`src/ui/globals.css`](../src/ui/globals.css)
(Tailwind v4 `@theme`), the shadcn components in `src/ui/components/ui/`, and the hand-rolled ones in
`src/ui/components/`.

The spec has nine sections: 01 Typography, 02 Colors, 03 Grid System, 04 Icons, 05 Buttons &
Selectors, 06 Spacing, 07 Input & Search, 08 Navigation, 09 UI Kits. Each has a section below.
Anything the spec doesn't state is listed in [Not in the spec](#not-in-the-spec--confirm-with-design)
rather than invented.

## Ground rules

- **Tokens only.** Never hardcode a hex value (`bg-[#134738]`) or use Tailwind's stock palettes
  (`amber-50`, `gray-500`, `red-600`…) in component code. Use the tokens below. If a value you need
  has no token, add one to `globals.css` first.
- **Prefer semantic tokens** (`bg-primary`, `text-foreground`, `border-input`, `text-muted-foreground`)
  over raw scale steps, so the dark theme and later palette tweaks follow automatically.
- `ink-*` and `brand-primary` are aliases kept so code copied from livelihood-ui still compiles.
  Don't use them in new code: use `neutral-*` / `primary-500` (or the semantic token).
- **Accessibility (WCAG) is part of the spec**, not an extra: focus rings, target sizes and text labels
  below are requirements.
- **Spec colors win over the spec's contrast rule.** Where a color the spec names fails its own contrast
  ratio (e.g. Warning_100 as text), use the spec color anyway. Don't substitute a darker or lighter
  shade to pass contrast.

## 01. Typography

- Typeface: **Poppins** for everything (`--font-sans`; `.font-poppins` also exists). Weights 300, 400,
  500 and 600 are loaded in `index.html`.
- **Line height must be at least 1.5× the font size.** Every token below already satisfies this.
- **Space after a paragraph: at least 140% of the font size.**
- Default text color is **Neutral_950** (`text-foreground`) on light surfaces.
- `body` defaults to **Body Text 6** (16/24 Regular).

### Headlines — all Semi Bold (600), letter spacing 0%

| Spec | Size / line height | Class |
|---|---|---|
| Title H1 | 64 / 96 | `text-h1` |
| Headline h2 | 48 / 72 | `text-h2` |
| Headline h3 | 40 / 60 | `text-h3` |
| Headline h4 | 36 / 54 | `text-h4` |
| Headline h5 | 32 / 48 | `text-h5` |
| Headline h6 | 24 / 36 | `text-h6` |
| Headline h7 | 20 / 30 | `text-h7` |

### Body text — letter spacing 0%

Only these size/weight pairs exist; don't invent others.

| Spec | Size / line height | Weight | Class |
|---|---|---|---|
| Body Text 1 | 32 / 48 | 400 Regular | `text-body-1` |
| Body Text 2 | 24 / 36 | 400 Regular | `text-body-2` |
| Body Text 3 | 20 / 30 | 400 Regular | `text-body-3` |
| Body Text 4 | 20 / 30 | 600 Semi Bold | `text-body-4` |
| Body Text 5 | 18 / 27 | 600 Semi Bold | `text-body-5` |
| Body Text 6 | 16 / 24 | 400 Regular | `text-body-6` |
| Body Text 7 | 16 / 24 | 500 Medium | `text-body-7` |
| Body Text 8 | 16 / 24 | 600 Semi Bold | `text-body-8` |
| Body Text 9 | 14 / 21 | 400 Regular | `text-body-9` |
| Body Text 10 | 14 / 21 | 500 Medium | `text-body-10` |
| Body Text 11 | 14 / 21 | 600 Semi Bold | `text-body-11` |
| Body Text 12 | 12 / 18 | 400 Regular | `text-body-12` |
| Body Text 13 | 12 / 18 | 500 Medium | `text-body-13` |

### Paragraph text (Pre-Title) — Light (300), left aligned, 140% paragraph height

| Size | Class |
|---|---|
| 24 | `text-pretitle-lg` |
| 20 | `text-pretitle-md` |
| 16 | `text-pretitle-sm` |

### Known pitfalls

- **`cn()` drops the custom size tokens.** `cn` uses plain `tailwind-merge`, which doesn't know
  `text-h*` / `text-body-*` / `text-pretitle-*` are font sizes. It treats them as colors, so
  `cn("text-body-8", "text-foreground")` silently removes `text-body-8`. This bites whenever you
  pass a `className` to a shadcn component. Until `src/ui/lib/utils.ts` registers these classes
  (`extendTailwindMerge` with a `font-size` class group), use the exact Tailwind equivalent on
  components that go through `cn`:

  | Token | Equivalent |
  |---|---|
  | `text-body-8` | `text-base leading-6 font-semibold` |
  | `text-body-9` | `text-sm leading-[21px]` |
  | `text-body-10` | `text-sm leading-[21px] font-medium` |
  | `text-body-11` | `text-sm leading-[21px] font-semibold` |
  | `text-body-12` | `text-xs leading-[18px]` |
  | `text-body-13` | `text-xs leading-[18px] font-medium` |
  | `text-h7` | `text-xl leading-[30px] font-semibold` |
  | `text-h6` | `text-2xl leading-9 font-semibold` |

- **`cn()` keeps shadcn's shadow next to the shadow tokens.** It reads `shadow-default` /
  `shadow-active` / `shadow-floating` as shadow colors, so `cn("shadow-lg", "shadow-floating")` keeps
  both and the result depends on CSS order. On components that go through `cn` (e.g. `DialogContent`),
  write `shadow-(--shadow-floating)` (same token, merged correctly) and `border-0` where the spec
  surface has no border.

- **Stock Tailwind sizes.** `globals.css` sets `text-xs` to 12/18, `text-sm` to 14/21, `text-lg` to
  18/27, `text-xl` to 20/30 and `text-2xl` to 24/36, matching the spec's pairs. `text-3xl` and larger
  stock sizes aren't in the spec; don't use them. In app code, prefer the tokens anyway.

## 02. Colors

### Brand primary — used for all interactive elements (buttons, links, inputs, focus)

| Step | Hex | Class | Contrast on white |
|---|---|---|---|
| 25 | `#F7FBFF` | `primary-25` | — |
| 50 | `#EEF6FE` | `primary-50` | — |
| 100 | `#D4E7F7` | `primary-100` | — |
| 200 | `#ABD0ED` | `primary-200` | — |
| 300 | `#7FB4DF` | `primary-300` | — |
| 400 | `#5099D1` | `primary-400` | — |
| **500 (brand)** | `#047BBD` | `primary-500` / `primary` | 4.59:1 (AA) |
| 600 | `#02669E` | `primary-600` | 6.18:1 |
| 700 | `#014F7C` | `primary-700` | 8.71:1 |
| 800 | `#01395B` | `primary-800` | 12.09:1 |
| 900 | `#00243C` | `primary-900` | 15.94:1 |
| 950 | `#001525` | `primary-950` | 18.52:1 |

### Neutrals (replace Tailwind's `neutral` palette)

| Step | Hex | Class | Typical use |
|---|---|---|---|
| 25 | `#FFFFFF` | `neutral-25` | surfaces |
| 50 | `#FAFAFA` | `neutral-50` | page background |
| 100 | `#F4F4F5` | `neutral-100` | `muted` fills |
| 200 | `#E4E4E7` | `neutral-200` | `border` (dividers) |
| 300 | `#D1D1D6` | `neutral-300` | `input` border, disabled buttons |
| 400 | `#A0A0AB` | `neutral-400` | placeholders, hint text |
| 500 | `#70707B` | `neutral-500` | |
| 600 | `#51525C` | `neutral-600` | secondary text (`muted-foreground`) |
| 700–900 | | `neutral-700`…`900` | |
| 950 | `#1C1C1C` | `neutral-950` / `foreground` | default text |

The spec lists 950 (`#1C1C1C`) as slightly lighter than 900 (`#1A1A1E`). It's kept verbatim.

### Backgrounds

- Page: **Neutral_50** `#FAFAFA` (`bg-page` / `bg-background`).
- Cards, popovers, dialogs, inputs: **Neutral_25** `#FFFFFF` (`bg-card` / `bg-popover`).

### System colors

| Spec | Hex | Class | Semantic token |
|---|---|---|---|
| Success_100 | `#079455` | `success-100` | `success-foreground` (text/icons on `bg-success`) |
| Warning_100 | `#F79009` | `warning-100` | `warning-foreground` (text/icons on `bg-warning`) |
| System Failure_100 | `#D92D20` | `failure-100` | `destructive` |

`bg-success` / `bg-warning` / `bg-info` are light tints of these colors for status surfaces. Pair each with
its `*-foreground` token, and use the `*-100` color for that status's border.

### Contrast (WCAG, from the spec)

The spec asks for **4.5:1 for small text** and **3:1 for large text (≥ 18px, or ≥ 14px bold)**. Use
it to choose *between* spec colors (e.g. `foreground` rather than `muted-foreground` for body text). It
never justifies a color outside the spec: see [Ground rules](#ground-rules).

### Shadows

| Spec | Value | Class |
|---|---|---|
| Default | x 0, y 1, blur 3, #000 20% | `shadow-default` (cards: `.sem-card`) |
| Active | x 0, y 3, blur 3, #000 20% | `shadow-active` |
| Floating | x 0, y 4, blur 20, #000 10% | `shadow-floating` (dialogs, popovers, toasts) |

### Gradients

| Spec | Class |
|---|---|
| Linear, top → bottom: `#EDF5FB` → `#4084B5` → `#047BBD` | `bg-gradient-brand` |
| Linear, left → right: `#FFFFFF` → `#ADCCE5`, stroke `#EDF5FB` | `bg-gradient-mist` |
| Not in the spec (home raise-ticket banner design): left → right `#1272A8` → `#014F7C` | `bg-gradient-banner` |

## 03. Grid system

| Breakpoint | Columns | Gutter | Margin | Content width |
|---|---|---|---|---|
| Mobile 375 | 4 | 16px | 16px | 343px |
| Tablet 768 | 6 | 32px | 32px | 704px |
| Desktop 1280 | 12 | 32px | 32px | 1216px |

Use `.sem-grid` for page-level layout. Within a card, form fields sit in a 1-column grid on mobile and
2 columns from `sm` up (`grid grid-cols-1 gap-4 sm:grid-cols-2`).

## 04. Icons

- Principles: clarity, alignment, brevity, consistency, ease of use.
- **One icon set, registered once.** Every icon lives in
  [`src/ui/components/icons.tsx`](../src/ui/components/icons.tsx), wrapped from lucide (shadcn's icon
  set) and exported with an `Icon` suffix. Screens use only these instances:

  ```tsx
  import { LockIcon, type IconComponent } from "@/ui";   // inside src/ui/components: from "./icons"

  <LockIcon className="size-5" aria-hidden="true" />
  ```

  Never import from `lucide-react` in app code. The one exception is shadcn/reui CLI output in
  `src/ui/components/ui/` and `src/ui/components/reui/`, which stays untouched so it can be
  regenerated. Draw no custom inline `<svg>` icons either (`ImHeaderIcon` in `ComplaintLinks.tsx` is
  the remaining one).
- **Adding an icon:** import it in `icons.tsx` as `Lucide<Name>` and add
  `export const <Name>Icon = defineIcon(Lucide<Name>, "<Name>Icon")`, keeping the list alphabetical.
- **Default: 20px, Neutral_950.** `defineIcon` sets 20px. Color is `currentColor`, which resolves to
  Neutral_950 from the body text. Allowed sizes: 16 / 20 / 24px (`size-4` / `size-5` / `size-6`); a
  `size-*` class overrides the default. Containers like `Button` and the sidebar menu size their icons
  themselves (16px).
- For a prop that takes an icon, type it `IconComponent` (e.g. `icon: IconComponent`).
- **Interactive icons need a 24×24px target at least** (WCAG 2.5.8), with spacing if the glyph is smaller.
- **Pair every icon with a text label.** Decorative icons next to text get `aria-hidden="true"`. An
  icon-only control needs an `aria-label` and, where sighted users need it, a tooltip.
- Minimum logo size: 24–44px high.

## 05. Buttons & selectors

All buttons go through `Button` (`src/ui/components/ui/button.tsx`). Its variants and sizes are the spec's.

### Functions → variants

| Spec | `variant` | Look |
|---|---|---|
| Primary | `default` | `primary-500` fill, white label |
| Secondary | `outline` | 1px `primary-500` stroke, white fill, primary label |
| Tertiary | `link` | primary label, no fill/stroke, underline on hover |
| Split | `SplitButton` (`src/ui/components/split-button.tsx`) | primary or secondary |

Every variant has the spec's states: enabled, hover (`primary-700` / `primary-400`), pressed
(`primary-800` / `primary-700`), disabled (`neutral-300`), and processing. Processing means disabled
with a progress label (e.g. "Submitting…") or a spinner icon.

`destructive`, `secondary` and `ghost` aren't in the spec. Don't use them in new screens without a
design decision.

### Sizes

| Spec | `size` | Height | Radius | Horizontal padding |
|---|---|---|---|---|
| Small | `sm` | 32px | 6px | 12px |
| Medium | `lg` | 40px | 8px | 16px |
| Large (spec default; label 18px) | `default` | 44px | 10px | 24px |

The default size is "Large" because that's the spec's main button; `size="lg"` is the spec's
*Medium*. An icon inside a button sits 8px from the label.

### Button accessibility (WCAG)

- Target size of at least 24×24px (2.5.8).
- A visible focus indicator on keyboard focus (2.4.11). `Button` ships `focus-visible:ring-[3px]`; don't
  remove it.
- A descriptive text label (2.4.6), and **the same label for the same action everywhere** (3.2.4),
  e.g. always "Cancel", never "Close" in one place and "Cancel" in another for the same action.
- Never identify a button by color or shape alone.

### Controls

| Spec | Component |
|---|---|
| Checkbox (unselected / selected / intermediate / disabled, success / warning / error) | `Checkbox` |
| Radio | `.sem-radio` |
| Switch (active / inactive / disabled) | `Switch` |
| Tags, Chips (success, warning, failed, inactive…) | `Badge`, `.sem-sla-badge*` |

## 06. Spacing

- **8pt linear scale** for elements, **4pt** for icons and small text blocks. Line heights sit on a 4pt
  baseline grid.
- Allowed steps: **4, 8, 12, 16, 24, 32, 40, 80px**, i.e. Tailwind `1, 2, 3, 4, 6, 8, 10, 20`.
  Don't use `5`, `7`, `9` or arbitrary `[13px]` values for spacing.
- Spec examples: headline → paragraph **24px**, paragraph → button **40px**, outer padding **40px**.
- Build vertical stacks with `flex flex-col gap-*`, not margins on each child.

## 07. Input & search

States: **Default, Selected (focused), Filled, Disabled, Error**, for both input fields and the search bar.

- **Visible label above the field**, never only a placeholder. Mark required fields with a red
  `*` (`<span className="text-destructive">*</span>`).
- **Error text sits right below its field** (`FormMessage`), in `text-destructive`, and the field gets
  `aria-invalid` (react-hook-form's `FormControl` does this).
- **Visible focus indicator**, and every field reachable by keyboard. `Input` shows focus by turning
  its border Primary_500 (`focus-visible:border-ring`), with no outer ring.
- **Input assistance:** set `autoComplete` (`tel-national`, `email`, `current-password`…) and validate
  in real time.
- **Placeholder is supplementary only**: put nothing in it the user needs once they start typing.
  `Input` colours it Neutral_300 (the spec's input field); search bars use Neutral_400
  (`placeholder:text-neutral-400`). Don't override the placeholder colour on form fields.
- States, all built into `Input` (don't restyle them per screen):

  | Spec state | Look |
  |---|---|
  | Default | white (`bg-neutral-25`), 1px `border-input` (Neutral_300), 4px radius, placeholder Neutral_300 |
  | Selected | 1px Primary_500 border (`border-ring`), no outer ring |
  | Filled | text Neutral_950 (`text-neutral-950`), also when the browser autofills it |
  | Disabled | still white with a Neutral_300 border; text, placeholder and the `FormLabel` go Neutral_400 (the red `*` stays red). No opacity fade. |
  | Error | 2px Failure_100 border (`border-2 border-destructive`); the `FormLabel` stays Neutral_950 |
- Fields: `Input` (or `PasswordFormField` for passwords) inside `Form` / `FormField`. Prefixes such as
  `+91` sit inside the field at `left-3`, with the input padded to `pl-11`.

## 08. Navigation

| Spec | Component |
|---|---|
| Tabs (primary, secondary) | `Tabs` |
| Toast (title + description) | `toast` from `@/ui` (sonner). `success` / `error` / `warning` / info |
| Alert (inline notice, e.g. the Out of Warranty notice) | No shared component yet. Build from tokens: `border-warning-100 bg-warning text-warning-foreground` (or the `info` / `success` equivalents), never Tailwind's `amber-*` etc. |
| Pagination (Previous 1 2 3 Next; default / pressed) | `Pagination` (`src/ui/components/pagination.tsx`) |
| Navigation buttons | `Button` |
| Breadcrumbs (`Page / Page`) | `Breadcrumbs` (`src/ui/components/breadcrumbs.tsx`) |
| Navigation bar (Overview, Inbox, Help Section, user, Log out) | `AppShell` sidebar (`bg-sidebar`) |

## 09. UI kits

| Spec | Component |
|---|---|
| Table | `DataTable` / `Table` |
| Dropdown (with search) | `SearchableSelect`, `MultiSelect`, `Select` |
| Filter | module filter panels built from the above, plus `.sem-filter-select` |
| Tooltip | `Tooltip` |
| Slider | no component yet. Add via `pnpm ui:add slider` (ask first). |
| Stepper ("Step 1 of 4 … 25%") | `Stepper` (`src/ui/components/reui/stepper.tsx`) |
| Timeline | module components (e.g. `ComplaintTimelineSection`) |
| Modal (title, body, centered action) | `Dialog` for forms and info; `AlertDialog` for confirming an irreversible action. Surface: `bg-card rounded-xl shadow-floating`. |
| Accordion | `Accordion` |

## Not in the spec — confirm with design

- **Input border color**: the export doesn't state it. `--input` is Neutral_300.
- **Navigation bar fill**: assumed brand blue `#047BBD` with white text.
- **Banner gradient** (`bg-gradient-banner`, `#1272A8` → Primary_700): taken from the home banner
  design; the spec's two gradients don't cover it.
- **Dark theme**: the spec defines none. `.dark` in `globals.css` is a placeholder.
- **Tinted surfaces** for info/warning/success tiles (`--info`, `--warning`, `--success`) are derived
  tints, not spec colors.
- **Modal backdrop** (dim vs. blur), toast/alert colors per type, and button label size for Small/Medium
  aren't stated in the export.

## Where sem-ui doesn't follow this guide yet

Found on 2026-12-04. Fix as screens are touched, or as a dedicated cleanup:

- `src/ui/lib/utils.ts`: `cn` drops the size tokens (see [Known pitfalls](#known-pitfalls)).
- `ink-*` aliases are still used in copied livelihood-ui code. They have the same values as `neutral-*`,
  so this is naming only.
- Dialog backdrops use `bg-black/50` (shadcn) or `bg-black/20` + blur (hand-rolled dialogs). The spec
  doesn't define a backdrop.
