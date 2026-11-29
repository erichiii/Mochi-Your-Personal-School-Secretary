import { describe, expect, it } from 'vitest'
import { counts, exportQuestions, nextQuestionId, orderQuestions, resultsByTopic, shuffleOptions, visibleQuestions } from './quizSession'

const noRandom = () => 0
const q = (id, topic = 'A') => ({ id, topic, question: `Q${id}`, options: ['w', 'x', 'y', 'z'], answer: 2 })
const order = [q(1), q(2), q(3), q(4, 'B')]

describe('shuffleOptions', () => {
  it('keeps the answer pointing at the same option text', () => {
    let seed = 0.37
    const random = () => (seed = (seed * 9301 + 49297) % 233280 / 233280)
    for (let i = 0; i < 20; i++) {
      const s = shuffleOptions(q(1), random)
      expect(s.options[s.answer]).toBe('y')
      expect([...s.options].sort()).toEqual(['w', 'x', 'y', 'z'])
    }
  })
})

describe('orderQuestions', () => {
  it('puts weak topics and past mistakes first', () => {
    const stats = new Map([['A', { level: 'strong' }], ['B', { level: 'weak' }]])
    const attempts = [{ itemType: 'quiz', itemId: 2, correct: false, at: 1 }]
    expect(orderQuestions(order, attempts, stats, noRandom).map((x) => x.id)).toEqual([4, 2, 1, 3])
  })
})

describe('filters and counts', () => {
  const answers = { 1: { picked: 2, correct: true }, 2: { picked: 0, correct: false } }

  it('counts all, unanswered, mistakes and the score', () => {
    expect(counts(order, answers)).toEqual({ all: 4, unanswered: 2, mistakes: 1, answered: 2, correct: 1 })
  })

  it('keeps the current question visible after it is answered', () => {
    expect(visibleQuestions(order, answers, 'unanswered', 1).map((x) => x.id)).toEqual([1, 3, 4])
    expect(visibleQuestions(order, answers, 'mistakes', 3).map((x) => x.id)).toEqual([2, 3])
  })
})

describe('nextQuestionId', () => {
  it('moves to the next question in view', () => {
    expect(nextQuestionId(order, {}, 'all', 1)).toBe(2)
  })

  it('skips answered questions under Unanswered and wraps around', () => {
    const answers = { 1: { correct: true }, 3: { correct: true }, 4: { correct: false } }
    expect(nextQuestionId(order, answers, 'unanswered', 4)).toBe(2)
  })

  it('returns null when everything is answered', () => {
    const answers = Object.fromEntries(order.map((x) => [x.id, { correct: true }]))
    expect(nextQuestionId(order, answers, 'all', 4)).toBeNull()
  })
})

describe('resultsByTopic', () => {
  it('lists answered topics, weakest first', () => {
    const answers = { 1: { correct: true }, 2: { correct: true }, 4: { correct: false } }
    expect(resultsByTopic(order, answers)).toEqual([
      { topic: 'B', right: 0, total: 1, accuracy: 0 },
      { topic: 'A', right: 2, total: 2, accuracy: 1 },
    ])
  })
})

describe('exportQuestions', () => {
  it('writes numbered questions with lettered options and the answer', () => {
    expect(exportQuestions('Cells', [{ ...q(1), explanation: 'Because.' }])).toBe(
      'Cells\n\n1. Q1\n   A. w\n   B. x\n   C. y\n   D. z\n   Answer: C. Because.\n',
    )
  })
})
