import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import useStore from './store/useStore'
import PomodoroTimer from '../features/todo/components/PomodoroTimer'
import TaskCelebration from './components/TaskCelebration'
import LoadingMochi from '../shared/components/LoadingMochi'

// Each page loads on first visit, so the editor, PDF reader and AI code stay out of the first download.
const DashboardPage = lazy(() => import('../features/dashboard/DashboardPage'))
const NotesPage = lazy(() => import('../features/notes/NotesPage'))
const TodoPage = lazy(() => import('../features/todo/TodoPage'))
const SchedulePage = lazy(() => import('../features/schedule/SchedulePage'))
const StudyPlanPage = lazy(() => import('../features/study-plan/StudyPlanPage'))
const ReviewPage = lazy(() => import('../features/review/ReviewPage'))
// Sticky notes use the Tiptap editor, so they load only once a sticky note exists.
const StickyNotesLayer = lazy(() => import('../features/sticky-notes/StickyNotesLayer'))

export default function App() {
  const theme = useStore((s) => s.theme)
  const hasStickyNotes = useStore((s) => s.stickyNotes.length > 0)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  return (
    <BrowserRouter>
      {hasStickyNotes && <Suspense fallback={null}><StickyNotesLayer /></Suspense>}
      <PomodoroTimer />
      <TaskCelebration />
      <div
        className="mochi-app-shell flex h-screen overflow-hidden"
        style={{ background: 'var(--mochi-cream)' }}
      >
        <Sidebar />
        <div className="flex-1 min-w-0 overflow-hidden" style={{ height: '100vh' }}>
          <Suspense fallback={<LoadingMochi />}>
            <Routes>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/notes/:notebookId?/:noteId?" element={<NotesPage />} />
              <Route path="/todo" element={<TodoPage />} />
              <Route path="/schedule" element={<SchedulePage />} />
              <Route path="/studyplan" element={<StudyPlanPage />} />
              <Route path="/review/:setId?/:tab?" element={<ReviewPage />} />
              {/* Older links: flashcards and subjects now live in Review. */}
              <Route path="/flashcards/*" element={<Navigate to="/review" replace />} />
              <Route path="/subjects" element={<Navigate to="/review" replace />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </Suspense>
        </div>
      </div>
    </BrowserRouter>
  )
}
