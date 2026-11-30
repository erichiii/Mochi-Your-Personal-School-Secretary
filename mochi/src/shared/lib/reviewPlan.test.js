import { describe, expect, it } from 'vitest'
import { findSession, formatMinutes, isSessionDone, normalisePlan, outlineHtml, quizScore, recapText } from './reviewPlan'

describe('normalisePlan', () => {
  it('cleans sessions and keeps the time budget', () => {
    const plan = normalisePlan({
      title: 'TopCIT review',
      sessions: [
        { title: 'Foundations', objective: 'Understand the basics', minutes: '500', level: 'beginner', concepts: [{ name: 'CIA triad', subtopics: ['Confidentiality', ''] }, 'AAA', { name: '' }] },
        { title: '', minutes: 30 },
      ],
    }, 240)
    expect(plan.minutes).toBe(240)
    expect(plan.sessions).toHaveLength(1)
    expect(plan.sessions[0]).toMatchObject({ minutes: 120, level: 'Beginner' })
    expect(plan.sessions[0].concepts).toEqual([{ name: 'CIA triad', subtopics: ['Confidentiality'] }, { name: 'AAA', subtopics: [] }])
  })

  it('refuses an empty plan', () => {
    expect(() => normalisePlan({ sessions: [] }, 60)).toThrow()
  })
})

it('outlineHtml escapes and lists concepts', () => {
  expect(outlineHtml({ objective: 'A < B', concepts: [{ name: 'X', subtopics: ['y', 'z'] }] }))
    .toBe('<p><strong>Goal:</strong> A &lt; B</p><h2>What this session covers</h2><ul><li><p><strong>X</strong> — y, z</p></li></ul>')
})

it('findSession finds the notebook plan holding a module', () => {
  const subjects = [{ id: 1 }, { id: 2, review: { sessions: [{ noteId: 5 }, { noteId: 6 }] } }]
  expect(findSession(subjects, 6)).toMatchObject({ index: 1, notebook: { id: 2 } })
  expect(findSession(subjects, 9)).toBeNull()
})

it('isSessionDone prefers the task step', () => {
  const session = { stepId: 'a', done: false }
  expect(isSessionDone(session, { steps: [{ id: 'a', done: true }] })).toBe(true)
  expect(isSessionDone({ ...session, done: true }, null)).toBe(true)
})

describe('quizScore', () => {
  const questions = [
    { id: 1, question: 'Q1', options: ['a', 'b'], answer: 0, explanation: 'because' },
    { id: 2, question: 'Q2', options: ['a', 'b'], answer: 1 },
    { id: 3, question: 'Q3', options: ['a', 'b'], answer: 1 },
  ]
  it('uses the latest answer to each question', () => {
    const attempts = [
      { itemType: 'quiz', itemId: 1, correct: false, picked: 1 },
      { itemType: 'quiz', itemId: 1, correct: true, picked: 0 },
      { itemType: 'quiz', itemId: 2, correct: false, picked: 0 },
      { itemType: 'card', itemId: 3, correct: true },
    ]
    const score = quizScore(questions, attempts)
    expect(score).toMatchObject({ total: 3, answered: 2, correct: 1 })
    expect(score.mistakes).toEqual([{ question: 'Q2', yourAnswer: 'a', rightAnswer: 'b', explanation: '', topic: undefined }])
  })
})

it('recapText lists mistakes per session', () => {
  const text = recapText([{ label: 'Session 1', score: { correct: 9, answered: 10 }, mistakes: [{ question: 'Q', yourAnswer: '', rightAnswer: 'R', explanation: '' }] }, null])
  expect(text).toContain('Session 1: scored 9/10.')
  expect(text).toContain('Correct answer: R')
})

it('formatMinutes', () => {
  expect(formatMinutes(45)).toBe('45 min')
  expect(formatMinutes(90)).toBe('1 hr 30 min')
  expect(formatMinutes(120)).toBe('2 hr')
})
