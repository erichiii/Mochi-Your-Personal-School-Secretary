import { create } from 'zustand'
import { db } from '../../shared/lib/db'
import { courseKey, nextCourseColor } from '../../shared/lib/courses'
import { schedule as scheduleReview } from '../../shared/lib/srs'
import { emptyTopics } from '../../shared/lib/studySets'
import { outlineHtml } from '../../shared/lib/reviewPlan'
import { dayKey } from '../../shared/lib/studyPlanner'

const CELEBRATION_GIFS = [
  'chu.gif', 'dance.gif', 'eyy.gif', 'good.gif', 'happy.gif', 'hehe.gif',
  'high-five.gif', 'scuba.gif', 'smile.gif', 'uia.gif', 'yay.gif',
]

const CELEBRATION_REMARKS = [
  'That is a win.',
  'You made it happen.',
  'A little progress, beautifully done.',
  'One more thing off your plate.',
  'Your future self appreciates this.',
  'Focused and finished.',
  'Momentum looks good on you.',
  'That task never stood a chance.',
]

const randomItem = (items) => items[Math.floor(Math.random() * items.length)]

// Find the Subject (course) with this name, creating it if needed. Empty name -> no subject.
// Runs in a transaction so two saves at once can't create the same subject twice.
const resolveCourseId = (name) => {
  const key = courseKey(name)
  if (!key) return Promise.resolve(null)
  return db.transaction('rw', db.courses, async () => {
    const all = await db.courses.toArray()
    const match = all.find((course) => courseKey(course.name) === key)
    if (match) return match.id
    return db.courses.add({ name: name.trim(), color: nextCourseColor(all.length), archived: false, createdAt: Date.now() })
  })
}

// Tasks and classes keep their subject's name as text (category / subject) so every screen,
// export and AI prompt can read it directly; these helpers keep the text and courseId in step.
const withTaskCourse = async (data) => ('category' in data ? { ...data, courseId: await resolveCourseId(data.category) } : data)
const withClassCourse = async (data) => ('subject' in data ? { ...data, courseId: await resolveCourseId(data.subject) } : data)

