# Mochi UI/UX roadmap

Based on a design critique of the running app (Nov 2026) against the impeccable,
web-interface-guidelines and frontend-design skills, plus a competitor scan
(MyStudyLife, Knowt, Quizlet, StudyFetch, Notion, Todoist).

**What stays:** the pink pixel-mascot world, Fredoka, the cat mascots and celebration GIFs,
the hot-pink sidebar, the friendly voice. Every phase refines this look; none replaces it.

**Why Mochi, in one line:** the only study app where your schedule, tasks, notes and review
know about each other, free and private on your device. Each phase moves that promise
closer to what the app actually does.

---

## Simplification (latest, Nov 2026)

The app felt overloaded: six pages, five extra sidebar buttons, and features that overlapped.
It's now four pages that each have one job:

| Before | Now |
|---|---|
| Dashboard (6 widgets) | **Today**: classes, My Day tasks, today's study. Schedule is its **Week** view |
| Review + Exams | **Study**: upcoming exams, then decks. A deck is two buttons (Flashcards, Quiz) and its topics |
| To-do (progress ring, effort and priority columns, "free day" card) | **Tasks**, like Microsoft To Do: My Day, Important, Planned, Exams, a list per subject, steps, a details pane. **Let Mochi arrange** stays; effort lives in the details pane |
| Sticky note, Backup, Reminders, Theme buttons | **Settings** (name, theme, reminders, subjects, backup). Sticky notes moved into **Add** |

- **Removed:** the mind map (and `@xyflow/react`), the Overview tab, mastery levels and badges, the quiz keyboard-hint lines, the separate Exams page, and the old dashboard.
- **Fixed confusing logic:**
  - An "active term" no longer has to be picked first. The term you view in Week becomes current, and the newest term is used by default.
  - Exams are just tasks marked as exams.
  - Flashcards show due cards first, then "Practise anyway". The old Due/All switch is gone.
- **Old links redirect:** `/dashboard`, `/schedule`, `/todo`, `/review/...`, `/exams`.

## Phase 1: Foundations and the first connection (done in this pass)

Goal: fix what makes the app feel unfinished, and make the dashboard show the first link
between features.

- [x] **Accessibility:** a themed keyboard focus ring app-wide, `prefers-reduced-motion`
      support, `color-scheme` per theme, themed text selection, a `theme-color` meta tag.
- [x] **Explicit transitions:** `transition-all` replaced with the default `transition` (no more "animate everything").
- [x] **State colour tokens:** `--mochi-danger`, `--mochi-warning` and `--mochi-success`,
      with dark-mode variants, replace about 50 hardcoded reds and greens. The old red was below 4.5:1 contrast on white.
- [x] **Loading state:** routes and Review show the loading mascot instead of a blank pink pane.
- [x] **Personal greeting:** the hardcoded "Angel!" is gone. Mochi asks for your name inline,
      and you can change it by clicking it. Long greetings now wrap on phones.
- [x] **Dashboard "Study today":** due flashcards and your weakest topic appear on the
      dashboard, linking straight into practice. This is the first cross-feature link.
- [x] **Plain copy:** the schedule empty state says how to pick a term, To-do's empty state has an
      Add task button, and loading copy uses "…".
- [x] **Review cards:** the one-sided colour bar is replaced by a subject colour dot (an impeccable ban).
- [x] **Cleanup:** the unused Vite template files (`App.css`, `hero.png`, `react.svg`, `vite.svg`) and the unused Modak font are removed.

## Phase 2: One component vocabulary (done)

Goal: every page looks like the same app. Before this, each page invented its own header,
buttons, tabs and gutters.

- [x] **`PageHeader`** (mascot or icon, title, subtitle, actions) on Notes, Review, To-do and
      Schedule. Every page uses the `.mochi-page` shell, one `--mochi-page` background and one content width.
- [x] **Primitives in `index.css`:** `mochi-btn` (primary / secondary / ghost / danger, sm),
      `mochi-segmented`, `mochi-chip`, `mochi-field` and `mochi-label`.
      - About 50 inline button styles and 6 duplicate `fieldStyle` objects are replaced; `review/components/styles.js` is deleted.
- [x] **CSS hover helpers** replace 23 `onMouseEnter`/`onMouseLeave` style hacks.
- [x] **Tokens:** new `--mochi-page` and `--mochi-tint` replace hardcoded light pinks, which removes several
      dark-mode `!important` patches. The old To-do and Notes header CSS is deleted.
- [x] **Contrast and semantics:**
      - To-do filters are a segmented control with `aria-pressed`. They used to be pink-mid text at about 3:1.
      - Notes "New note" and its search placeholder meet 4.5:1.
      - ConfirmModal is a real `alertdialog` that focuses Cancel and fits on phones.
- [x] **Sentence-case labels:** about 35 all-caps micro-labels are now `mochi-label`.
- [x] **Motion:**
      - Section crossfade (`SectionFade`), a slide for the next flashcard, and completed tasks gliding to Completed.
      - `MotionConfig reducedMotion="user"`.
      - The staggered page-load entrance is removed.
