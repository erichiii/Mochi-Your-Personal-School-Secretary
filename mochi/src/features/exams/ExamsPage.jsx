import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, GraduationCap, Plus } from 'lucide-react'
import useStore from '../../app/store/useStore'
import PageHeader from '../../shared/components/PageHeader'
import LoadingMochi from '../../shared/components/LoadingMochi'
import ConfirmModal from '../../shared/components/ConfirmModal'
import { dayKey, describeSession, formatClock, sessionLink, startOfDay } from '../../shared/lib/studyPlanner'
import useExamPlans from './useExamPlans'

const dayLabel = (date, today) => {
  const diff = Math.round((startOfDay(date) - today) / 86_400_000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  return new Date(date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}

const countdown = (deadline, today) => {
  const days = Math.round((startOfDay(deadline) - today) / 86_400_000)
  if (days === 0) return 'today'
  if (days === 1) return 'tomorrow'
  return `in ${days} days`
}

function AddExamForm({ courses, studySets, onDone }) {
  const createTask = useStore((s) => s.createTask)
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [courseId, setCourseId] = useState('')
  const [setId, setSetId] = useState('')
  const [minDate] = useState(() => dayKey(Date.now()))

  const save = async (event) => {
    event.preventDefault()
    if (!title.trim() || !date) return
    const course = courses.find((c) => c.id === Number(courseId))
    await createTask({
      title: title.trim(),
      category: course?.name ?? '',
      deadline: new Date(`${date}T00:00:00`).getTime(),
      effort: 4,
      isExam: true,
      setId: setId ? Number(setId) : null,
    })
    onDone()
  }

  return (
    <form onSubmit={save} className="mochi-panel grid gap-3 p-5 sm:grid-cols-2">
      <label className="flex flex-col gap-1.5 sm:col-span-2">
        <span className="mochi-label">Exam</span>
        <input className="mochi-field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Biology midterm…" required autoComplete="off" />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="mochi-label">Date</span>
        <input className="mochi-field" type="date" min={minDate} value={date} onChange={(e) => setDate(e.target.value)} required />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="mochi-label">Subject</span>
        <select className="mochi-field" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
          <option value="">No subject</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 sm:col-span-2">
        <span className="mochi-label">Study set to review</span>
        <select className="mochi-field" value={setId} onChange={(e) => setSetId(e.target.value)}>
          <option value="">None yet</option>
          {studySets.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button type="submit" className="mochi-btn mochi-btn--primary"><Plus size={16} aria-hidden="true" /> Add exam</button>
        <button type="button" onClick={onDone} className="mochi-btn mochi-btn--ghost">Cancel</button>
      </div>
    </form>
  )
}

function ExamPlan({ plan, studySets, today }) {
  const { updateTask, toggleStudySession } = useStore()
  const { exam, studySet, sessions, sessionsLeft } = plan
  const todayKey = dayKey(today)

  return (
    <section className="mochi-panel flex flex-col gap-4 p-5 sm:p-6" aria-labelledby={`exam-${exam.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={`exam-${exam.id}`} className="mochi-page-title m-0 text-2xl">{exam.title}</h2>
          <p className="m-0 mt-1 text-sm" style={{ color: 'var(--mochi-text-soft)' }}>
            {new Date(exam.deadline).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}, {countdown(exam.deadline, today)}
            {exam.category ? `. ${exam.category}` : ''}
          </p>
        </div>
        {sessions.length > 0 && (
          <span className="rounded-full px-3 py-1 text-xs font-bold" style={{ background: 'var(--mochi-tint)', color: 'var(--mochi-pink-dark)' }}>
            {sessionsLeft === 0 ? 'All sessions done' : `${sessionsLeft} session${sessionsLeft === 1 ? '' : 's'} left`}
          </span>
        )}
      </div>

      <label className="flex flex-wrap items-center gap-2">
        <span className="mochi-label">Studying from</span>
        <select className="mochi-field min-w-0 flex-1 basis-48" value={exam.setId ?? ''} onChange={(e) => updateTask(exam.id, { setId: e.target.value ? Number(e.target.value) : null })}>
          <option value="">No study set yet</option>
          {studySets.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
        {!studySet && <Link to="/review/new" className="mochi-btn mochi-btn--secondary mochi-btn--sm">Make one</Link>}
      </label>

      {sessions.length === 0 ? (
        <p className="m-0 text-sm font-semibold" style={{ color: 'var(--mochi-text-soft)' }}>The exam is today. You've got this!</p>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          {sessions.map((session) => {
            const isToday = session.key === todayKey
            return (
              <li key={session.key} className="exam-session" data-today={isToday || undefined} data-done={session.done || undefined}>
                <div className="min-w-0 flex-1">
                  <p className="m-0 text-sm font-bold">
                    {dayLabel(session.date, today)}
                    <span className="font-semibold" style={{ color: 'var(--mochi-text-soft)' }}>
                      {' '}{session.start == null ? 'any time' : `at ${formatClock(session.start)}`}, {session.minutes} min
                    </span>
                  </p>
                  <p className="m-0 truncate text-sm" style={{ color: 'var(--mochi-text-soft)' }}>
                    {studySet ? describeSession(session) : session.final ? 'Go over all your notes' : 'Review your notes'}
                  </p>
                </div>
                {studySet && !session.done && (
                  <Link to={sessionLink(studySet.id, session)} className={`mochi-btn mochi-btn--sm ${isToday ? 'mochi-btn--primary' : 'mochi-btn--secondary'}`}>Start</Link>
                )}
                <button
                  type="button"
                  className="exam-session__done"
                  title={session.done ? 'Mark not done' : 'Mark done'}
                  aria-pressed={session.done}
                  aria-label={`${session.done ? 'Mark not done' : 'Mark done'}: ${dayLabel(session.date, today)} session`}
                  onClick={() => toggleStudySession(exam.id, session.key)}
                >
                  <Check size={16} aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

// Plans made by the old AI planner. Kept readable so nobody loses them.
function OlderPlans() {
  const { studyPlans, loadStudyPlans, deleteStudyPlan } = useStore()
  const [confirm, setConfirm] = useState(null)
  useEffect(() => { loadStudyPlans() }, [loadStudyPlans])

  const plans = studyPlans.map((p) => {
    try { return { ...p, data: JSON.parse(p.content) } } catch { return { ...p, data: null } }
  }).filter((p) => p.data?.days?.length)
  if (!plans.length) return null

  return (
    <section className="flex flex-col gap-3" aria-labelledby="older-plans">
      <h2 id="older-plans" className="mochi-page-title m-0 text-xl">Older AI plans</h2>
      {plans.map((plan) => (
        <details key={plan.id} className="mochi-panel px-5 py-4">
          <summary className="cursor-pointer text-base font-bold">
            {plan.title}
            {plan.examDate && <span className="font-semibold" style={{ color: 'var(--mochi-text-soft)' }}>, {new Date(plan.examDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>}
          </summary>
          {plan.data.overview && <p className="mt-3 mb-0 text-sm" style={{ color: 'var(--mochi-text-soft)' }}>{plan.data.overview}</p>}
          <ul className="mt-3 mb-0 flex list-none flex-col gap-2 p-0">
            {plan.data.days.map((day) => (
              <li key={day.date ?? day.label} className="text-sm">
                <strong>{day.label ?? day.date}</strong>{day.focus ? `: ${day.focus}` : ''}
                {day.tasks?.length > 0 && <span style={{ color: 'var(--mochi-text-soft)' }}> ({day.tasks.map((t) => t.title).join('; ')})</span>}
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setConfirm(plan)} className="mochi-btn mochi-btn--ghost mochi-btn--sm mt-3">Delete this plan</button>
        </details>
      ))}
      {confirm && (
        <ConfirmModal
          title="Delete this plan?"
          message={`"${confirm.title}" will be deleted.`}
          onConfirm={async () => { await deleteStudyPlan(confirm.id); setConfirm(null) }}
          onCancel={() => setConfirm(null)}
        />
      )}
    </section>
  )
}

export default function ExamsPage() {
  const { loaded, plans, today } = useExamPlans()
  const { studySets, courses } = useStore()
  const [adding, setAdding] = useState(false)

  if (!loaded) return <LoadingMochi />

  return (
    <main className="mochi-page">
      <div className="mochi-page__inner">
        <PageHeader
          title="Exams"
          icon={GraduationCap}
          actions={!adding && (
            <button type="button" onClick={() => setAdding(true)} className="mochi-btn mochi-btn--primary">
              <Plus size={16} aria-hidden="true" /> Add exam
            </button>
          )}
        />

        {adding && <AddExamForm courses={courses} studySets={studySets} onDone={() => setAdding(false)} />}

        {plans.length === 0 && !adding ? (
          <div className="mochi-panel flex flex-col items-center gap-3 px-6 py-12 text-center">
            <GraduationCap size={40} aria-hidden="true" style={{ color: 'var(--mochi-pink-dark)' }} />
            <p className="m-0 text-xl font-bold">No exams coming up</p>
            <p className="m-0 max-w-md text-sm" style={{ color: 'var(--mochi-text-soft)' }}>
              Add an exam and link a study set. Mochi spreads short review sessions around your classes, starting with your weakest topics.
            </p>
            <button type="button" onClick={() => setAdding(true)} className="mochi-btn mochi-btn--primary mt-2"><Plus size={16} aria-hidden="true" /> Add your first exam</button>
          </div>
        ) : (
          plans.map((plan) => <ExamPlan key={plan.exam.id} plan={plan} studySets={studySets} today={today} />)
        )}

        <OlderPlans />
      </div>
    </main>
  )
}
