import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import useStore from '../../app/store/useStore'
import LoadingMochi from '../../shared/components/LoadingMochi'
import StudyOverview from './StudyOverview'
import StudyWorkspace from './StudyWorkspace'
import { MODULE_TABS, findNotebookId, migrateLegacyWorkspace, studyPath } from './studyPaths'

migrateLegacyWorkspace()

const parseId = (value) => {
  if (value == null) return null
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : NaN
}

// /study                                 folders and notebooks
// /study/:notebookId/:noteId?/:tab?      a notebook; a module with Notes · Resources · Flashcards · Quiz
// /study/set/:setId/:tab?                a study set's module (links from exams and Today)
export default function StudyPage() {
  const params = useParams()
  const navigate = useNavigate()

  if (params.notebookId == null) {
    return <StudyOverview onOpenWorkspace={(nextNotebookId, nextNoteId = null) => navigate(studyPath(nextNotebookId, nextNoteId))} />
  }
  if (params.notebookId === 'set') return <SetRedirect setId={parseId(params.noteId)} tab={params.tab} />
  if (params.notebookId === 'new') return <Navigate to="/study" replace />
  // Old deck links: /study/:setId/cards and /study/:setId/quiz.
  if (params.noteId === 'cards' || params.noteId === 'quiz') return <SetRedirect setId={parseId(params.notebookId)} tab={params.noteId} />

  const notebookId = parseId(params.notebookId)
  const noteId = parseId(params.noteId)
  if (Number.isNaN(notebookId) || Number.isNaN(noteId)) return <Navigate to="/study" replace />
  if (params.tab && (!MODULE_TABS.includes(params.tab) || noteId == null)) return <Navigate to={studyPath(notebookId, noteId)} replace />

  return <StudyWorkspace notebookId={notebookId} noteId={noteId} tab={params.tab ?? 'notes'} />
}

// Finds the module a study set belongs to and opens it on the same tab, keeping ?topic= and ?focus=.
function SetRedirect({ setId, tab }) {
  const { search } = useLocation()
  const [target, setTarget] = useState(null)

  useEffect(() => {
    let cancelled = false
    const { loadNotes, loadSubjects } = useStore.getState()
    Promise.all([loadNotes(), loadSubjects()]).then(() => {
      if (cancelled) return
      const { notes, subjects } = useStore.getState()
      const note = notes.find((n) => n.setId === setId)
      const notebookId = note ? findNotebookId(subjects, note.subjectId) : null
      const moduleTab = tab === 'quiz' ? 'quiz' : 'cards'
      setTarget(note && notebookId != null ? `${studyPath(notebookId, note.id, moduleTab)}${search}` : '/study')
    })
    return () => { cancelled = true }
  }, [setId, tab, search])

  if (Number.isNaN(setId) || setId == null) return <Navigate to="/study" replace />
  return target ? <Navigate to={target} replace /> : <LoadingMochi />
}
