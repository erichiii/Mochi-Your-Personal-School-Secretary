// "Review with Mochi": a notebook can hold one review plan. Each session of the plan is a module
// (its lesson is the module's notes), and the plan is mirrored as a task whose steps are the sessions.

export const TIME_CHOICES = [
  { minutes: 60, label: '1 hour' },
  { minutes: 120, label: '2 hours' },
  { minutes: 180, label: '3 hours' },
  { minutes: 240, label: 'Half a day' },
  { minutes: 360, label: 'A full day' },
]

const escapeHtml = (text = '') => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const str = (v, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const LEVELS = ['Beginner', 'Intermediate', 'Advanced']

// Cleans up the plan Gemini returns: at most 8 sessions, sensible lengths, no empty concepts.
export function normalisePlan(raw, minutes) {
  const sessions = (Array.isArray(raw?.sessions) ? raw.sessions : [])
    .map((s) => ({
      title: str(s?.title, 80),
      objective: str(s?.objective),
      minutes: Math.min(120, Math.max(15, Math.round(Number(s?.minutes) || 45))),
      level: LEVELS.find((l) => l.toLowerCase() === str(s?.level).toLowerCase()) ?? 'Intermediate',
      concepts: (Array.isArray(s?.concepts) ? s.concepts : [])
        .map((c) => ({
          name: str(typeof c === 'string' ? c : c?.name, 80),
          subtopics: (Array.isArray(c?.subtopics) ? c.subtopics : []).map((t) => str(t, 80)).filter(Boolean).slice(0, 6),
        }))
        .filter((c) => c.name)
        .slice(0, 8),
    }))
    .filter((s) => s.title)
    .slice(0, 8)
  if (sessions.length === 0) throw new Error("Mochi couldn't make a plan from this material. Try adding more content.")
  return { title: str(raw?.title, 60) || 'Review', minutes, sessions }
}

// What a session module shows before Mochi has written its lesson.
export function outlineHtml(session) {
  const concepts = session.concepts.map((c) => `<li><p><strong>${escapeHtml(c.name)}</strong>${c.subtopics.length ? ` — ${escapeHtml(c.subtopics.join(', '))}` : ''}</p></li>`).join('')
  return [
    session.objective ? `<p><strong>Goal:</strong> ${escapeHtml(session.objective)}</p>` : '',
    concepts ? `<h2>What this session covers</h2><ul>${concepts}</ul>` : '',
  ].join('')
}

// The notebook and session a module belongs to, if it is part of a review plan.
export function findSession(subjects, noteId) {
  for (const notebook of subjects) {
    const sessions = notebook.review?.sessions ?? []
    const index = sessions.findIndex((s) => s.noteId === noteId)
    if (index >= 0) return { notebook, plan: notebook.review, session: sessions[index], index }
  }
  return null
}

// A session is done when its step in the review task is ticked (so ticking it in Tasks counts too).
export function isSessionDone(session, task) {
  const step = task?.steps?.find((s) => s.id === session.stepId)
  return step ? Boolean(step.done) : Boolean(session.done)
}

// How the module's quiz went, using the latest answer to each question.
export function quizScore(questions, attempts) {
  const latest = new Map()
  for (const a of attempts) if (a.itemType === 'quiz') latest.set(a.itemId, a)
  const mistakes = []
  let answered = 0
  let correct = 0
  for (const q of questions) {
    const a = latest.get(q.id)
    if (!a) continue
    answered += 1
    if (a.correct) { correct += 1; continue }
    mistakes.push({
      question: q.question,
      yourAnswer: Number.isInteger(a.picked) ? q.options[a.picked] ?? '' : '',
      rightAnswer: q.options[q.answer] ?? '',
      explanation: q.explanation ?? '',
      topic: q.topic,
    })
  }
  return { total: questions.length, answered, correct, mistakes }
}

// The mistakes a lesson should open with, written for the prompt.
export function recapText(recaps) {
  const blocks = recaps.filter(Boolean).map(({ label, score, mistakes }) => {
    const head = `${label}: scored ${score.correct}/${score.answered}.`
    if (!mistakes.length) return `${head} No mistakes.`
    return [head, ...mistakes.slice(0, 15).map((m, i) => `${i + 1}. Q: ${m.question}\n   Student answered: ${m.yourAnswer || '(showed the answer / skipped)'}\n   Correct answer: ${m.rightAnswer}${m.explanation ? `\n   Why: ${m.explanation}` : ''}`)].join('\n')
  })
  return blocks.join('\n\n')
}

export const formatMinutes = (minutes) => {
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h} hr ${m} min` : `${h} hr`
}
