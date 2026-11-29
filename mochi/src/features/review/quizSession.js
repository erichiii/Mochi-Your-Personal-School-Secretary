// The logic behind the quiz player: question order, filters and scoring.
// Answers are kept per question id: { picked: optionIndex | null, correct: boolean }.
// picked is null when the student used "Show answer" (it counts as a mistake).

const LEVEL_PRIORITY = { weak: 0, shaky: 1, untested: 1.5, strong: 3 }

const shuffled = (list, random) => {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// A question with its options in a new order (the answer index follows its option).
export const shuffleOptions = (q, random = Math.random) => {
  const order = shuffled(q.options.map((_, i) => i), random)
  return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) }
}

/**
 * Most useful questions first: weak topics, then ones answered wrong last time, then ones never
 * seen. A little randomness keeps two runs from being identical. Options are shuffled too.
 */
export function orderQuestions(questions, attempts = [], statsByTopic = new Map(), random = Math.random) {
  const last = new Map()
  for (const a of attempts) {
    if (a.itemType === 'quiz' && (!last.has(a.itemId) || last.get(a.itemId).at < a.at)) last.set(a.itemId, a)
  }
  return questions
    .map((q) => {
      const prev = last.get(q.id)
      const history = prev ? (prev.correct ? 0.5 : -1) : -0.5
      return { q, score: (LEVEL_PRIORITY[statsByTopic.get(q.topic)?.level] ?? 1.5) + history + random() * 0.8 }
    })
    .sort((a, b) => a.score - b.score)
    .map(({ q }) => shuffleOptions(q, random))
}

export const shuffleOrder = (order, random = Math.random) => shuffled(order, random)

export const FILTERS = {
  all: () => true,
  unanswered: (q, answers) => !answers[q.id],
  mistakes: (q, answers) => Boolean(answers[q.id]) && !answers[q.id].correct,
}

export const counts = (order, answers) => ({
  all: order.length,
  unanswered: order.filter((q) => FILTERS.unanswered(q, answers)).length,
  mistakes: order.filter((q) => FILTERS.mistakes(q, answers)).length,
  answered: order.filter((q) => answers[q.id]).length,
  correct: order.filter((q) => answers[q.id]?.correct).length,
})

/**
 * The questions shown under a filter. The current question stays in the list after it's
 * answered, so its feedback doesn't vanish from under the student.
 */
export const visibleQuestions = (order, answers, filter, currentId) =>
  order.filter((q) => q.id === currentId || FILTERS[filter](q, answers))

// Where "Next"/"Skip" goes: the next question in view, otherwise the first unanswered one
// anywhere (wrapping around), otherwise null (everything is answered).
export function nextQuestionId(order, answers, filter, currentId) {
  const list = visibleQuestions(order, answers, filter, currentId)
  const at = list.findIndex((q) => q.id === currentId)
  const after = list.slice(at + 1).find((q) => FILTERS[filter](q, answers))
  if (after) return after.id
  const start = order.findIndex((q) => q.id === currentId)
  const wrapped = [...order.slice(start + 1), ...order.slice(0, start + 1)].find((q) => !answers[q.id])
  return wrapped?.id ?? null
}

// Right/total per topic, weakest first.
export const resultsByTopic = (order, answers) => {
  const topics = [...new Set(order.filter((q) => answers[q.id]).map((q) => q.topic))]
  return topics.map((topic) => {
    const list = order.filter((q) => q.topic === topic && answers[q.id])
    const right = list.filter((q) => answers[q.id].correct).length
    return { topic, right, total: list.length, accuracy: right / list.length }
  }).sort((a, b) => a.accuracy - b.accuracy)
}

/** Questions as plain text, for printing or sharing (the download button). */
export const exportQuestions = (title, questions) => [
  title,
  '',
  ...questions.flatMap((q, i) => [
    `${i + 1}. ${q.question}`,
    ...q.options.map((o, j) => `   ${String.fromCharCode(65 + j)}. ${o}`),
    `   Answer: ${String.fromCharCode(65 + q.answer)}${q.explanation ? `. ${q.explanation}` : ''}`,
    '',
  ]),
].join('\n')
