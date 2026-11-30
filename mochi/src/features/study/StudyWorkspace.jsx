import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { ArrowLeft, MessageCircle, Sparkles } from 'lucide-react'
import { Navigate, useNavigate } from 'react-router-dom'
import useStore from '../../app/store/useStore'
import ModuleSidebar from './module/ModuleSidebar'
import EditorPane from './module/EditorPane'
import LoadingMochi from '../../shared/components/LoadingMochi'
import { findFolderId, findNotebookId, saveLastWorkspacePath, studyPath } from './studyPaths'
import ReviewSetup from './review/ReviewSetup'
import SessionBar from './review/SessionBar'
import AskMochiPanel from './review/AskMochiPanel'
import { findSession } from '../../shared/lib/reviewPlan'

const CHAT_KEY = 'mochi_ask_open'
const readChatOpen = () => { try { return localStorage.getItem(CHAT_KEY) === 'on' } catch { return false } }

// One notebook: its modules on the left, the open module on the right.
export default function StudyWorkspace({ notebookId, noteId, tab }) {
  const navigate = useNavigate()
  const { activeNoteId, notes, subjects, loadNotes, loadSubjects, loadReviewData, loadTasks, setActiveNote, setSubjectFilter } = useStore()
  const [loaded, setLoaded] = useState(false)
  const [setupOpen, setSetupOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(readChatOpen)
  // Which URL (notebook:note) has been applied to the store. Until it matches, store changes are not written back.
  const appliedUrlKey = useRef(null)
  const urlKey = `${notebookId}:${noteId}`

  useEffect(() => {
    let cancelled = false
    Promise.all([loadNotes(), loadSubjects(), loadReviewData(), loadTasks()]).then(() => { if (!cancelled) setLoaded(true) })
    return () => { cancelled = true }
  }, [loadNotes, loadSubjects, loadReviewData, loadTasks])

  const notebookExists = subjects.some((subject) => subject.id === notebookId)

  // URL → store: open the notebook and module named in the URL.
  useEffect(() => {
    if (!loaded || !notebookExists) return
    const { notes, subjects: allSubjects } = useStore.getState()
    const note = noteId == null ? null : notes.find((n) => n.id === noteId) ?? null
    const noteNotebookId = note ? findNotebookId(allSubjects, note.subjectId) : null

    if (note && noteNotebookId != null && noteNotebookId !== notebookId) {
      // The module lives in another notebook (e.g. a linked resource); open it there.
      navigate(studyPath(noteNotebookId, note.id, tab), { replace: true })
      return
    }
    const openId = note && noteNotebookId === notebookId ? note.id : null
    appliedUrlKey.current = urlKey
    setSubjectFilter(notebookId)
    setActiveNote(openId)
    saveLastWorkspacePath(studyPath(notebookId, openId))
  }, [loaded, notebookExists, notebookId, noteId, tab, urlKey, navigate, setActiveNote, setSubjectFilter])

  // Store → URL: when a module is opened, created or deleted inside the workspace, update the address.
  const syncUrlToActiveNote = useEffectEvent((nextNoteId) => {
    if (appliedUrlKey.current !== urlKey || nextNoteId === noteId) return
    const { notes, subjects: allSubjects } = useStore.getState()
    const note = nextNoteId == null ? null : notes.find((n) => n.id === nextNoteId)
    const targetNotebookId = (note && findNotebookId(allSubjects, note.subjectId)) ?? notebookId
    // A module that vanished (deleted) replaces the history entry; opening one adds one, so Back returns to it.
    navigate(studyPath(targetNotebookId, nextNoteId), { replace: nextNoteId == null })
  })
  useEffect(() => { syncUrlToActiveNote(activeNoteId) }, [activeNoteId])

  useEffect(() => {
    if (loaded && !notebookExists) saveLastWorkspacePath(null)
  }, [loaded, notebookExists])

  if (!loaded) return <LoadingMochi label="Opening your notebook…" />
  if (!notebookExists) return <Navigate to="/study" replace />

  const returnToOverview = () => {
    // Stop store → URL syncing first, or clearing the open module would navigate back into this notebook.
    appliedUrlKey.current = null
    saveLastWorkspacePath(null)
    setActiveNote(null)
    setSubjectFilter(findFolderId(subjects, notebookId))
    navigate('/study')
  }

  const changeTab = (nextTab) => {
    if (noteId != null) navigate(studyPath(notebookId, noteId, nextTab), { replace: true })
  }

  const openModule = (targetId, nextTab) => {
    if (targetId === noteId) changeTab(nextTab)
    else navigate(studyPath(notebookId, targetId, nextTab))
  }

  const showChat = (open) => {
    setChatOpen(open)
    try { localStorage.setItem(CHAT_KEY, open ? 'on' : 'off') } catch { /* only a preference */ }
  }

  const notebook = subjects.find((s) => s.id === notebookId)
  const activeNote = noteId != null && activeNoteId === noteId ? notes.find((n) => n.id === noteId) ?? null : null
  const session = activeNote ? findSession(subjects, activeNote.id) : null
  const shownTab = activeNote ? tab : 'notes'

  return (
    <div className="flex h-full flex-col">
      <div className="notes-workspace-bar">
        <button type="button" onClick={returnToOverview}>
          <ArrowLeft size={18} aria-hidden="true" /> All notebooks
        </button>
        <span className="flex-1" />
        {!notebook?.review && (
          <button type="button" onClick={() => setSetupOpen(true)}>
            <Sparkles size={16} aria-hidden="true" /> Review with Mochi
          </button>
        )}
        {activeNote && (
          <button type="button" onClick={() => showChat(!chatOpen)} aria-pressed={chatOpen}>
            <MessageCircle size={16} aria-hidden="true" /> Ask Mochi
          </button>
        )}
      </div>
      <div className="flex min-h-0 flex-1">
        <ModuleSidebar notebookId={notebookId} onOpenModule={openModule} onNewReview={() => setSetupOpen(true)} />
        <div className="flex min-w-0 flex-1 flex-col">
          {session && <SessionBar key={activeNote.id} found={session} note={activeNote} tab={shownTab} onOpen={openModule} />}
          <EditorPane notebookId={notebookId} tab={shownTab} onTabChange={changeTab} />
        </div>
        {chatOpen && activeNote && <AskMochiPanel key={activeNote.id} note={activeNote} onClose={() => showChat(false)} />}
      </div>
      {setupOpen && (
        <ReviewSetup
          notebookId={notebookId}
          onClose={() => setSetupOpen(false)}
          onStarted={(firstId) => { setSetupOpen(false); navigate(studyPath(notebookId, firstId, 'notes')) }}
        />
      )}
    </div>
  )
}
