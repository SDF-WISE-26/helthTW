# Design system

How screens are built so the app looks and behaves as one. For people and agents. Decision: [`2026-12-03-design-system.md`](decisions/2026-12-03-design-system.md).

## Layers

| Layer      | Where                                         | Who changes it                       |
| ---------- | --------------------------------------------- | ------------------------------------ |
| Theme      | `apps/frontend/src/index.css` (CSS variables) | Only with a PR that says why         |
| Primitives | `components/ui/` (shadcn, stock)              | Rarely, and then for the whole app   |
| Patterns   | `components/patterns/`                        | Extend when a screen needs something |
| Screens    | `features/<area>/`, `routes/`                 | Everyone, from the layers above      |

All of it on one page: `/dev/patterns` (only in `vp dev`), light and dark via the settings.

## Building a screen

1. `PageHeader` with the title, left-aligned. One per screen.
2. Content from patterns: `FeatureTile` for a highlighted way in (with `shapes`, the app's signature instead of illustrations), `SectionCard` with `ListRow`/`ListRowLink`/`ListRowButton` for lists and menus (a plain icon or `initials` in front, no icon circles), `Section` for a titled part, `ChoiceGroup` + `ChoiceCard` for one answer out of a few, shadcn `Field` + `Input`/`Textarea` for text.
3. The main action in `BottomActions` as `<Button size="lg">`. At most one per screen.
4. Every screen that loads or lists data shows its states: loading (nothing or a skeleton, no spinner for short loads), empty (`EmptyState`, in a card `CardNote`), error (`StatusBanner tone="reach"` with a retry), success (`StatusBanner tone="ok"`).
5. No pattern fits? Extend one or add one in `components/patterns/` and show it on `/dev/patterns`. Don't style it inside the feature.

## Rules (checked by `vp run frontend#check:ui`, part of `vp run ready`)

- Text sizes: Tailwind's, only these six. `text-3xl` splash and welcome, `text-2xl` page title, `text-lg` section heading and tile title, `text-base` running text and row titles, `text-sm` details, `text-xs` meta. Weights: `font-normal`, `font-medium`, `font-semibold`. Titles (page, tile, empty state) are `font-heading font-semibold`: Geist set tighter. The patterns set it.
- Colours only from the theme: `primary`, `secondary`, `muted`, `card`, `destructive`, `status-ok|watch|reach`, `topic-1..4`, `ochre` (shapes only). No Tailwind palette (`green-600`, …).
- Radius by role: surfaces that hold content (tiles, cards, banners, choice cards) `rounded-xl`, controls (buttons, inputs, selects) `rounded-lg`, pills and circles `rounded-full`. Nothing rounder than `xl`. Patterns and `components/ui/` set it.
- No arbitrary values for colour, type, space, size or radius (`p-[13px]`, `bg-[#fff]`). Allowed: `env()`, `var()`, viewport units like `90dvh`. A real exception ends its line with `ui-check-ignore: <reason>`.
- No overriding a primitive's look from a feature (`<Button className="h-12 text-base">`). If it is wrong everywhere, change it in `components/ui/` or the theme.

Not checked, but expected:

- Tap targets at least 48px (`h-12`, `min-h-12`). Rows and buttons have this built in.
- Works in dark mode: look at it once.

## Look and voice

Calm, warm and grounded, for adults after a hard shift. Not playful, not clinical.

- Moss green as the brand colour on chalk. Ochre only inside `Shapes`, red only for emergency and errors.
- Decoration is `Shapes`, nothing else: no illustrations, emoji, gradients or icons in coloured circles (the one exception: the icon of an `EmptyState`, until the AI avatar replaces it). New shapes go into `components/patterns/shapes.tsx`.
- Few elements per screen, lots of space. One main action.
- Texts in German, informal ("du"), short. Talk like a calm colleague, not a clinic or an ad: no exclamation marks, no superlatives. Errors say what happened and what to do next.

## Checking your screen

Look at it before the PR, at 390px wide (phone), light and dark. Compare with `/dev/patterns` and the screens next to it. Agents take screenshots of it and look at them, not only the code.
