import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Plus, Settings } from 'lucide-react'
import useStore from '../../app/store/useStore'
import LoadingMochi from '../../shared/components/LoadingMochi'
import { DAY_NAMES, dayKey, describeSession, formatClock, parseTimeRange, sessionLink, startOfDay } from '../../shared/lib/studyPlanner'
import { arrangeTasks, sortByDueDate } from '../../shared/utils/priority'
import { isDue } from '../../shared/lib/srs'
import useExamPlans from '../study/useExamPlans'
import TaskRow from '../tasks/TaskRow'
import { tasksInList } from '../tasks/taskLists'
import mochiDashboard from '../../assets/mascots/mochi-dashboard.png'

// The timetable (and its photo-reading AI) loads only when the Week view is opened.
const SchedulePage = lazy(() => import('../schedule/SchedulePage'))

const greeting = (date) => (date.getHours() < 12 ? 'Good morning' : date.getHours() < 18 ? 'Good afternoon' : 'Good evening')
const timeOf = (item) => parseTimeRange(item.time)?.start ?? Number.MAX_SAFE_INTEGER
const readArrange = () => { try { return localStorage.getItem('mochi_arrange') === 'on' } catch { return false } }

export default function TodayPage() {
  const { view } = useParams()
  const userName = useStore((s) => s.userName)
  const openSettings = useStore((s) => s.openSettings)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <main className="mochi-page today-page" data-view={view === 'week' ? 'week' : 'today'}>
      <div className="today-header">
        <img src={mochiDashboard} alt="" width="56" height="56" className="today-header__mascot" />
        <div className="min-w-0 flex-1">
          <p className="today-header__date">{now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          <h1 className="mochi-page-title today-header__title">{greeting(now)}{userName ? `, ${userName}` : ''}</h1>
        </div>
        <div className="mochi-segmented" role="tablist" aria-label="View">
          <Link role="tab" aria-selected={view !== 'week'} to="/today" className="mochi-segmented__link">Today</Link>
          <Link role="tab" aria-selected={view === 'week'} to="/today/week" className="mochi-segmented__link">Week</Link>
        </div>
        <button type="button" className="quiz-icon-btn today-header__settings" onClick={openSettings} aria-label="Settings"><Settings size={20} aria-hidden="true" /></button>
      </div>

      {view === 'week'
        ? <div className="today-week"><Suspense fallback={<LoadingMochi />}><SchedulePage /></Suspense></div>
        : <TodayList now={now} />}
    </main>
  )
}

