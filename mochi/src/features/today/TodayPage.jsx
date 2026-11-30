import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowRight, BookOpenCheck, CalendarDays, CheckCircle2, Circle, Clock3, GraduationCap, Plus, Settings } from 'lucide-react'
import useStore from '../../app/store/useStore'
import LoadingMochi from '../../shared/components/LoadingMochi'
import { DAY_NAMES, describeSession, formatClock, parseTimeRange, sessionLink, startOfDay } from '../../shared/lib/studyPlanner'
import { summarizeStudySets } from '../study/reviewSummary'
import { setPath } from '../study/studyPaths'
import useExamPlans from '../study/useExamPlans'
import { activeTasks } from '../tasks/taskLists'
import MonthCalendar from './MonthCalendar'
import ActivityTracker from './ActivityTracker'
import mochiDashboard from '../../assets/mascots/mochi-dashboard.png'

// The timetable (and its photo-reading AI) loads only when the Week view is opened.
const SchedulePage = lazy(() => import('../schedule/SchedulePage'))

const DAY = 86_400_000
const greetingFor = (date) => (date.getHours() < 12 ? 'Good morning' : date.getHours() < 18 ? 'Good afternoon' : 'Good evening')
const timeOf = (item) => parseTimeRange(item.time)?.start ?? Number.MAX_SAFE_INTEGER

const daysLeftLabel = (deadline, today) => {
  if (!Number.isFinite(deadline)) return 'No due date'
  const days = Math.round((startOfDay(deadline) - today) / DAY)
  if (days < 0) return 'Overdue'
  if (days === 0) return 'Due today'
  if (days === 1) return '1 day left'
  return `${days} days left`
}

export default function TodayPage() {
  const { view } = useParams()
  const openSettings = useStore((s) => s.openSettings)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <main className="mochi-page today-page" data-view={view === 'week' ? 'week' : 'today'}>
      <div className="today-toolbar">
        <div className="mochi-segmented" role="tablist" aria-label="View">
          <Link role="tab" aria-selected={view !== 'week'} to="/today" className="mochi-segmented__link">Today</Link>
          <Link role="tab" aria-selected={view === 'week'} to="/today/week" className="mochi-segmented__link">Week</Link>
        </div>
        <button type="button" className="quiz-icon-btn today-toolbar__settings" onClick={openSettings} aria-label="Settings"><Settings size={20} aria-hidden="true" /></button>
      </div>

      {view === 'week'
        ? <div className="today-week"><Suspense fallback={<LoadingMochi />}><SchedulePage /></Suspense></div>
        : <Dashboard now={now} />}
    </main>
  )
}

// "Good afternoon, Sam!" with the name editable in place. With no name yet, Mochi asks for one.
function Greeting({ greeting }) {
  const userName = useStore((s) => s.userName)
  const setUserName = useStore((s) => s.setUserName)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(userName)

  const save = (event) => {
    event.preventDefault()
    setUserName(draft)
    setEditing(false)
  }

  if (editing || !userName) {
    return (
      <>
        <h1 className="mochi-page-title dash-hero__title">{greeting}!</h1>
        <form onSubmit={save} className="mt-3 flex flex-wrap items-center gap-2">
          <label htmlFor="dashboard-name" className="text-sm font-semibold" style={{ color: 'var(--mochi-text-soft)' }}>What should Mochi call you?</label>
          <input id="dashboard-name" name="nickname" autoComplete="nickname" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Your name…" maxLength={40} className="mochi-field min-w-0 flex-1 basis-32" />
          <button type="submit" disabled={!draft.trim()} className="mochi-btn mochi-btn--primary">Save name</button>
          {userName && <button type="button" onClick={() => { setDraft(userName); setEditing(false) }} className="mochi-btn mochi-btn--secondary">Cancel</button>}
        </form>
      </>
    )
  }

  return (
    <h1 className="mochi-page-title dash-hero__title">
      {greeting},{' '}
      <button type="button" onClick={() => { setDraft(userName); setEditing(true) }} title="Change your name" className="dash-name">{userName}</button>!
    </h1>
  )
}

