import Dexie from 'dexie'
import { linkCoursesByName } from './courses'
import { foldRemovedTabs, linkSetsToModules, migrateDecksToSets } from './studySets'

export const db = new Dexie('MochiDB')

db.version(1).stores({
  subjects:   '++id, name, color, createdAt',
  notes:      '++id, subjectId, title, content, createdAt, updatedAt, isPinned',
  flashcards: '++id, noteId, subjectId, front, back, createdAt',
  tasks:      '++id, title, category, deadline, effort, priority, isDone, createdAt, updatedAt',
  schedule:   '++id, day, time, subject, createdAt',
  studyPlan:  '++id, title, content, examDate, createdAt',
  aiCache:    'id, createdAt',
})

// v2: add parentId to subjects for section → subsection hierarchy
db.version(2).stores({
  subjects:   '++id, parentId, name, color, createdAt',
  notes:      '++id, subjectId, title, content, createdAt, updatedAt, isPinned',
  flashcards: '++id, noteId, subjectId, front, back, createdAt',
  tasks:      '++id, title, category, deadline, effort, priority, isDone, createdAt, updatedAt',
  schedule:   '++id, day, time, subject, createdAt',
  studyPlan:  '++id, title, content, examDate, createdAt',
  aiCache:    'id, createdAt',
})

// v3: add named decks table; add deckId index to flashcards
db.version(3).stores({
  subjects:   '++id, parentId, name, color, createdAt',
  notes:      '++id, subjectId, title, content, createdAt, updatedAt, isPinned',
  decks:      '++id, name, createdAt',
  flashcards: '++id, deckId, noteId, subjectId, front, back, createdAt',
  tasks:      '++id, title, category, deadline, effort, priority, isDone, createdAt, updatedAt',
  schedule:   '++id, day, time, subject, createdAt',
  studyPlan:  '++id, title, content, examDate, createdAt',
  aiCache:    'id, createdAt',
})

// v4: add subjectId index to decks for subject-grouped sidebar
db.version(4).stores({
  subjects:   '++id, parentId, name, color, createdAt',
  notes:      '++id, subjectId, title, content, createdAt, updatedAt, isPinned',
  decks:      '++id, subjectId, name, createdAt',
  flashcards: '++id, deckId, noteId, subjectId, front, back, createdAt',
  tasks:      '++id, title, category, deadline, effort, priority, isDone, createdAt, updatedAt',
  schedule:   '++id, day, time, subject, createdAt',
  studyPlan:  '++id, title, content, examDate, createdAt',
  aiCache:    'id, createdAt',
})

// v5: add room column to schedule
db.version(5).stores({
  subjects:   '++id, parentId, name, color, createdAt',
  notes:      '++id, subjectId, title, content, createdAt, updatedAt, isPinned',
  decks:      '++id, subjectId, name, createdAt',
  flashcards: '++id, deckId, noteId, subjectId, front, back, createdAt',
  tasks:      '++id, title, category, deadline, effort, priority, isDone, createdAt, updatedAt',
  schedule:   '++id, day, time, subject, room, createdAt',
  studyPlan:  '++id, title, content, examDate, createdAt',
  aiCache:    'id, createdAt',
})

// v6: add scheduleSections table; add sectionId index to schedule
db.version(6).stores({
  subjects:         '++id, parentId, name, color, createdAt',
  notes:            '++id, subjectId, title, content, createdAt, updatedAt, isPinned',
  decks:            '++id, subjectId, name, createdAt',
  flashcards:       '++id, deckId, noteId, subjectId, front, back, createdAt',
  tasks:            '++id, title, category, deadline, effort, priority, isDone, createdAt, updatedAt',
  schedule:         '++id, day, time, subject, room, sectionId, createdAt',
  scheduleSections: '++id, name, color, createdAt',
  studyPlan:        '++id, title, content, examDate, createdAt',
  aiCache:          'id, createdAt',
})

// v7: add deckGroups table; add groupId index to decks (independent of notes subjects)
db.version(7).stores({
  subjects:         '++id, parentId, name, color, createdAt',
  notes:            '++id, subjectId, title, content, createdAt, updatedAt, isPinned',
  decks:            '++id, subjectId, groupId, name, createdAt',
  flashcards:       '++id, deckId, noteId, subjectId, front, back, createdAt',
  tasks:            '++id, title, category, deadline, effort, priority, isDone, createdAt, updatedAt',
  schedule:         '++id, day, time, subject, room, sectionId, createdAt',
  scheduleSections: '++id, name, color, createdAt',
  studyPlan:        '++id, title, content, examDate, createdAt',
  deckGroups:       '++id, name, createdAt',
  aiCache:          'id, createdAt',
})

