# Mochi — Your Personal School Secretary

Mochi is a cute, student-focused school productivity app that helps organize notes, tasks, schedules, study plans, flashcards, and AI-assisted study materials in one local workspace.

The project is built around a soft pink pixel-style interface and a study workflow designed for students who want a friendlier way to manage schoolwork.

![Mochi app screenshot](ui-revamp/mochi_dashboard.png)

## Features

Mochi has four pages, plus **Add** (Ctrl/⌘ K) and **Settings**:

- **Today** — your dashboard: tasks due this week, today's classes, study sessions and due flashcards, a month calendar (with your Google Calendar, imported from its export file) and an activity tracker of the days you studied. A **Week** view holds your class timetable (type it in or read it from a photo, export it as a wallpaper or calendar file).
- **Notes** — folders and notebooks with a rich text editor (Tiptap), with AI help to prepare notes from your materials. "Make a study deck" turns a note into flashcards or a quiz.
- **Study** — your decks and upcoming exams. While you review, your to-do list sits beside the cards so you can tick off steps as you go. A deck has flashcards (Quizlet-style, with spaced repetition) and a multiple-choice quiz, sorted by topic, and shows which topics need practice. Exams get a study plan that fits around your classes.
- **Tasks** — lists like Microsoft To Do: My Day, Important, Planned, Exams, and one list per subject (archive old ones from the list's ⋯ menu). Tasks have steps, due dates, reminders and notes. **Let Mochi arrange** orders them by urgency, kind of work and effort.

Also: sticky notes and a focus timer, works offline and installs as an app, and your data stays on your device (Backup & restore in Settings).

## Tech Stack

- **React 19**
- **Vite**
- **React Router**
- **Zustand**
- **Dexie / IndexedDB**
- **Tiptap editor**
- **Gemini API**
- **Tailwind CSS**
- **Lucide React icons**
- **date-fns**

## Project Structure

```text
.
├── mochi/                 # Main React + Vite app
│   ├── src/
│   │   ├── app/           # App shell and store
│   │   ├── features/      # Dashboard, notes, schedule, todo, etc.
│   │   ├── shared/        # Shared utilities and libraries
│   │   └── components/    # Shared UI components
│   └── package.json
├── skills/                # Local Codex skills and project instructions
└── ui-revamp/             # UI references, assets, fonts, and prompt docs
```

## Getting Started

Clone the repository and install dependencies from the app directory:

```bash
git clone https://github.com/your-username/Mochi-Your-Personal-School-Secretary.git
cd Mochi-Your-Personal-School-Secretary/mochi
npm install
```

Create a local environment file:

```bash
cp .env.example .env
```

If `.env.example` does not exist yet, create `.env` manually:

```env
VITE_GEMINI_KEY=your_gemini_api_key_here
```

Then start the development server:

```bash
npm run dev
```

## Available Scripts

Run these from the `mochi/` directory:

```bash
npm run dev
npm run build
npm run preview
npm run lint
npm test
```

To try offline mode and installing the app, use `npm run build` then `npm run preview`. The
service worker only runs in production builds.

## AI Features

Mochi uses Gemini for study-related generation, including:

- cleaned study notes
- short-form and long-form notes
- primers
- reviewers
- quizzes
- flashcards
- schedule parsing
- study plan generation
- task priority suggestions

Mochi is intended to run locally. Add your own Gemini API key in a local `.env` file to use AI features.

## Local-First Note

Mochi is not deployed as a public hosted demo. It is designed to be cloned and run locally so each user can provide their own Gemini API key and keep API usage under their control.

## Design Direction

Mochi’s interface uses a soft, playful school-secretary style:

- primary pink: `#f768a0`
- soft pink: `#ffcef0`
- hot pink: `#f9447f`
- deep pink: `#e02189`
- dark purple text: `#29213c`
- white: `#ffffff`
- purple accent: `#cb6ce6`

The UI revamp references and mascot assets live in `ui-revamp/`.

## Status

Mochi is actively being developed and refined as a local student productivity project.