function Dashboard({ now }) {
  const { tasks, courses, studySets, flashcards, attempts, scheduleItems, scheduleSections, updateTask, loadReviewData, loadCourses } = useStore()
  const { loaded, todaySessions } = useExamPlans() // also loads tasks, decks and the schedule
  const toggleStudySession = useStore((s) => s.toggleStudySession)
  const today = startOfDay(now)
  const todayName = DAY_NAMES[now.getDay()]

  useEffect(() => { loadReviewData(); loadCourses() }, [loadReviewData, loadCourses])

  const liveTasks = useMemo(() => activeTasks(tasks, courses), [tasks, courses])

  // Tasks due by Saturday; with none, everything else that's open.
  const weekEnd = today + (7 - now.getDay()) * DAY - 1
  const open = liveTasks.filter((t) => !t.isDone)
  const dueThisWeek = open.filter((t) => Number.isFinite(t.deadline) && t.deadline <= weekEnd).sort((a, b) => a.deadline - b.deadline)
  const others = open.filter((t) => !dueThisWeek.includes(t)).sort((a, b) => (a.deadline ?? Infinity) - (b.deadline ?? Infinity))
  const shown = (dueThisWeek.length ? dueThisWeek : others).slice(0, 6)
  const taskHeading = dueThisWeek.length
    ? `You have ${dueThisWeek.length} task${dueThisWeek.length === 1 ? '' : 's'} due this week.`
    : others.length ? 'You have no tasks due this week. Want to stay ahead?' : 'Wohoo! Your task list is clear.'

  // Classes today, from your current term (or your newest one, or all classes if you have no terms).
  const term = scheduleSections.find((s) => s.isActive) ?? [...scheduleSections].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))[0] ?? null
  const classes = scheduleItems
    .filter((item) => item.day === todayName && (!term || item.sectionId === term.id))
    .sort((a, b) => timeOf(a) - timeOf(b))
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const nextClass = classes.find((c) => (parseTimeRange(c.time)?.end ?? -1) > nowMinutes)

  const studySummary = useMemo(() => summarizeStudySets({ studySets, flashcards, attempts, courses }), [studySets, flashcards, attempts, courses])

  if (!loaded) return <LoadingMochi />

  return (
    <div className="dash">
      <div className="dash-top">
        <section className="mochi-panel dash-hero">
          <div className="flex items-start gap-4">
            <img src={mochiDashboard} alt="Mochi relaxing at a school desk" width="112" height="112" className="dash-hero__mascot" />
            <div className="min-w-0 flex-1 pt-2">
              <Greeting greeting={greetingFor(now)} />
              <p className="dash-card__sub">Here is your school desk for {todayName}.</p>
            </div>
          </div>

          <div className="dash-hero__tasks">
            <Link to="/tasks/planned" className="dash-hero__heading">
              <CheckCircle2 size={25} aria-hidden="true" />
              <span className="mochi-page-title">{taskHeading}</span>
              <ArrowRight size={26} aria-hidden="true" className="dash-arrow" />
            </Link>
            {shown.length ? (
              <ul className="dash-tasks">
                {shown.map((task) => (
                  <li key={task.id}>
                    <button type="button" className="dash-tasks__check" onClick={() => updateTask(task.id, { isDone: true })} title="Mark task complete" aria-label={`Mark ${task.title || 'task'} complete`}>
                      <Circle size={18} strokeWidth={2.4} aria-hidden="true" />
                    </button>
                    <Link to={`/tasks/planned?task=${task.id}`} className="dash-tasks__link">
                      <span className="min-w-0 flex-1 truncate font-semibold">{task.title || 'Untitled task'}</span>
                      {task.category && <span className="dash-tasks__subject">{task.category}</span>}
                      <span className="dash-tasks__due">{daysLeftLabel(task.deadline, today)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dash-card__sub">Use your time productively or rest as needed. Good job!</p>
            )}
          </div>
        </section>

        <section className="mochi-panel dash-card" aria-labelledby="today-schedule-title">
          <div className="dash-card__head">
            <CalendarDays size={26} aria-hidden="true" className="dash-icon" />
            <h2 id="today-schedule-title" className="mochi-page-title dash-card__title">Your schedule today <span className="dash-accent">({todayName})</span></h2>
          </div>
          {classes.length ? (
            <ul className="dash-classes">
              {classes.map((item) => (
                <li key={item.id}>
                  <Link to="/today/week" className="dash-class">
                    <span className="dash-class__time">{item.time || 'Time TBA'}</span>
                    <span className="min-w-0 flex-1 font-bold">{item.subject || 'Class'}</span>
                    {item === nextClass && <span className="mochi-badge">{(parseTimeRange(item.time)?.start ?? 0) <= nowMinutes ? 'Now' : 'Next'}</span>}
                    <ArrowRight size={20} aria-hidden="true" className="dash-arrow" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Link to="/today/week" className="dash-empty">
              <Clock3 size={28} aria-hidden="true" />
              <strong>{scheduleItems.length ? 'No classes today' : 'No timetable yet'}</strong>
              <span>{scheduleItems.length ? 'Enjoy the breather, or add a class in Week.' : 'Add your classes in Week and they’ll show up here.'}</span>
            </Link>
          )}
        </section>
      </div>

      <div className="dash-bottom">
        <MonthCalendar tasks={liveTasks} today={today} />
        <div className="dash-side">
          <ActivityTracker attempts={attempts} tasks={tasks} today={today} />
          {todaySessions.length > 0 && (
            <section className="mochi-panel dash-card" aria-labelledby="sessions-today-title">
              <div className="dash-card__head">
                <GraduationCap size={28} aria-hidden="true" className="dash-icon" />
                <h2 id="sessions-today-title" className="mochi-page-title dash-card__title">Study sessions today</h2>
                <Link to="/study" className="mochi-btn mochi-btn--ghost mochi-btn--sm">All exams</Link>
              </div>
              <ul className="study-list">
                {todaySessions.map(({ exam, studySet, session }) => (
                  <li key={`${exam.id}-${session.key}`} className="study-row dash-session" data-done={session.done || undefined}>
                    <button
                      type="button"
                      className="task-row__check"
                      aria-pressed={session.done}
                      aria-label={`${session.done ? 'Mark not done' : 'Mark done'}: ${exam.title} session`}
                      onClick={() => toggleStudySession(exam.id, session.key)}
                    >
                      <CheckCircle2 size={14} aria-hidden="true" />
                    </button>
                    <span className="min-w-0 flex-1">
                      <span className="study-row__title">{exam.title}: {studySet ? describeSession(session) : 'Review your notes'}</span>
                      <span className="study-row__meta">{session.start == null ? 'Any time' : formatClock(session.start)}, {session.minutes} min</span>
                    </span>
                    {studySet && !session.done && <Link to={sessionLink(studySet.id, session)} className="mochi-btn mochi-btn--primary mochi-btn--sm">Start</Link>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <StudyToday summary={studySummary} />
        </div>
      </div>
    </div>
  )
}

// One line that links the dashboard to Study: what's due and the weakest topic.
function StudyToday({ summary }) {
  const { rows, totalDue, weakest } = summary
  const mostDue = rows.reduce((best, r) => (r.due > (best?.due ?? 0) ? r : best), null)

  let title = 'Turn your notes into flashcards'
  let detail = 'Open a module in Study and use its Flashcards or Quiz tab.'
  if (rows.length) {
    title = totalDue ? `${totalDue} flashcard${totalDue === 1 ? '' : 's'} due today` : 'You’re caught up on flashcards'
    detail = weakest ? `Needs practice: ${weakest.weak[0]} in ${weakest.studySet.title}` : 'Take a quiz and Mochi will spot the topics that need work.'
  }

  return (
    <section className="mochi-panel dash-card dash-study" aria-labelledby="study-today-title">
      <BookOpenCheck size={30} aria-hidden="true" className="dash-icon" />
      <div className="min-w-0 flex-1 basis-60">
        <h2 id="study-today-title" className="mochi-page-title dash-card__title">{title}</h2>
        <p className="dash-card__sub">{detail}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {!rows.length && <Link to="/study" className="mochi-btn mochi-btn--primary"><Plus size={16} aria-hidden="true" /> Open a notebook</Link>}
        {weakest && <Link to={setPath(weakest.studySet.id, 'quiz', '?focus=weak')} className="mochi-btn mochi-btn--secondary">Practice weak spots</Link>}
        {mostDue && <Link to={setPath(mostDue.studySet.id, 'cards')} className="mochi-btn mochi-btn--primary">Study cards</Link>}
        {rows.length > 0 && !mostDue && !weakest && <Link to="/study" className="mochi-btn mochi-btn--secondary">Open Study</Link>}
      </div>
    </section>
  )
}
