// URL helpers for Notes. Paths:
//   /notes                          overview (folders + notebooks)
//   /notes/:notebookId              notebook workspace, no page open
//   /notes/:notebookId/:noteId      notebook workspace with a page open

const LAST_WORKSPACE_KEY = 'mochi.notes.lastWorkspacePath'

export const notesPath = (notebookId = null, noteId = null) => {
  if (notebookId == null) return '/notes'
  return noteId == null ? `/notes/${notebookId}` : `/notes/${notebookId}/${noteId}`
}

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

// One-time migration from the old { notebookId, noteId } storage format.
export const migrateLegacyWorkspace = () => {
  try {
    const legacy = window.localStorage.getItem('mochi.notes.workspaceNotebookId')
    if (!legacy) return
    window.localStorage.removeItem('mochi.notes.workspaceNotebookId')
    const parsed = JSON.parse(legacy)
    const saved = typeof parsed === 'object' && parsed !== null ? parsed : { notebookId: parsed, noteId: null }
    if (saved.notebookId != null && !readLastWorkspacePath()) saveLastWorkspacePath(notesPath(saved.notebookId, saved.noteId))
  } catch {
    // Ignore unreadable legacy data.
  }
}