- [x] **Docs:** `skills/mochi-ui/SKILL.md` is rewritten to match the real design system.
- Moved to Phase 3: toasts with Undo for deletes.
- Needs art: Review has no mascot yet, so it uses an icon in `PageHeader`.

## Phase 3: Connected studying (done)

- [x] **Exam study plans, no AI needed** (`shared/lib/studyPlanner.js`):
      - A task can be an exam linked to a study set.
      - Sessions are spaced 16 / 11 / 7 / 4 / 2 / 1 days before the exam, each in a free gap after that day's classes in the active term.
      - Weakest topics come first, and the day before is a full practice quiz.
      - Plans are recalculated from your latest results and schedule, and "done" is saved per session.
- [x] **New Exams page** in the nav. Add an exam, change its study set, Start or tick off sessions.
      - It replaces the AI-only `/studyplan` page (which now redirects).
      - Older AI plans stay readable and deletable. `generateStudyPlan` is removed.
- [x] **To-do:** an "This is an exam or quiz" option plus a study-set picker in the task form, and an Exam badge on rows.
- [x] **Dashboard "Today":** today's study sessions with Start and Done, and a Now / Next marker on today's classes.
- [x] **"Make a study set" in the note editor** opens New study set with that notebook and only that note ticked.
      - The unreachable `AIPanel` (529 lines) and the AI functions only it used are deleted.
- [x] **Mind map:** dragged positions are saved per topic, survive renames and reloads, and "Tidy up" resets them.
- [x] **Works without an AI key:** AI-only controls hide themselves, New study set offers manual creation, and the missing-key error is plain English.
- [x] **Undo toast** for the three deletes that had no confirmation: tasks, schedule rows and sticky notes.
- [x] **Cleanup:**
      - Removed the duplicate Tiptap Underline extension (StarterKit already includes it; it caused console warnings) and its package.
      - Removed legacy deck state from the store.

## Review revamp (done)

- [x] **Creation journey:**
      - New study set starts with "What do you want to make?" (Flashcards or Practice quiz), then the material, then the details.
      - Only the chosen kind is generated, and Mochi opens straight into it.
      - Review home's empty state links to each kind (`/review/new?kind=cards|quiz`).
- [x] **Flashcards, Quizlet-style:**
      - A big flip card with Still learning and Know counters, plus ✗ / ✓ buttons (or ← / →).
      - A known card slides off right, a still-learning one off left.
      - Rounds end with a summary ring and a "Keep reviewing N cards" option.
      - Due cards use spaced repetition on the first pass; "All" is practice that doesn't change due dates.
      - Shuffle, topic filter, and Edit cards.
- [x] **Quiz, like the reference screenshot:**
      - "Question n of N", a score pill, shuffle, download (.txt) and edit buttons.
      - All / Unanswered / Mistakes filters with counts, a progress bar, and a card with lettered A–D options.
      - Instant right/wrong feedback with the explanation; Back, Show answer (counts as a mistake), and Skip / Next.
      - Results with a by-topic breakdown and "Retry mistakes".
- [x] **Adding the other kind later:** a set made as flashcards shows "Make a quiz" on its Quiz tab (AI, or write your own), and the reverse works too.
- [x] **Tests:** the logic is in `features/review/quizSession.js`, covered by 9 tests.

## Phase 4: Reach (done, except sync)

- [x] **Phone layout (≤760px):**
      - A bottom tab bar (Today, Review, +, To-do, More) replaces the sidebar; More holds Notes, Exams, Schedule and the extras.
      - Safe-area insets, `100dvh` height, and the toast sits above the bar.
- [x] **Installable app:**
      - A manifest with Mochi icons, made from the pixel logo, plus app shortcuts. The Vite favicon is replaced.
      - A small hand-written service worker (`public/sw.js`, no extra dependency). It caches every built file from the
        build's `asset-manifest.json`, so the whole app works offline after the first visit.
- [x] **Reminders (opt-in, a toggle in the sidebar and in More):**
      - Task reminders, a reminder when each study session starts, and a 7 AM summary of the day's sessions and due cards.
      - They used to fire only while the To-do page was open, and asked for permission without a click.
      - Date-only deadlines now count as due at 8:00 AM.
      - **Limit:** there's no server, so reminders fire only while Mochi is open (as a tab or an installed app).
- [x] **Quick capture (Ctrl/⌘ K, or + on phones):**
      - Type once, then add it to To-do (with Undo), start a note in your last notebook, or add a card as "front :: back" to your latest study set.
      - It can also jump to any page.
- [x] **Anki / Quizlet:**
      - Import pasted text or a file (tab-separated, CSV and Anki's plain-text export, including its HTML) into a topic.
      - Export a set as tab-separated text that both apps can import.
- [x] **Tests:** Vitest, with 38 tests for the planner, reminders, card import/export and quick capture (`npm test`).
- [ ] **Optional sync: not started, needs a decision.**
      - It needs a hosted backend (the Supabase plan): an account, keys, and sign-in.
      - It also sends data off the device, which changes the "private, on your device" promise.
      - Decide whether that trade is worth it first. Until then, Backup & restore moves data between devices.