// v8: shared Subjects (stored as `courses`). Notebooks, tasks, classes, decks and study plans
// get an optional courseId. Subjects are created from existing class names and task categories.
db.version(8).stores({
  subjects:         '++id, parentId, courseId, name, color, createdAt',
  notes:            '++id, subjectId, title, content, createdAt, updatedAt, isPinned',
  courses:          '++id, name, createdAt',
  decks:            '++id, subjectId, groupId, courseId, name, createdAt',
  flashcards:       '++id, deckId, noteId, subjectId, front, back, createdAt',
  tasks:            '++id, title, category, courseId, deadline, effort, priority, isDone, createdAt, updatedAt',
  schedule:         '++id, day, time, subject, room, sectionId, courseId, createdAt',
  scheduleSections: '++id, name, color, createdAt',
  studyPlan:        '++id, title, content, examDate, courseId, createdAt',
  deckGroups:       '++id, name, createdAt',
  aiCache:          'id, createdAt',
}).upgrade((tx) => linkCoursesByName({
  courses: tx.table('courses'),
  schedule: tx.table('schedule'),
  tasks: tx.table('tasks'),
  subjects: tx.table('subjects'),
  decks: tx.table('decks'),
  deckGroups: tx.table('deckGroups'),
}))

// v9: spaced repetition. Flashcards get dueAt (null = new); every rating is logged in `reviews`
// so study stats and streaks can be computed later.
db.version(9).stores({
  subjects:         '++id, parentId, courseId, name, color, createdAt',
  notes:            '++id, subjectId, title, content, createdAt, updatedAt, isPinned',
  courses:          '++id, name, createdAt',
  decks:            '++id, subjectId, groupId, courseId, name, createdAt',
  flashcards:       '++id, deckId, noteId, subjectId, dueAt, front, back, createdAt',
  reviews:          '++id, cardId, deckId, courseId, rating, reviewedAt',
  tasks:            '++id, title, category, courseId, deadline, effort, priority, isDone, createdAt, updatedAt',
  schedule:         '++id, day, time, subject, room, sectionId, courseId, createdAt',
  scheduleSections: '++id, name, color, createdAt',
  studyPlan:        '++id, title, content, examDate, courseId, createdAt',
  deckGroups:       '++id, name, createdAt',
  aiCache:          'id, createdAt',
})

// v10: Review tab. Study sets replace decks (each deck becomes a set, cards keep their progress).
// Cards and quiz questions carry a topic; `attempts` logs every answer for weak-spot tracking.
db.version(10).stores({
  subjects:         '++id, parentId, courseId, name, color, createdAt',
  notes:            '++id, subjectId, title, content, createdAt, updatedAt, isPinned',
  courses:          '++id, name, createdAt',
  studySets:        '++id, courseId, createdAt, updatedAt',
  decks:            '++id, subjectId, groupId, courseId, name, createdAt',
  flashcards:       '++id, setId, deckId, noteId, subjectId, topic, dueAt, front, back, createdAt',
  quizQuestions:    '++id, setId, topic, createdAt',
  attempts:         '++id, setId, topic, itemType, itemId, at',
  reviews:          '++id, cardId, deckId, courseId, rating, reviewedAt',
  tasks:            '++id, title, category, courseId, deadline, effort, priority, isDone, createdAt, updatedAt',
  schedule:         '++id, day, time, subject, room, sectionId, courseId, createdAt',
  scheduleSections: '++id, name, color, createdAt',
  studyPlan:        '++id, title, content, examDate, courseId, createdAt',
  deckGroups:       '++id, name, createdAt',
  aiCache:          'id, createdAt',
}).upgrade((tx) => migrateDecksToSets({
  decks: tx.table('decks'),
  flashcards: tx.table('flashcards'),
  studySets: tx.table('studySets'),
}))

// v11: calendars imported from Google Calendar (or any .ics file), shown on the dashboard.
db.version(11).stores({
  calendarEvents:   '++id, calendar, start',
})

// v12: Notes and Study merged. Each study set belongs to a module (a note, via note.setId), and
// the old Primer / Reviewer / Practice Test / custom tabs fold into the module's notes.
export const mergeNotesAndStudy = async ({ notes, studySets, subjects }) => {
  await notes.toCollection().modify((note) => {
    const folded = foldRemovedTabs(note)
    if (!folded) return
    Object.assign(note, folded)
    delete note.moduleTabs
    delete note.studyContent
    delete note.customTabContent
  })
  await linkSetsToModules({ notes, studySets, subjects })
}

db.version(12).stores({
  notes:            '++id, subjectId, setId, title, content, createdAt, updatedAt, isPinned',
}).upgrade((tx) => mergeNotesAndStudy({
  notes: tx.table('notes'),
  studySets: tx.table('studySets'),
  subjects: tx.table('subjects'),
}))
