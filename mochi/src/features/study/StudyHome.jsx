import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronRight, Plus } from 'lucide-react'
import useStore from '../../app/store/useStore'
import LoadingMochi from '../../shared/components/LoadingMochi'
import { dayKey, describeSession, formatClock, sessionLink, startOfDay } from '../../shared/lib/studyPlanner'
import { summarizeStudySets } from './reviewSummary'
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
        {!studySet && <p className="study-row__note">No deck linked yet. Link one in <Link to={`/tasks/exams?task=${exam.id}`}>the exam’s details</Link> so sessions use your cards and quiz.</p>}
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

export default function StudyHome() {
  const { loaded, plans, today } = useExamPlans()
  const { studySets, flashcards, quizQuestions, attempts, courses } = useStore()
  const { rows } = useMemo(
    () => summarizeStudySets({ studySets, flashcards, attempts, courses, quizQuestions }),
    [studySets, flashcards, attempts, courses, quizQuestions],
  )

  if (!loaded) return <LoadingMochi />

  return (
    <main className="mochi-page">
      <div className="mochi-page__inner study-inner">
        <header className="study-header">
          <h1 className="mochi-page-title">Study</h1>
          <Link to="/study/new" className="mochi-btn mochi-btn--primary"><Plus size={16} aria-hidden="true" /> New deck</Link>
        </header>

        {plans.length > 0 && (
          <section aria-labelledby="exams-title">
            <div className="study-section-head">
              <h2 id="exams-title">Coming up</h2>
              <Link to="/tasks/exams" className="study-link">Add exam</Link>
            </div>
            <ul className="study-list">{plans.map((plan) => <ExamRow key={plan.exam.id} plan={plan} today={today} />)}</ul>
          </section>
        )}

        <section aria-labelledby="decks-title">
          <div className="study-section-head">
            <h2 id="decks-title">Decks</h2>
            {plans.length === 0 && <Link to="/tasks/exams" className="study-link">Add an exam</Link>}
          </div>
          {rows.length === 0 ? (
            <div className="study-empty">
              <p className="m-0 font-bold">Make your first deck</p>
              <p className="m-0 text-sm">Pick a notebook or a PDF. Mochi turns it into flashcards or a quiz, sorted by topic.</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Link to="/study/new?kind=cards" className="mochi-btn mochi-btn--primary">Flashcards</Link>
                <Link to="/study/new?kind=quiz" className="mochi-btn mochi-btn--secondary">Quiz</Link>
              </div>
            </div>
          ) : (
            <ul className="study-list">
              {rows.map(({ studySet, course, due, cardCount, questionCount }) => (
                <li key={studySet.id} className="study-row">
                  <Link to={`/study/${studySet.id}`} className="study-row__link">
                    <span className="min-w-0 flex-1">
                      <span className="study-row__title">{studySet.title}</span>
                      <span className="study-row__meta">
                        {[course?.name, cardCount && `${cardCount} card${cardCount === 1 ? '' : 's'}`, questionCount && `${questionCount} question${questionCount === 1 ? '' : 's'}`].filter(Boolean).join(' · ') || 'Empty'}
                      </span>
                    </span>
                    {due > 0 && <span className="study-row__due">{due} to review</span>}
                    <ChevronRight size={18} aria-hidden="true" className="study-row__chevron" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  )
}