const useStore = create((set, get) => ({
  // ── Theme ─────────────────────────────────────────────────
  theme: localStorage.getItem('mochi_theme') || 'light',
  toggleTheme: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark'
    localStorage.setItem('mochi_theme', next)
    document.documentElement.setAttribute('data-theme', next)
    set({ theme: next })
  },

  // ── Reminders (opt-in) ────────────────────────────────────
  remindersOn: localStorage.getItem('mochi_reminders') === 'on',
  // Asks for notification permission when turned on; throws a readable error if it can't.
  setRemindersOn: async (on) => {
    if (on) {
      if (!('Notification' in window)) throw new Error('This browser can’t show notifications.')
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') throw new Error('Notifications are blocked for Mochi. Allow them in your browser’s site settings, then try again.')
    }
    localStorage.setItem('mochi_reminders', on ? 'on' : 'off')
    set({ remindersOn: on })
  },

  // ── Profile ───────────────────────────────────────────────
  // What Mochi calls the student. Empty until they tell us.
  userName: localStorage.getItem('mochi_user_name') || '',
  setUserName: (name) => {
    const next = (name ?? '').trim().slice(0, 40)
    if (next) localStorage.setItem('mochi_user_name', next)
    else localStorage.removeItem('mochi_user_name')
    set({ userName: next })
  },

  // ── Sticky Notes (scratchpad widgets) ────────────────────
  stickyNotes: JSON.parse(localStorage.getItem('mochi_sticky_notes') || '[]'),
  // Text is optional (quick capture passes it); it's stored as HTML like the editor writes.
  createStickyNote: (text = '') => {
    const COLORS = ['peach', 'mint', 'lavender', 'pink', 'sky']
    const existing = get().stickyNotes
    const color = COLORS[existing.length % COLORS.length]
    const note = {
      id: crypto.randomUUID(),
      content: text ? `<p>${text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>` : '',
      color,
      x: 80 + (existing.length % 5) * 24,
      y: 80 + (existing.length % 5) * 24,
      width: 216,
      height: 180,
    }
    const next = [...existing, note]
    localStorage.setItem('mochi_sticky_notes', JSON.stringify(next))
    set({ stickyNotes: next })
  },
  updateStickyNote: (id, data) => {
    const next = get().stickyNotes.map((n) => n.id === id ? { ...n, ...data } : n)
    localStorage.setItem('mochi_sticky_notes', JSON.stringify(next))
    set({ stickyNotes: next })
  },
  deleteStickyNote: (id) => {
    const before = get().stickyNotes
    const removed = before.find((n) => n.id === id)
    const next = before.filter((n) => n.id !== id)
    localStorage.setItem('mochi_sticky_notes', JSON.stringify(next))
    set({ stickyNotes: next })
    if (removed) get().showToast('Sticky note deleted', () => {
      const restored = [...get().stickyNotes, removed]
      localStorage.setItem('mochi_sticky_notes', JSON.stringify(restored))
      set({ stickyNotes: restored })
    })
  },

  // ── Toast with Undo ───────────────────────────────────────
  // One at a time; a new toast replaces the old one (its undo is no longer offered).
  toast: null,
  // `undo` is optional; without it the toast is just a confirmation.
  showToast: (message, undo = null) => set({ toast: { id: crypto.randomUUID(), message, undo } }),
  dismissToast: () => set({ toast: null }),

  // ── Settings (theme, name, reminders, backup, subjects) ───
  settingsOpen: false,
  openSettings: () => set({ settingsOpen: true }),
  closeSettings: () => set({ settingsOpen: false }),

  // ── Quick capture (Ctrl/⌘ K) ──────────────────────────────
  captureOpen: false,
  openCapture: () => set({ captureOpen: true }),
  closeCapture: () => set({ captureOpen: false }),
  pomodoro: JSON.parse(localStorage.getItem('mochi_pomodoro') || '{"taskId":null,"isRunning":false,"isBreak":false,"isLongBreak":false,"secondsLeft":1500,"sessionPomos":0,"focusMinutes":25}'),
  setPomodoro: (data) => {
    const next = { ...get().pomodoro, ...data }
    localStorage.setItem('mochi_pomodoro', JSON.stringify(next))
    set({ pomodoro: next })
  },
  startPomodoro: (taskId) => {
    const current = get().pomodoro
    const next = current.taskId === taskId
      ? { ...current, isRunning: !current.isRunning }
      : { taskId, isRunning: false, isBreak: false, isLongBreak: false, secondsLeft: current.focusMinutes * 60, sessionPomos: 0, focusMinutes: current.focusMinutes }
    localStorage.setItem('mochi_pomodoro', JSON.stringify(next))
    set({ pomodoro: next })
  },
  setPomodoroFocusMinutes: (minutes) => {
    const focusMinutes = Math.max(1, Math.min(120, Number(minutes) || 25))
    const current = get().pomodoro
    const next = { ...current, focusMinutes, ...(current.isRunning || current.isBreak ? {} : { secondsLeft: focusMinutes * 60 }) }
    localStorage.setItem('mochi_pomodoro', JSON.stringify(next))
    set({ pomodoro: next })
  },
  closePomodoro: () => {
    const next = { ...get().pomodoro, taskId: null, isRunning: false }
    localStorage.setItem('mochi_pomodoro', JSON.stringify(next))
    set({ pomodoro: next })
  },

  // ── Subjects ──────────────────────────────────────────────
  subjects: [],
  loadSubjects: async () => {
    const subjects = await db.subjects.orderBy('name').toArray()
    set({ subjects })
  },
  createSubject: async (data) => {
    // A new notebook (directly inside a folder) links to the Subject with the same name, if one exists.
    let courseId = data.courseId ?? null
    if (courseId == null && data.parentId != null) {
      const parent = await db.subjects.get(data.parentId)
      if (parent && parent.parentId == null) {
        const match = (await db.courses.toArray()).find((course) => courseKey(course.name) === courseKey(data.name))
        courseId = match?.id ?? null
      }
    }
    const id = await db.subjects.add({ parentId: null, ...data, courseId, createdAt: Date.now() })
    await get().loadSubjects()
    return id
  },
  updateSubject: async (id, data) => {
    await db.subjects.update(id, data)
    await get().loadSubjects()
  },
  deleteSubject: async (id) => {
    const allSubjects = await db.subjects.toArray()
    const descendants = []
    const collect = (parentId) => {
      const children = allSubjects.filter((s) => s.parentId === parentId)
      for (const child of children) {
        descendants.push(child.id)
        collect(child.id)
      }
    }
    collect(id)

    for (const subId of descendants) {
      await db.notes.where('subjectId').equals(subId).modify({ subjectId: null })
      await db.decks.where('subjectId').equals(subId).modify({ subjectId: null })
      await db.subjects.delete(subId)
    }

    await db.notes.where('subjectId').equals(id).modify({ subjectId: null })
    await db.decks.where('subjectId').equals(id).modify({ subjectId: null })
    await db.subjects.delete(id)
    await get().loadSubjects()
  },

  // ── Subjects (courses) ────────────────────────────────────
  courses: [],
  loadCourses: async () => {
    const courses = await db.courses.toArray()
    courses.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
    set({ courses })
  },
  createCourse: async (name, color) => {
    const trimmed = (name ?? '').trim()
    if (!trimmed) throw new Error('Give the subject a name.')
    const all = await db.courses.toArray()
    if (all.some((course) => courseKey(course.name) === courseKey(trimmed))) throw new Error(`"${trimmed}" already exists.`)
    const id = await db.courses.add({ name: trimmed, color: color || nextCourseColor(all.length), archived: false, createdAt: Date.now() })
    await get().loadCourses()
    return id
  },
  // Renaming also renames the subject on its tasks and classes (notebooks keep their own names).
  updateCourse: async (id, data) => {
    const next = { ...data }
    if ('name' in next) {
      next.name = (next.name ?? '').trim()
      if (!next.name) throw new Error('Give the subject a name.')
      const clash = (await db.courses.toArray()).find((course) => course.id !== id && courseKey(course.name) === courseKey(next.name))
      if (clash) throw new Error(`"${clash.name}" already exists. Use Merge to combine them.`)
    }
    await db.transaction('rw', db.courses, db.tasks, db.schedule, async () => {
      await db.courses.update(id, next)
      if ('name' in next) {
        await db.tasks.where('courseId').equals(id).modify({ category: next.name })
        await db.schedule.where('courseId').equals(id).modify({ subject: next.name })
      }
    })
    await Promise.all([get().loadCourses(), get().loadTasks(), get().loadSchedule()])
  },
  // Moves everything from one subject into another, then removes the first.
  mergeCourses: async (fromId, intoId) => {
    if (fromId === intoId) return
    await db.transaction('rw', [db.courses, db.tasks, db.schedule, db.subjects, db.decks, db.studyPlan, db.studySets], async () => {
      const into = await db.courses.get(intoId)
      if (!into) throw new Error('That subject no longer exists.')
      await db.tasks.where('courseId').equals(fromId).modify({ courseId: intoId, category: into.name })
      await db.schedule.where('courseId').equals(fromId).modify({ courseId: intoId, subject: into.name })
      await db.subjects.where('courseId').equals(fromId).modify({ courseId: intoId })
      await db.decks.where('courseId').equals(fromId).modify({ courseId: intoId })
      await db.studySets.where('courseId').equals(fromId).modify({ courseId: intoId })
      await db.studyPlan.where('courseId').equals(fromId).modify({ courseId: intoId })
      await db.courses.delete(fromId)
    })
    await Promise.all([get().loadCourses(), get().loadTasks(), get().loadSchedule(), get().loadSubjects(), get().loadStudyPlans(), get().loadStudySets()])
  },
  // Unlinks everything. Tasks lose their subject; classes keep their name as plain text.
  deleteCourse: async (id) => {
    await db.transaction('rw', [db.courses, db.tasks, db.schedule, db.subjects, db.decks, db.studyPlan, db.studySets], async () => {
      await db.tasks.where('courseId').equals(id).modify({ courseId: null, category: '' })
      await db.schedule.where('courseId').equals(id).modify({ courseId: null })
      await db.subjects.where('courseId').equals(id).modify({ courseId: null })
      await db.decks.where('courseId').equals(id).modify({ courseId: null })
      await db.studySets.where('courseId').equals(id).modify({ courseId: null })
      await db.studyPlan.where('courseId').equals(id).modify({ courseId: null })
      await db.courses.delete(id)
    })
    await Promise.all([get().loadCourses(), get().loadTasks(), get().loadSchedule(), get().loadSubjects(), get().loadStudyPlans(), get().loadStudySets()])
  },
  setNotebookCourse: async (notebookId, courseId) => {
    await db.subjects.update(notebookId, { courseId: courseId ?? null })
    await get().loadSubjects()
  },

  // ── All Notes label (persisted to localStorage) ───────────
  allNotesLabel: localStorage.getItem('mochi_all_notes_label') || 'All Notes',
  setAllNotesLabel: (label) => {
    localStorage.setItem('mochi_all_notes_label', label)
    set({ allNotesLabel: label })
  },

  // ── Notes ─────────────────────────────────────────────────
  notes: [],
  activeNoteId: null,
  activeSubjectFilter: null,
  setSubjectFilter: (id) => set({ activeSubjectFilter: id }),
  loadNotes: async () => {
    const notes = await db.notes.orderBy('updatedAt').reverse().toArray()
    set({ notes })
  },
  createNote: async (data = {}) => {
    const id = await db.notes.add({
      title: '',
      content: '',
      subjectId: null,
      isPinned: false,
      ...data,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    })
    await get().loadNotes()
    set({ activeNoteId: id })
    return id
  },
  updateNote: async (id, data) => {
    await db.notes.update(id, { ...data, updatedAt: Date.now() })
    // A module's study set carries its name (exams list sets by title).
    if (typeof data.title === 'string') {
      const setId = (await db.notes.get(id))?.setId
      if (setId != null) {
        await db.studySets.update(setId, { title: data.title.trim() || 'Untitled' })
        await get().loadStudySets()
      }
    }
    await get().loadNotes()
  },
  deleteNote: async (id) => {
    // A module's flashcards, quiz and progress belong to it, so they go with it.
    const setId = (await db.notes.get(id))?.setId
    if (setId != null) await get().deleteStudySet(setId)
    await db.flashcards.where('noteId').equals(id).modify({ noteId: null })
    await db.notes.delete(id)
    const { notes, activeNoteId } = get()
    const deleted = notes.find((n) => n.id === id)
    // Open a sibling page in the same section, never a note from another notebook.
    const sibling = notes.find((n) => n.id !== id && n.subjectId === deleted?.subjectId)
    set({ activeNoteId: activeNoteId === id ? (sibling?.id ?? null) : activeNoteId })
    await get().loadNotes()
  },
  setActiveNote: (id) => set({ activeNoteId: id }),
  // Mochi wrote this module's lesson: it replaces the notes (the open editor reloads on lessonAt).
  writeLesson: async (noteId, html) => {
    await db.notes.update(noteId, { content: html, noteVariants: { long: html }, lessonAt: Date.now(), updatedAt: Date.now() })
    await get().loadNotes()
  },
  // The "Ask Mochi" conversation for a module. Doesn't count as editing the module.
  saveChat: async (noteId, chat) => {
    await db.notes.update(noteId, { chat })
    set({ notes: get().notes.map((n) => (n.id === noteId ? { ...n, chat } : n)) })
  },

  // ── Review with Mochi ─────────────────────────────────────
  // One module per session, plus a task whose steps are the sessions (your tracker).
  startReview: async (notebookId, { goal, plan, sourceText, materials = [] }) => {
    const notebook = await db.subjects.get(notebookId)
    if (!notebook) throw new Error('That notebook no longer exists.')
    const course = notebook.courseId != null ? await db.courses.get(notebook.courseId) : null
    const now = Date.now()
    if (materials.length) {
      await db.notes.add({ title: `${plan.title} materials`, content: '', resources: materials, subjectId: notebookId, isPinned: false, createdAt: now, updatedAt: now })
    }
    const sessions = []
    for (const [i, s] of plan.sessions.entries()) {
      const noteId = await db.notes.add({ title: s.title, content: outlineHtml(s), subjectId: notebookId, isPinned: false, createdAt: now + i + 1, updatedAt: now + i + 1 })
      sessions.push({ ...s, noteId, stepId: crypto.randomUUID(), done: false, score: null })
    }
    const taskId = await get().createTask({
      title: plan.title,
      additionalNotes: goal,
      myDay: dayKey(now),
      ...(course ? { category: course.name } : {}),
      steps: sessions.map((s) => ({ id: s.stepId, title: s.title, done: false })),
    })
    await db.subjects.update(notebookId, { review: { goal, title: plan.title, minutes: plan.minutes, sourceText, taskId, sessions, createdAt: now } })
    await Promise.all([get().loadNotes(), get().loadSubjects()])
    return sessions[0].noteId
  },
  setSessionDone: async (notebookId, noteId, done, score) => {
    const review = (await db.subjects.get(notebookId))?.review
    const session = review?.sessions.find((s) => s.noteId === noteId)
    if (!session) return
    const sessions = review.sessions.map((s) => (s === session ? { ...s, done, ...(score !== undefined ? { score } : {}) } : s))
    await db.subjects.update(notebookId, { review: { ...review, sessions } })
    await get().loadSubjects()
    const task = review.taskId != null ? await db.tasks.get(review.taskId) : null
    if (task) {
      const steps = (task.steps ?? []).map((st) => (st.id === session.stepId ? { ...st, done } : st))
      const allDone = steps.length > 0 && steps.every((st) => st.done)
      await get().updateTask(task.id, { steps, ...(allDone !== Boolean(task.isDone) ? { isDone: allDone } : {}) })
    }
  },
  // Removes the plan; its modules and task stay.
  endReview: async (notebookId) => {
    await db.subjects.update(notebookId, { review: null })
    await get().loadSubjects()
  },

  // ── Study sets (Review tab) ───────────────────────────────
  studySets: [],
  quizQuestions: [],
  attempts: [],
  loadStudySets: async () => {
    const studySets = await db.studySets.orderBy('updatedAt').reverse().toArray()
    set({ studySets })
  },
  loadQuizQuestions: async () => set({ quizQuestions: await db.quizQuestions.orderBy('createdAt').toArray() }),
  loadAttempts: async () => set({ attempts: await db.attempts.orderBy('at').toArray() }),
  loadReviewData: async () => {
    await Promise.all([get().loadStudySets(), get().loadFlashcards(), get().loadQuizQuestions(), get().loadAttempts(), get().loadCourses()])
  },
  // Creates a set with everything generated for it, in one all-or-nothing step.
  createStudySet: async ({ title, courseId = null, sources = [], sourceText = '', topics, cards = [], questions = [] }) => {
    const now = Date.now()
    let id
    await db.transaction('rw', db.studySets, db.flashcards, db.quizQuestions, async () => {
      id = await db.studySets.add({ title: (title ?? '').trim() || 'Untitled set', courseId, sources, sourceText, topics, createdAt: now, updatedAt: now })
      if (cards.length) await db.flashcards.bulkAdd(cards.map((c, i) => ({ setId: id, deckId: null, noteId: null, subjectId: null, dueAt: null, front: c.front, back: c.back, topic: c.topic, createdAt: now + i })))
      if (questions.length) await db.quizQuestions.bulkAdd(questions.map((q, i) => ({ setId: id, ...q, createdAt: now + i })))
    })
    await get().loadReviewData()
    return id
  },
  // A module's Flashcards and Quiz tabs are one study set. Made the first time either is used.
  ensureModuleSet: async (noteId, { topics, sourceText = '' } = {}) => {
    const note = await db.notes.get(noteId)
    if (!note) throw new Error('That module no longer exists.')
    if (note.setId != null && await db.studySets.get(note.setId)) {
      if (topics?.length) await db.studySets.update(note.setId, { topics, sourceText, updatedAt: Date.now() })
      await get().loadStudySets()
      return note.setId
    }
    const notebook = note.subjectId != null ? await db.subjects.get(note.subjectId) : null
    const setId = await get().createStudySet({
      title: note.title || 'Untitled',
      courseId: notebook?.courseId ?? null,
      sources: [{ type: 'note', id: noteId, name: note.title || 'Untitled' }],
      sourceText,
      topics: topics?.length ? topics : emptyTopics(),
    })
    await db.notes.update(noteId, { setId })
    await get().loadNotes()
    return setId
  },
  updateStudySet: async (id, data) => {
    await db.studySets.update(id, { ...data, updatedAt: Date.now() })
    await get().loadStudySets()
  },
  // Renaming a topic also retags its cards, questions and past answers, so progress is kept.
  renameTopic: async (setId, from, to) => {
    const name = (to ?? '').trim()
    if (!name || name === from) return
    await db.transaction('rw', db.studySets, db.flashcards, db.quizQuestions, db.attempts, async () => {
      const studySet = await db.studySets.get(setId)
      if (studySet.topics.some((t) => t.name.toLowerCase() === name.toLowerCase() && t.name !== from)) {
        throw new Error('There is already a topic called "' + name + '".')
      }
      await db.studySets.update(setId, {
        topics: studySet.topics.map((t) => (t.name === from ? { ...t, name } : t)),
        updatedAt: Date.now(),
      })
      for (const table of [db.flashcards, db.quizQuestions, db.attempts]) {
        await table.where('setId').equals(setId).and((row) => row.topic === from).modify({ topic: name })
      }
    })
    await get().loadReviewData()
  },
  deleteStudySet: async (id) => {
    await db.transaction('rw', db.studySets, db.flashcards, db.quizQuestions, db.attempts, async () => {
      await db.flashcards.where('setId').equals(id).delete()
      await db.quizQuestions.where('setId').equals(id).delete()
      await db.attempts.where('setId').equals(id).delete()
      await db.studySets.delete(id)
    })
    await get().loadReviewData()
  },
  addCardsToSet: async (setId, cards) => {
    const now = Date.now()
    await db.flashcards.bulkAdd(cards.map((c, i) => ({ setId, deckId: null, noteId: null, subjectId: null, dueAt: null, front: c.front, back: c.back, topic: c.topic, createdAt: now + i })))
    await db.studySets.update(setId, { updatedAt: now })
    await Promise.all([get().loadFlashcards(), get().loadStudySets()])
  },
  addQuestionsToSet: async (setId, questions) => {
    const now = Date.now()
    await db.quizQuestions.bulkAdd(questions.map((q, i) => ({ setId, ...q, createdAt: now + i })))
    await db.studySets.update(setId, { updatedAt: now })
    await Promise.all([get().loadQuizQuestions(), get().loadStudySets()])
  },
  updateQuizQuestion: async (id, data) => {
    await db.quizQuestions.update(id, data)
    await get().loadQuizQuestions()
  },
  deleteQuizQuestion: async (id) => {
    await db.quizQuestions.delete(id)
    await get().loadQuizQuestions()
  },
  // Logs one answer (quiz) or rating (card) for weak-spot tracking.
  recordAttempt: async ({ setId, topic, itemType, itemId, correct, picked }) => {
    const row = { setId, topic, itemType, itemId, correct: Boolean(correct), at: Date.now() }
    if (Number.isInteger(picked)) row.picked = picked
    row.id = await db.attempts.add(row)
    set({ attempts: [...get().attempts, row] })
  },
  // "Got it" / "Still learning": reschedules the card and counts as an attempt on its topic.
  rateCard: async (cardId, knewIt) => {
    const now = Date.now()
    let updated = null
    await db.transaction('rw', db.flashcards, async () => {
      const card = await db.flashcards.get(cardId)
      if (!card) throw new Error('That card no longer exists.')
      const next = scheduleReview(card, knewIt ? 'good' : 'again', now)
      await db.flashcards.update(cardId, next)
      updated = { ...card, ...next }
    })
    set({ flashcards: get().flashcards.map((c) => (c.id === cardId ? updated : c)) })
    await get().recordAttempt({ setId: updated.setId, topic: updated.topic, itemType: 'card', itemId: cardId, correct: knewIt })
    return updated
  },

  // ── Flashcards ────────────────────────────────────────────
  flashcards: [],
  loadFlashcards: async () => {
    const flashcards = await db.flashcards.orderBy('createdAt').toArray()
    set({ flashcards })
  },
  updateFlashcard: async (id, data) => {
    await db.flashcards.update(id, data)
    await get().loadFlashcards()
  },
  deleteFlashcard: async (id) => {
    await db.flashcards.delete(id)
    await get().loadFlashcards()
  },

  // ── Tasks ─────────────────────────────────────────────────
  tasks: [],
  taskCelebration: null,
  dismissTaskCelebration: () => set({ taskCelebration: null }),
  loadTasks: async () => {
    const tasks = await db.tasks.orderBy('createdAt').reverse().toArray()
    set({ tasks })
  },
  // Returns the new task's id.
  createTask: async (rawData) => {
    const data = await withTaskCourse(rawData)
    const id = await db.tasks.add({
      title: '',
      category: '',
      courseId: null,
      deadline: null,
      additionalNotes: '',
      effort: 3,
      priority: 0,
      userPriority: null,
      pomodoroCount: 0,
      reminder: null,
      isDone: false,
      ...data,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    })
    await get().loadTasks()
    if (data.courseId != null) await get().loadCourses()
    return id
  },
  // Removes a task with no Undo toast (for undoing something that was just added).
  discardTask: async (id) => {
    await db.tasks.delete(id)
    await get().loadTasks()
  },
  updateTask: async (id, rawData) => {
    const data = await withTaskCourse(rawData)
    const previousTask = await db.tasks.get(id)
    // doneAt feeds the activity tracker on Today.
    const doneAt = 'isDone' in data ? { doneAt: data.isDone ? Date.now() : null } : {}
    await db.tasks.update(id, { ...data, ...doneAt, updatedAt: Date.now() })
    await get().loadTasks()
    if ('courseId' in data) await get().loadCourses()
    if (data.isDone === true && !previousTask?.isDone) {
      set({
        taskCelebration: {
          id: crypto.randomUUID(),
          taskTitle: previousTask?.title?.trim() || 'Task',
          gif: randomItem(CELEBRATION_GIFS),
          remark: randomItem(CELEBRATION_REMARKS),
        },
      })
    }
  },
  deleteTask: async (id) => {
    const removed = await db.tasks.get(id)
    await db.tasks.delete(id)
    await get().loadTasks()
    if (removed) get().showToast(`Deleted "${removed.title?.trim() || 'Untitled task'}"`, async () => {
      await db.tasks.put(removed)
      await get().loadTasks()
    })
  },
  // Ticks a study session (by its day key) on or off for an exam task.
  toggleStudySession: async (taskId, key) => {
    const task = await db.tasks.get(taskId)
    if (!task) return
    const done = new Set(task.studyDone ?? [])
    if (done.has(key)) done.delete(key)
    else done.add(key)
    await db.tasks.update(taskId, { studyDone: [...done] })
    await get().loadTasks()
  },

  // ── Schedule ──────────────────────────────────────────────
  scheduleItems: [],
  loadSchedule: async () => {
    const scheduleItems = await db.schedule.orderBy('createdAt').toArray()
    set({ scheduleItems })
  },
  createScheduleItem: async (data) => {
    await db.schedule.add({ ...(await withClassCourse(data)), createdAt: Date.now() })
    await get().loadSchedule()
    await get().loadCourses()
  },
  updateScheduleItem: async (id, data) => {
    await db.schedule.update(id, await withClassCourse(data))
    await get().loadSchedule()
    await get().loadCourses()
  },
  deleteScheduleItem: async (id) => {
    const removed = await db.schedule.get(id)
    await db.schedule.delete(id)
    await get().loadSchedule()
    if (removed) get().showToast(`Removed ${removed.subject?.trim() || 'class'}`, async () => {
      await db.schedule.put(removed)
      await get().loadSchedule()
    })
  },

  // ── Schedule Sections ─────────────────────────────────────
  scheduleSections: [],
  loadScheduleSections: async () => {
    const scheduleSections = await db.scheduleSections.orderBy('createdAt').toArray()
    set({ scheduleSections })
  },
  createScheduleSection: async (name, color) => {
    const id = await db.scheduleSections.add({ name, color, isActive: false, createdAt: Date.now() })
    await get().loadScheduleSections()
    return id
  },
  updateScheduleSection: async (id, data) => {
    await db.scheduleSections.update(id, data)
    await get().loadScheduleSections()
  },
  setActiveScheduleSection: async (id) => {
    await db.transaction('rw', db.scheduleSections, async () => {
      await db.scheduleSections.toCollection().modify({ isActive: false })
      await db.scheduleSections.update(id, { isActive: true })
    })
    await get().loadScheduleSections()
  },
  deleteScheduleSection: async (id) => {
    await db.schedule.where('sectionId').equals(id).modify({ sectionId: null })
    await db.scheduleSections.delete(id)
    await get().loadScheduleSections()
    await get().loadSchedule()
  },

  // ── Study Plans ───────────────────────────────────────────
  studyPlans: [],
  loadStudyPlans: async () => {
    const studyPlans = await db.studyPlan.orderBy('createdAt').reverse().toArray()
    set({ studyPlans })
  },
  createStudyPlan: async (data) => {
    const id = await db.studyPlan.add({ ...data, createdAt: Date.now() })
    await get().loadStudyPlans()
    return id
  },
  updateStudyPlan: async (id, data) => {
    await db.studyPlan.update(id, data)
    await get().loadStudyPlans()
  },
  deleteStudyPlan: async (id) => {
    await db.studyPlan.delete(id)
    await get().loadStudyPlans()
  },
}))

export default useStore
