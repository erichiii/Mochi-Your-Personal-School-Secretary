// URL helpers for Study (notes, resources, flashcards and quiz all live here). Paths:
//   /study                                  overview (folders + notebooks)
//   /study/:notebookId                      notebook workspace, no module open
//   /study/:notebookId/:noteId              a module, on its Notes tab
//   /study/:notebookId/:noteId/:tab         a module on another tab (resources | cards | quiz)
//   /study/set/:setId/:tab?                 resolves a study set to the module that owns it

export const MODULE_TABS = ['notes', 'resources', 'cards', 'quiz']

const LAST_WORKSPACE_KEY = 'mochi.study.lastWorkspacePath'
const OLD_NOTES_KEY = 'mochi.notes.lastWorkspacePath'

export const studyPath = (notebookId = null, noteId = null, tab = 'notes') => {
  if (notebookId == null) return '/study'
  if (noteId == null) return `/study/${notebookId}`
  return tab && tab !== 'notes' ? `/study/${notebookId}/${noteId}/${tab}` : `/study/${notebookId}/${noteId}`
}

// Links that only know a study set (exam sessions, Today) go through this; StudyPage finds the module.
export const setPath = (setId, tab = 'cards', query = '') => `/study/set/${setId}/${tab}${query}`

const parentOf = (subjects, subject) =>
  subject?.parentId == null ? null : subjects.find((s) => s.id === subject.parentId) ?? null

// The top-level folder a subject lives under (a top-level subject is its own folder).
export const findFolderId = (subjects, subjectId) => {
  let subject = subjects.find((s) => s.id === subjectId) ?? null
  while (subject && parentOf(subjects, subject)) subject = parentOf(subjects, subject)
  return subject?.id ?? null
}

// The notebook a subject belongs to: the ancestor sitting directly inside a folder.
// A folder with no notebooks inside acts as its own notebook (same as the overview).
export const findNotebookId = (subjects, subjectId) => {
  let subject = subjects.find((s) => s.id === subjectId) ?? null
  while (subject) {
    const parent = parentOf(subjects, subject)
    if (!parent || !parentOf(subjects, parent)) return subject.id
    subject = parent
  }
  return null
}

export const readLastWorkspacePath = () => {
  try {
    return window.localStorage.getItem(LAST_WORKSPACE_KEY)
  } catch {
    return null
  }
}

export const saveLastWorkspacePath = (path) => {
  try {
    if (path) window.localStorage.setItem(LAST_WORKSPACE_KEY, path)
    else window.localStorage.removeItem(LAST_WORKSPACE_KEY)
  } catch {
    // Storage can be unavailable (private mode); reopening the last notebook is only a convenience.
  }
}

// One-time move of the notebook you had open in the old Notes page.
export const migrateLegacyWorkspace = () => {
  try {
    const old = window.localStorage.getItem(OLD_NOTES_KEY)
    if (!old) return
    window.localStorage.removeItem(OLD_NOTES_KEY)
    if (!readLastWorkspacePath()) saveLastWorkspacePath(old.replace(/^\/notes/, '/study'))
  } catch {
    // Ignore unreadable legacy data.
  }
}
