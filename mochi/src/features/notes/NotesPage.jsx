import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import useStore from '../../app/store/useStore'
import ModuleSidebar from './components/ModuleSidebar'
import EditorPane from './components/EditorPane'
import NotesOverview from './components/NotesOverview'
import { findFolderId, findNotebookId, migrateLegacyWorkspace, notesPath, saveLastWorkspacePath } from './notesPaths'

migrateLegacyWorkspace()

const parseId = (value) => {
  if (value == null) return null
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : NaN
}

export default function NotesPage() {
  const params = useParams()
  const navigate = useNavigate()
  const notebookId = parseId(params.notebookId)
  const noteId = parseId(params.noteId)

  if (Number.isNaN(notebookId) || Number.isNaN(noteId)) return <Navigate to="/notes" replace />

  if (notebookId === null) {
    return <NotesOverview onOpenWorkspace={(nextNotebookId, nextNoteId = null) => navigate(notesPath(nextNotebookId, nextNoteId))} />
  }

  return <NotesWorkspace notebookId={notebookId} noteId={noteId} />
}

function NotesWorkspace({ notebookId, noteId }) {
  const navigate = useNavigate()
  const { activeNoteId, subjects, loadNotes, loadSubjects, setActiveNote, setSubjectFilter } = useStore()
  const [loaded, setLoaded] = useState(false)
  // Which URL (notebook:note) has been applied to the store. Until it matches, store changes are not written back.
  const appliedUrlKey = useRef(null)
  const urlKey = `${notebookId}:${noteId}`

  useEffect(() => {
    let cancelled = false
    Promise.all([loadNotes(), loadSubjects()]).then(() => { if (!cancelled) setLoaded(true) })
    return () => { cancelled = true }
  }, [loadNotes, loadSubjects])

  const notebookExists = subjects.some((subject) => subject.id === notebookId)

  // URL → store: open the notebook and page named in the URL.
  useEffect(() => {
    if (!loaded || !notebookExists) return
    const { notes, subjects: allSubjects } = useStore.getState()
    const note = noteId == null ? null : notes.find((n) => n.id === noteId) ?? null
    const noteNotebookId = note ? findNotebookId(allSubjects, note.subjectId) : null

    if (note && noteNotebookId != null && noteNotebookId !== notebookId) {
      // The page lives in another notebook (e.g. a linked resource); open it there.
      navigate(notesPath(noteNotebookId, note.id), { replace: true })
      return
    }
    appliedUrlKey.current = urlKey
    setSubjectFilter(notebookId)
    setActiveNote(note && noteNotebookId === notebookId ? note.id : null)
    saveLastWorkspacePath(notesPath(notebookId, note && noteNotebookId === notebookId ? note.id : null))
  }, [loaded, notebookExists, notebookId, noteId, urlKey, navigate, setActiveNote, setSubjectFilter])

  // Store → URL: when a page is opened, created or deleted inside the workspace, update the address.
  const syncUrlToActiveNote = useEffectEvent((nextNoteId) => {
    if (appliedUrlKey.current !== urlKey || nextNoteId === noteId) return
    const { notes, subjects: allSubjects } = useStore.getState()
    const note = nextNoteId == null ? null : notes.find((n) => n.id === nextNoteId)
    const targetNotebookId = (note && findNotebookId(allSubjects, note.subjectId)) ?? notebookId
    // A page that vanished (deleted) replaces the history entry; opening a page adds one, so Back returns to it.
    navigate(notesPath(targetNotebookId, nextNoteId), { replace: nextNoteId == null })
  })
  useEffect(() => { syncUrlToActiveNote(activeNoteId) }, [activeNoteId])

  useEffect(() => {
    if (loaded && !notebookExists) saveLastWorkspacePath(null)
  }, [loaded, notebookExists])

  if (!loaded) {
    return <div className="flex h-full items-center justify-center" aria-busy="true" aria-label="Opening your notes" />
  }

  if (!notebookExists) return <Navigate to="/notes" replace />

  const returnToOverview = () => {
    // Stop store → URL syncing first, or clearing the open page would navigate back into this notebook.
    appliedUrlKey.current = null
    saveLastWorkspacePath(null)
    setActiveNote(null)
    setSubjectFilter(findFolderId(subjects, notebookId))
    navigate('/notes')
  }

  return (
    <div className="flex h-full flex-col">
      <div className="notes-workspace-bar">
        <button type="button" onClick={returnToOverview}>
          <ArrowLeft size={18} aria-hidden="true" /> Back to notes
        </button>
      </div>
      <div className="flex min-h-0 flex-1">
        <ModuleSidebar notebookId={notebookId} />
        <EditorPane notebookId={notebookId} />
      </div>
    </div>
  )
}
