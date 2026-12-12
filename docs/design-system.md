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
2. Content from patterns: `FeatureTile` for a highlighted way in (with `shapes`, the app's signature instead of illustrations), `SectionCard` with `ListRow`/`ListRowLink`/`ListRowButton` for lists and menus (one row per child, read out as a list; a plain icon or `initials` in front, no icon circles), `Section` for a titled part, `ChoiceGroup` + `ChoiceCard` for one answer out of a few, shadcn `Field` + `Input`/`Textarea` for text.
3. The main action in `BottomActions` as `<Button size="lg">`. At most one per screen. It comes after the content, not pinned, so it never covers a focused field.
4. Handle loading (nothing or a skeleton, no spinner for short loads), empty results (`EmptyState` or `SectionCard empty="…"`) and errors (`StatusBanner tone="reach"` with a retry). Show `StatusBanner tone="ok"` only when the result itself doesn't make success clear.
5. No pattern fits? Extend one or add one in `components/patterns/` and show it on `/dev/patterns`. Don't style it inside the feature.

## Keep it simple

- Start with what the person came to do. Leave out extra stats, summaries and suggestions unless they help with that task.
- Give one action priority. Cut subtitles, hints and confirmations that repeat what is already visible.
- Group related items with spacing or a shared list. Avoid nested cards and a separate card for every row.
- Use icons to help people recognise an action or item. Reserve badges for status that changes what someone needs to do.
- Use `FeatureTile` when one destination deserves more attention than its neighbours. Give equally important destinations equal weight.

## Rules

Checked by `vp run frontend#check:ui` (part of `vp run ready`), outside `components/ui/`:

- Text sizes: Tailwind's, only these six. `text-3xl` splash, `text-2xl` page title, `text-lg` section heading and tile title, `text-base` running text and row titles, `text-sm` details, `text-xs` meta. Weights: `font-normal`, `font-medium`, `font-semibold`. Titles (page, tile, empty state) are `font-heading font-semibold`: Geist set tighter. The patterns set it.
- No Tailwind palette colours (`green-600`, …).
- Nothing rounder than `rounded-xl`.
- No arbitrary values for colour, type, space, size or radius (`p-[13px]`, `bg-[#fff]`). Allowed: `env()`, `var()`, viewport units like `90dvh`. A real exception ends its line with `ui-check-ignore: <reason>`.

Not checked, but expected:

- Colours only from the theme: `primary`, `secondary`, `muted`, `card`, `destructive`, `status-ok|watch|reach`, `topic-1..4`, `ochre` (shapes only).
- Radius by role: surfaces that hold content (tiles, cards, banners, choice cards) `rounded-xl`, controls (buttons, inputs, selects) `rounded-lg`, pills and circles `rounded-full`. Patterns and `components/ui/` set it.
- No overriding a primitive's look from a feature (`<Button className="h-12 text-base">`). If it is wrong everywhere, change it in `components/ui/` or the theme. Placement (`self-start`, `-ml-3`) is fine.
- Tap targets 48px: buttons (default and `lg`), inputs, selects and rows have it built in. `size="sm"` and the icon sizes are smaller, only for secondary actions inside a row, banner or field.
- Works in dark mode: look at it once.

## Look and voice

Calm, warm and grounded, for adults after a hard shift. Not playful, not clinical.

- Moss green as the brand colour on chalk. Ochre only inside `Shapes`, red only for emergency (`<Button variant="emergency">`) and errors.
- Decoration is `Shapes`, nothing else: no illustrations, emoji, gradients or icons in coloured circles (the one exception: the icon of an `EmptyState`, until the AI avatar replaces it). New shapes go into `components/patterns/shapes.tsx`.
- Texts in German, informal ("du"), short. Talk like a calm colleague, not a clinic or an ad: no exclamation marks, no superlatives. Errors say what happened and what to do next.

## Checking your screen

For visible changes, capture the same screen and state at 390px wide in light and dark mode. Use sample data and hide dev tools. Inspect both screenshots alongside `/dev/patterns` and neighbouring screens.

Attach the pair to the PR description. Show the state you changed, such as a failed save or an empty list. If your agent can't upload images, paste or drag the files into the PR editor. Keep screenshots out of Git.
