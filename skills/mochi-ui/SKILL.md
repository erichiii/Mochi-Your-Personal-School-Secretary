---
name: mochi-ui
description: >
  Design system for Mochi: the pink pixel-mascot look, colour tokens, typography, and the shared
  page, button, chip, field and label primitives. Read this before building or restyling any
  UI component, page layout or visual element.
---

# Mochi UI & Design System

Tokens and primitives live in `mochi/src/index.css`. Shared React pieces live in
`mochi/src/shared/components/`. Use them before writing new styles.

## Structure

Four pages (Today, Notes, Study, Tasks), plus Add (Ctrl/⌘ K) and Settings. Don't add a page
for something that fits inside one of them.
- **Today:** the dashboard (tasks due this week, today's classes, study, month calendar with imported calendars, activity tracker). Its Week view holds the timetable.
- **Study:** decks (flashcards and quiz) and upcoming exams. The to-do panel sits beside the player.
- **Tasks:** Microsoft To Do-style lists, including "Let Mochi arrange".
- **Subjects** are the one shared idea for "a class". A subject is also a list in Tasks.

## Keep it simple

The student should never feel overwhelmed. Before adding UI, ask whether it is needed right now.
- One primary action per screen. Put secondary actions behind a ⋯ menu.
- No badges, levels, percentages or counters unless the student acts on them.
- No keyboard-hint lines under content. Put shortcuts in `title` tooltips.
- Show controls only once they matter. For example, the quiz filters appear after the first answer.
- Calm screens (Today, Study, Tasks): white rows, 1px `--mochi-line` borders, pink only for accents.

## Personality (keep it)

- Hot-pink sidebar, soft pink pages, pixel-art cat mascots (`src/assets/mascots/`) on headers and the loading state.
- Celebration GIFs (`public/yipee/`) when a task is completed.
- Friendly, plain copy ("All done for today."). Never corporate, never all caps.

## Typography

- One family: **Fredoka** (`--font-display` = `--font-body`), self-hosted in `src/assets/fonts/`.
- Page titles: `.mochi-page-title` (balanced wrapping and long-word breaking are built in).
- Small field and group headings: `.mochi-label` (sentence case, 0.8rem, bold, `--mochi-text-soft`).
  Do not use `uppercase tracking-wider` micro-labels.
- Loading and progress copy ends with "…", not "...".

## Colour tokens

Always use variables. Every token has a dark-mode value under `[data-theme="dark"]`.

| Token | Use |
|---|---|
| `--mochi-page` | Page background behind panels |
| `--mochi-surface` | Panels, cards, fields |
| `--mochi-tint` | Quiet fills: table headers, empty states, selected rows |
| `--mochi-hover` | Hover fill |
| `--mochi-cream` | App shell only (strong pink) |
| `--mochi-border` | Panel borders |
| `--mochi-text` / `-soft` / `-muted` | Text: primary / secondary / placeholder only |
| `--mochi-pink-dark` | Primary actions, selected state, accents |
| `--mochi-pink-mid` / `--mochi-pink` | Secondary borders / soft fills |
| `--mochi-danger` / `--mochi-warning` / `--mochi-success` | State colours, text-safe (≥4.5:1). For fills use `color-mix(in srgb, var(--mochi-danger) 10%, transparent)` |
| `--mochi-focus` | Keyboard focus ring (set globally; don't override) |

Do not hardcode hex colours in components. If a colour is missing, add a token in both themes.

## Page layout

```jsx
import PageHeader from '../../shared/components/PageHeader'

<main className="mochi-page">
  <div className="mochi-page__inner">
    <PageHeader
      title="To-do"
      mascot={mochiTodo}           // or icon={BookOpenCheck} when there's no mascot art
      mascotAlt="Mochi ready to help with tasks"
      subtitle={…}                 // optional line under the title
      actions={<button className="mochi-btn mochi-btn--primary">…</button>}
    />
    …sections…
  </div>
</main>
```

Full-bleed screens (Schedule board, the Notes editor) keep their own layout but still use
`PageHeader` and `--mochi-page`.

## Primitives

| Need | Use |
|---|---|
| Button or link that acts like one | `mochi-btn` + `mochi-btn--primary` / `--secondary` / `--ghost` / `--danger`, optional `mochi-btn--sm` |
| Switch between views (tabs inside a page) | `<div className="mochi-segmented" role="tablist">` with `<button role="tab" aria-selected>` children |
| Toggle filter | `<button className="mochi-chip" aria-pressed>` |
| Text input, select or textarea | `className="mochi-field"`; size tweaks go inline |
| Field or group heading | `className="mochi-label"` |
| Panel | `.mochi-panel` |
| Loading | `<LoadingMochi label="Opening your notes…" />` |
| Small status pill ("Exam", "Next") | `<span className="mochi-badge">` |
| Confirm a delete | `<ConfirmModal … />` (focuses Cancel; Escape closes) |
| Delete without asking first | Delete, then `showToast('Deleted "X"', restoreFn)` from the store; `Toast` shows it with Undo |
| Confirm something happened | `showToast('Added "X" to To-do')` (no undo function, no Undo button) |
| A row in a list (Today, Study, Tasks) | `.study-row` / `.task-row` / `.topic-row` inside `.study-list` or `.task-list`: white, 1px `--mochi-line` border |
| A ⋯ options menu | `.menu` positioned under a `.quiz-icon-btn` |
| A quiet bordered box | `.calm-panel` |
| Pick one of a few big options | `<button role="radio" aria-checked className="kind-option">` inside a `role="radiogroup"` |
| Multiple-choice question | `.quiz-card` with `.quiz-option` buttons (`data-state: correct / wrong / faded`) and `.quiz-option__letter` |
| Flashcard | `<FlipCard>` from `features/study/components/StudyBits` (`.flashcard`), with `.flashcard-rate` ✗ / ✓ buttons |
| Hover colour on a row or icon button | `mochi-hover-fill`, `mochi-hover-text`, `mochi-hover-danger`, `mochi-hover-dim`, `mochi-hover-border` (set `--hover-border` inline) |

Never style hover with `onMouseEnter`/`onMouseLeave`. Use the hover helpers or CSS.

## Radius

- Buttons, chips, segmented controls: pill (`999px`)
- Panels and cards: `--radius-lg` (1.5rem) or `rounded-2xl`
- Fields: 0.75rem

## Motion

- Uses the `motion` package (`motion/react`). `MotionConfig reducedMotion="user"` wraps the app, and CSS
  animations are disabled under `prefers-reduced-motion`.
- Motion shows a change of state only: switching sections (`SectionFade` in `App.jsx`), the next
  flashcard sliding in, a completed task moving to Completed (`layout`), the card flip.
- 150–250 ms, ease-out `[0.22, 1, 0.36, 1]` or a firm spring. No staggered page-load entrances.

## Accessibility checklist

- Icon-only buttons have `aria-label`; decorative icons get `aria-hidden="true"`.
- Toggles expose state with `aria-pressed` / `aria-selected`.
- Text contrast is at least 4.5:1 (don't put white text on `--mochi-pink-mid` or `--mochi-border`).
- Every page works at 390px wide with no horizontal scroll.