function TodayList({ now }) {
  const navigate = useNavigate()
  const { tasks, courses, flashcards, studySets, scheduleItems, scheduleSections, createTask, updateTask } = useStore()
  const { loaded, todaySessions } = useExamPlans() // also loads tasks, decks and the schedule
  const [draft, setDraft] = useState('')
  const today = startOfDay(now)
  const arranged = readArrange()

  // Classes today, from your current term (or your newest one, or all classes if you have no terms).
  const term = scheduleSections.find((s) => s.isActive) ?? [...scheduleSections].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))[0] ?? null
  const classes = useMemo(() => scheduleItems
    .filter((item) => item.day === DAY_NAMES[now.getDay()] && (!term || item.sectionId === term.id))
    .sort((a, b) => timeOf(a) - timeOf(b)), [scheduleItems, term, now])
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const nextClass = classes.find((c) => (parseTimeRange(c.time)?.end ?? -1) > nowMinutes)

  const myDay = (arranged ? arrangeTasks : sortByDueDate)(tasksInList(tasks, 'myday', today).filter((t) => !t.isDone))
  const doneToday = tasksInList(tasks, 'myday', today).filter((t) => t.isDone).length

  const decksToReview = studySets
    .map((set) => ({ set, due: flashcards.filter((c) => c.setId === set.id && isDue(c)).length }))
    .filter((d) => d.due > 0)
    .slice(0, 3)
  const sessionSets = new Set(todaySessions.map((s) => s.studySet?.id))

  const addTask = async (e) => {
    e.preventDefault()
    if (!draft.trim()) return
    await createTask({ title: draft.trim(), myDay: dayKey(today) })
    setDraft('')
  }

  if (!loaded) return <LoadingMochi />

  return (
    <div className="today-list">
      <section aria-labelledby="classes-title">
        <h2 id="classes-title" className="today-section">Classes</h2>
        {classes.length ? (
          <ul className="study-list">
            {classes.map((c) => (
              <li key={c.id} className="today-class" data-next={c === nextClass || undefined}>
                <span className="today-class__time">{c.time || 'Time TBA'}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{c.subject || 'Class'}</span>
                {c.room && <span className="study-row__meta">{c.room}</span>}
                {c === nextClass && <span className="mochi-badge">{(parseTimeRange(c.time)?.start ?? 0) <= nowMinutes ? 'Now' : 'Next'}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="today-quiet">{scheduleItems.length ? 'No classes today.' : <>No timetable yet. <Link to="/today/week">Add your classes</Link></>}</p>
        )}
      </section>

      <section aria-labelledby="myday-title">
        <div className="study-section-head">
          <h2 id="myday-title" className="today-section">My Day</h2>
          <Link to="/tasks/myday" className="study-link">All tasks</Link>
        </div>
        {myDay.length ? (
          <ul className="task-list">
            {myDay.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                listName={task.category || null}
                today={today}
                onToggleDone={(t) => updateTask(t.id, { isDone: !t.isDone })}
                onToggleImportant={(t) => updateTask(t.id, { important: !t.important })}
                onOpen={(t) => navigate(`/tasks/myday?task=${t.id}`)}
              />
            ))}
          </ul>
        ) : (
          <p className="today-quiet">{doneToday ? `All done for today. You finished ${doneToday} task${doneToday === 1 ? '' : 's'}.` : 'Nothing planned yet. Add what you want to get done today.'}</p>
        )}
        <form onSubmit={addTask} className="tasks-add tasks-add--inline">
          <Plus size={20} aria-hidden="true" />
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a task to My Day" aria-label="Add a task to My Day" autoComplete="off" />
        </form>
      </section>

      {(todaySessions.length > 0 || decksToReview.length > 0) && (
        <section aria-labelledby="study-title">
          <div className="study-section-head">
            <h2 id="study-title" className="today-section">Study</h2>
            <Link to="/study" className="study-link">All decks</Link>
          </div>
          <ul className="study-list">
            {todaySessions.map(({ exam, studySet, session }) => (
              <li key={`${exam.id}-${session.key}`} className="study-row">
                <div className="study-row__link">
                  <span className="min-w-0 flex-1">
                    <span className="study-row__title">{exam.title}</span>
                    <span className="study-row__meta">{session.start == null ? 'Any time' : formatClock(session.start)}, {session.minutes} min. {studySet ? describeSession(session) : 'Review your notes'}</span>
                  </span>
                  {session.done ? <span className="study-row__meta">Done</span> : studySet && <Link to={sessionLink(studySet.id, session)} className="mochi-btn mochi-btn--primary mochi-btn--sm">Start</Link>}
                </div>
              </li>
            ))}
            {decksToReview.filter((d) => !sessionSets.has(d.set.id)).map(({ set, due }) => (
              <li key={set.id} className="study-row">
                <Link to={`/study/${set.id}/cards`} className="study-row__link">
                  <span className="min-w-0 flex-1">
                    <span className="study-row__title">{set.title}</span>
                    <span className="study-row__meta">{due} flashcard{due === 1 ? '' : 's'} to review</span>
                  </span>
                  <span className="study-link">Review</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {courses.length === 0 && tasks.length === 0 && studySets.length === 0 && (
        <p className="today-quiet">New here? Start in <Link to="/notes">Notes</Link>, add your classes in <Link to="/today/week">Week</Link>, or turn your notes into a deck in <Link to="/study">Study</Link>.</p>
      )}
    </div>
  )
}
