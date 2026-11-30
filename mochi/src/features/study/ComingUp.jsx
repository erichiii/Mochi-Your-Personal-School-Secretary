import { Link } from 'react-router-dom'
import { Check, ChevronRight } from 'lucide-react'
import useStore from '../../app/store/useStore'
import { dayKey, describeSession, formatClock, sessionLink, startOfDay } from '../../shared/lib/studyPlanner'
import useExamPlans from './useExamPlans'

const countdown = (deadline, today) => {
  const days = Math.round((startOfDay(deadline) - today) / 86_400_000)
  return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`
}

const sessionDay = (date, today) => {
  const days = Math.round((startOfDay(date) - today) / 86_400_000)
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return new Date(date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}

// One upcoming exam: when it is, and its study sessions (open the row to see them all).
function ExamRow({ plan, today }) {
  const toggleStudySession = useStore((s) => s.toggleStudySession)
  const { exam, studySet, sessions } = plan
  const next = sessions.find((s) => !s.done)
  const isToday = next?.key === dayKey(today)

  return (
    <li className="study-row study-row--exam">
      <details>
        <summary>
          <span className="min-w-0 flex-1">
            <span className="study-row__title">{exam.title}</span>
            <span className="study-row__meta">
              {countdown(exam.deadline, today)}
              {next ? `. Next: ${sessionDay(next.date, today)}, ${studySet ? describeSession(next).toLowerCase() : 'review your notes'}` : sessions.length ? '. All sessions done' : ''}
            </span>
          </span>
          {isToday && studySet && <Link to={sessionLink(studySet.id, next)} className="mochi-btn mochi-btn--primary mochi-btn--sm" onClick={(e) => e.stopPropagation()}>Start</Link>}
          <ChevronRight size={18} aria-hidden="true" className="study-row__chevron" />
        </summary>
        {!studySet && <p className="study-row__note">No module linked yet. Link one in <Link to={`/tasks/exams?task=${exam.id}`}>the exam’s details</Link> so sessions use its cards and quiz.</p>}
        <ol className="study-sessions">
          {sessions.map((s) => (
            <li key={s.key} data-done={s.done || undefined}>
              <button type="button" className="task-row__check task-row__check--sm" data-checked={s.done || undefined} aria-pressed={s.done} onClick={() => toggleStudySession(exam.id, s.key)} aria-label={`${s.done ? 'Mark not done' : 'Mark done'}: ${sessionDay(s.date, today)}`}>
                <Check size={11} aria-hidden="true" />
              </button>
              <span className="min-w-0 flex-1">
                <strong>{sessionDay(s.date, today)}</strong>
                <span className="study-row__meta">{s.start == null ? 'Any time' : formatClock(s.start)}, {s.minutes} min. {studySet ? describeSession(s) : 'Review your notes'}</span>
              </span>
              {studySet && !s.done && <Link to={sessionLink(studySet.id, s)} className="study-link">Start</Link>}
            </li>
          ))}
          {sessions.length === 0 && <li className="study-row__meta">The exam is today. Good luck!</li>}
        </ol>
      </details>
    </li>
  )
}

// Upcoming exams and their study sessions. Hidden when there are none.
export default function ComingUp() {
  const { loaded, plans, today } = useExamPlans()
  if (!loaded || plans.length === 0) return null
  return (
    <section className="study-coming-up" aria-labelledby="exams-title">
      <div className="study-section-head">
        <h2 id="exams-title">Coming up</h2>
        <Link to="/tasks/exams" className="study-link">Add exam</Link>
      </div>
      <ul className="study-list">{plans.map((plan) => <ExamRow key={plan.exam.id} plan={plan} today={today} />)}</ul>
    </section>
  )
}
