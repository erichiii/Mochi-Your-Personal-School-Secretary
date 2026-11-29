import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { MotionConfig, motion } from 'motion/react'
import Sidebar from './components/Sidebar'
import useStore from './store/useStore'
import PomodoroTimer from '../features/todo/components/PomodoroTimer'
import TaskCelebration from './components/TaskCelebration'
import Toast from './components/Toast'
import QuickCapture from './components/QuickCapture'
import Reminders from './components/Reminders'
import MobileNav from './components/MobileNav'
import LoadingMochi from '../shared/components/LoadingMochi'

// Each page loads on first visit, so the editor, PDF reader and AI code stay out of the first download.
const DashboardPage = lazy(() => import('../features/dashboard/DashboardPage'))
const NotesPage = lazy(() => import('../features/notes/NotesPage'))
const TodoPage = lazy(() => import('../features/todo/TodoPage'))
const SchedulePage = lazy(() => import('../features/schedule/SchedulePage'))
const ExamsPage = lazy(() => import('../features/exams/ExamsPage'))
const ReviewPage = lazy(() => import('../features/review/ReviewPage'))
// Sticky notes use the Tiptap editor, so they load only once a sticky note exists.
const StickyNotesLayer = lazy(() => import('../features/sticky-notes/StickyNotesLayer'))

// Fades the page in when you switch sections (Notes → Review), not when you move around inside one.
function SectionFade({ children }) {
  const section = useLocation().pathname.split('/')[1]
  return (
    <motion.div
      key={section}
      className="h-full"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}

export default function App() {
  const theme = useStore((s) => s.theme)
  const hasStickyNotes = useStore((s) => s.stickyNotes.length > 0)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        {hasStickyNotes && <Suspense fallback={null}><StickyNotesLayer /></Suspense>}
        <PomodoroTimer />
        <TaskCelebration />
        <Toast />
        <QuickCapture />
        <Reminders />
        <div
          className="mochi-app-shell flex overflow-hidden"
          style={{ background: 'var(--mochi-cream)' }}
        >
          <Sidebar />
          <div className="mochi-app-main flex-1 min-w-0 overflow-hidden">
            <Suspense fallback={<LoadingMochi />}>
              <SectionFade>
                <Routes>
                  <Route path="/" element={<Navigate to="/dashboard" replace />} />
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/notes/:notebookId?/:noteId?" element={<NotesPage />} />
                  <Route path="/todo" element={<TodoPage />} />
                  <Route path="/schedule" element={<SchedulePage />} />
                  <Route path="/exams" element={<ExamsPage />} />
                  <Route path="/review/:setId?/:tab?" element={<ReviewPage />} />
                  {/* Older links: flashcards and subjects now live in Review. */}
                  <Route path="/flashcards/*" element={<Navigate to="/review" replace />} />
                  <Route path="/subjects" element={<Navigate to="/review" replace />} />
                  <Route path="/studyplan" element={<Navigate to="/exams" replace />} />
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
              </SectionFade>
            </Suspense>
          </div>
          <MobileNav />
        </div>
      </BrowserRouter>
    </MotionConfig>
  )
}
