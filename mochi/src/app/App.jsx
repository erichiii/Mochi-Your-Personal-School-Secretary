import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom'
import { MotionConfig, motion } from 'motion/react'
import Sidebar from './components/Sidebar'
import useStore from './store/useStore'
import PomodoroTimer from '../features/tasks/PomodoroTimer'
import TaskCelebration from './components/TaskCelebration'
import Toast from './components/Toast'
import QuickCapture from './components/QuickCapture'
import Reminders from './components/Reminders'
import SettingsDialog from './components/SettingsDialog'
import MobileNav from './components/MobileNav'
import LoadingMochi from '../shared/components/LoadingMochi'

// Each page loads on first visit, so the editor, PDF reader and AI code stay out of the first download.
const TodayPage = lazy(() => import('../features/today/TodayPage'))
const StudyPage = lazy(() => import('../features/study/StudyPage'))
const TasksPage = lazy(() => import('../features/tasks/TasksPage'))
// Sticky notes use the Tiptap editor, so they load only once a sticky note exists.
const StickyNotesLayer = lazy(() => import('../features/sticky-notes/StickyNotesLayer'))

// Fades the page in when you switch sections (Notes → Study), not when you move around inside one.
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

// Older addresses (bookmarks, the installed app's shortcuts) still land somewhere sensible.
function OldReviewLink() {
  const { setId, tab } = useParams()
  if (!setId || setId === 'new') return <Navigate to="/study" replace />
  return <Navigate to={`/study/set/${setId}/${tab === 'quiz' ? 'quiz' : 'cards'}${window.location.search}`} replace />
}

// Notes became part of Study; notebook and page ids are unchanged.
function OldNotesLink() {
  const { notebookId, noteId } = useParams()
  return <Navigate to={['/study', notebookId, noteId].filter(Boolean).join('/')} replace />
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
        <SettingsDialog />
        <Reminders />
        <div className="mochi-app-shell flex overflow-hidden" style={{ background: 'var(--mochi-cream)' }}>
          <Sidebar />
          <div className="mochi-app-main flex-1 min-w-0 overflow-hidden">
            <Suspense fallback={<LoadingMochi />}>
              <SectionFade>
                <Routes>
                  <Route path="/" element={<Navigate to="/today" replace />} />
                  <Route path="/today/:view?" element={<TodayPage />} />
                  <Route path="/study/:notebookId?/:noteId?/:tab?" element={<StudyPage />} />
                  <Route path="/tasks/:list?" element={<TasksPage />} />

                  <Route path="/notes/:notebookId?/:noteId?" element={<OldNotesLink />} />
                  <Route path="/dashboard" element={<Navigate to="/today" replace />} />
                  <Route path="/schedule" element={<Navigate to="/today/week" replace />} />
                  <Route path="/todo" element={<Navigate to="/tasks" replace />} />
                  <Route path="/exams" element={<Navigate to="/study" replace />} />
                  <Route path="/studyplan" element={<Navigate to="/study" replace />} />
                  <Route path="/review/:setId?/:tab?" element={<OldReviewLink />} />
                  <Route path="/flashcards/*" element={<Navigate to="/study" replace />} />
                  <Route path="/subjects" element={<Navigate to="/study" replace />} />
                  <Route path="*" element={<Navigate to="/today" replace />} />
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
