import { describe, expect, it } from 'vitest'
import { describeSession, findStudySlot, formatClock, parseTimeRange, planExam, prioritizeTopics, sessionLink } from './studyPlanner'

describe('parseTimeRange', () => {
  it.each([
    ['8:00 AM - 9:30 AM', { start: 480, end: 570 }],
    ['1 - 2:30 PM', { start: 780, end: 870 }],
    ['13:00-14:30', { start: 780, end: 870 }],
    ['3:00', { start: 900, end: 990 }],
  ])('%s', (text, expected) => expect(parseTimeRange(text)).toEqual(expected))

  it('returns null when there is no time', () => expect(parseTimeRange('')).toBeNull())
})

describe('formatClock', () => {
  it('formats 12-hour times', () => {
    expect(formatClock(960)).toBe('4:00 PM')
    expect(formatClock(0)).toBe('12:00 AM')
    expect(formatClock(750)).toBe('12:30 PM')
  })
})

describe('findStudySlot', () => {
  it.each([
    ['no classes → 10 AM', [], 600],
    ['morning classes → 3 PM', [{ time: '8:00 AM - 12:00 PM' }], 900],
    ['class until 4:10 → 5 PM', [{ time: '1:00 PM - 4:10 PM' }], 1020],
    ['class until 4 → 4:30', [{ time: '8:00 AM - 4:00 PM' }], 990],
    ['evening class → 3 PM, before it', [{ time: '8:00 AM - 9:00 AM' }, { time: '6:00 PM - 9:00 PM' }], 900],
    ['busy afternoon → 7 AM', [{ time: '3:00 PM - 9:00 PM' }], 420],
    ['fully booked → no slot', [{ time: '7:00 AM - 9:00 PM' }], null],
  ])('%s', (_, classes, expected) => expect(findStudySlot(classes, 30)).toBe(expected))
})

describe('prioritizeTopics', () => {
  it('puts weak topics first, lowest accuracy first', () => {
    const stats = [
      { topic: 'A', level: 'strong', accuracy: 1 },
      { topic: 'B', level: 'weak', accuracy: 0.4 },
      { topic: 'C', level: 'untested', accuracy: null },
      { topic: 'D', level: 'weak', accuracy: 0.2 },
    ]
    expect(prioritizeTopics(stats)).toEqual(['D', 'B', 'C', 'A'])
  })
})

describe('planExam', () => {
  const today = new Date(2026, 10, 29, 9).getTime() // Sunday 29 Nov
  const exam = { deadline: new Date(2026, 11, 10).getTime() } // Thursday 10 Dec
  const topicStats = [{ topic: 'Osmosis', level: 'weak', accuracy: 0.3 }, { topic: 'Cells', level: 'strong', accuracy: 1 }]

  it('spaces sessions before the exam and ends with a full quiz the day before', () => {
    const plan = planExam({ exam, topicStats, today })
    expect(plan.map((s) => s.key)).toEqual(['2026-11-29', '2026-12-03', '2026-12-06', '2026-12-08', '2026-12-09'])
    expect(plan.at(-1)).toMatchObject({ final: true, mode: 'quiz', minutes: 45, topic: null })
  })

  it('starts with the weakest topic and alternates cards and quizzes', () => {
    const plan = planExam({ exam, topicStats, today })
    expect(plan.slice(0, 3).map((s) => [s.mode, s.topic])).toEqual([['cards', 'Osmosis'], ['quiz', 'Cells'], ['cards', 'Osmosis']])
  })

  it('places sessions around that day’s classes', () => {
    const plan = planExam({ exam, topicStats, today, classesByDay: { Thursday: [{ time: '8:00 AM - 4:00 PM' }] } })
    expect(plan.find((s) => s.key === '2026-12-03').start).toBe(990)
  })

  it('has nothing to plan for past exams or exams without a date', () => {
    expect(planExam({ exam: { deadline: today - 86_400_000 }, today })).toEqual([])
    expect(planExam({ exam: {}, today })).toEqual([])
  })
})

describe('session helpers', () => {
  it('links to the right tab and topic', () => {
    expect(sessionLink(3, { mode: 'cards', topic: 'Active transport' })).toBe('/study/set/3/cards?topic=Active%20transport')
    expect(sessionLink(3, { final: true })).toBe('/study/set/3/quiz')
  })

  it('describes sessions in plain words', () => {
    expect(describeSession({ mode: 'quiz', topic: 'Cells' })).toBe('Quiz: Cells')
    expect(describeSession({ final: true })).toBe('Full practice quiz')
  })
})
