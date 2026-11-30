import { useState } from 'react'
import { ArrowRight, Check, Loader2, Sparkles } from 'lucide-react'
import useStore from '../../../app/store/useStore'
import { aiAvailable, generateSessionLesson } from '../../../shared/lib/gemini'
import { parseMarkdownWithMath } from '../../../shared/lib/markdown'
import { formatMinutes, isSessionDone, quizScore, recapText } from '../../../shared/lib/reviewPlan'
import { materialFallback } from './reviewText'

// Above a review session's module: where you are in the plan and the one thing to do next
// (read the lesson, take the quiz, then go over your mistakes and start the next session).
export default function SessionBar({ found, note, tab, onOpen }) {
  const { notes, tasks, quizQuestions, attempts, writeLesson, setSessionDone } = useStore()
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')
  const { notebook, plan, session, index } = found
  const total = plan.sessions.length
  const task = tasks.find((t) => t.id === plan.taskId) ?? null
  const done = isSessionDone(session, task)
  const noteFor = (s) => notes.find((n) => n.id === s.noteId) ?? null

  const scoreFor = (s) => {
    const setId = noteFor(s)?.setId
    if (setId == null) return null
    return quizScore(quizQuestions.filter((q) => q.setId === setId), attempts.filter((a) => a.setId === setId))
  }
  const score = scoreFor(session)
  const quizFinished = score && score.total > 0 && score.answered === score.total
  const nextIndex = plan.sessions.findIndex((s, i) => i > index && noteFor(s))
  const next = nextIndex >= 0 ? plan.sessions[nextIndex] : null

  // Lessons open with the last quiz's mistakes; the final session goes over every session's.
  const writeLessonFor = async (target, targetIndex) => {
    const final = targetIndex === total - 1 && total > 1
    const recapFor = (s, i) => {
      const sc = scoreFor(s)
      return sc?.answered ? { label: `Session ${i + 1} (${s.title})`, score: sc, mistakes: sc.mistakes } : null
    }
    const recaps = final
      ? plan.sessions.slice(0, targetIndex).map(recapFor)
      : targetIndex > 0 ? [recapFor(plan.sessions[targetIndex - 1], targetIndex - 1)] : []
    const lesson = await generateSessionLesson({
      goal: plan.goal,
      number: targetIndex + 1,
      total,
      session: target,
      material: plan.sourceText || materialFallback,
      recap: recapText(recaps),
      final,
    })
    await writeLesson(target.noteId, parseMarkdownWithMath(lesson))
  }

  const run = async (label, work) => {
    setBusy(label)
    setError('')
    try {
      await work()
    } catch (e) {
      setError(e.message || 'Mochi couldn’t finish that. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  const writeThisLesson = () => run('Writing your lesson…', () => writeLessonFor(session, index))

  const goToNext = () => run(score?.mistakes.length ? 'Going over your mistakes…' : 'Writing the next lesson…', async () => {
    if (!done) await setSessionDone(notebook.id, session.noteId, true, quizFinished ? { correct: score.correct, answered: score.answered } : undefined)
    if (!next) return
    if (!noteFor(next)?.lessonAt) await writeLessonFor(next, nextIndex)
    onOpen(next.noteId, 'notes')
  })

  const finishReview = () => run('Saving…', () => setSessionDone(notebook.id, session.noteId, true, quizFinished ? { correct: score.correct, answered: score.answered } : undefined))

  const toggleDone = () => run(null, () => setSessionDone(notebook.id, session.noteId, !done))

  const nextLabel = next ? `Start session ${nextIndex + 1}` : null
  let action = null
  if (busy) {
    action = <span className="session-bar__status"><Loader2 size={15} className="animate-spin" aria-hidden="true" /> {busy}</span>
  } else if (!note.lessonAt && !done) {
    action = aiAvailable && <button type="button" className="mochi-btn mochi-btn--primary mochi-btn--sm" onClick={writeThisLesson}><Sparkles size={15} aria-hidden="true" /> Write the lesson</button>
  } else if (done) {
    action = (
      <>
        <span className="session-bar__status">{session.score ? `Done · ${session.score.correct}/${session.score.answered}` : 'Done'}</span>
        {next
          ? <button type="button" className="mochi-btn mochi-btn--secondary mochi-btn--sm" onClick={goToNext}>{nextLabel} <ArrowRight size={15} aria-hidden="true" /></button>
          : <span className="session-bar__status">Review complete</span>}
      </>
    )
  } else if (quizFinished) {
    action = (
      <>
        <span className="session-bar__status">{score.correct}/{score.answered} right</span>
        {next
          ? <button type="button" className="mochi-btn mochi-btn--primary mochi-btn--sm" onClick={goToNext}>{score.mistakes.length ? `Go over mistakes, then session ${nextIndex + 1}` : nextLabel} <ArrowRight size={15} aria-hidden="true" /></button>
          : <button type="button" className="mochi-btn mochi-btn--primary mochi-btn--sm" onClick={finishReview}><Check size={15} aria-hidden="true" /> Finish review</button>}
      </>
    )
  } else if (tab !== 'quiz') {
    action = (
      <>
        {score?.answered > 0 && <span className="session-bar__status">{score.answered} of {score.total} answered</span>}
        <button type="button" className="mochi-btn mochi-btn--secondary mochi-btn--sm" onClick={() => onOpen(note.id, 'quiz')}>{score?.answered ? 'Back to the quiz' : 'Take the quiz'} <ArrowRight size={15} aria-hidden="true" /></button>
      </>
    )
  } else if (score?.total) {
    action = <span className="session-bar__status">{score.answered} of {score.total} answered</span>
  }

  return (
    <section className="session-bar" aria-label={`Session ${index + 1} of ${total}`}>
      <button type="button" className="task-row__check" data-checked={done || undefined} aria-pressed={done} onClick={toggleDone} disabled={Boolean(busy)} aria-label={done ? 'Mark session not done' : 'Mark session done'}>
        <Check size={14} aria-hidden="true" />
      </button>
      <div className="session-bar__text">
        <p className="session-bar__eyebrow">Session {index + 1} of {total} · {formatMinutes(session.minutes)} · {session.level}</p>
        {session.objective && <p className="session-bar__objective">{session.objective}</p>}
        {error && <p role="alert" className="session-bar__error">{error}</p>}
      </div>
      <div className="session-bar__actions">{action}</div>
    </section>
  )
}
