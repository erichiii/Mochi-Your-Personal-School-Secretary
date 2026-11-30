import { describe, expect, it } from 'vitest'
import { buildActivity, describeDay, levelFor } from './activity'

const at = (d, h = 10) => new Date(2026, 11, d, h).getTime() // December 2026
const today = at(2) // Wednesday, Dec 2

describe('levelFor', () => {
  it.each([[0, 0], [1, 1], [4, 1], [5, 2], [15, 3], [40, 4]])('%i → level %i', (count, level) => expect(levelFor(count)).toBe(level))
})

describe('buildActivity', () => {
  const attempts = [{ at: at(1) }, { at: at(1) }, { at: at(2) }]
  const tasks = [
    { isDone: true, doneAt: at(1) },
    { isDone: true, updatedAt: new Date(2026, 10, 30, 10).getTime() }, // Nov 30, no doneAt: falls back to updatedAt
    { isDone: false, studyDone: ['2026-12-02'] },
  ]
  const result = buildActivity({ attempts, tasks, today, weeks: 2 })
  const flat = result.weeks.flat()
  const day = (key) => flat.find((d) => d.key === key)

  it('lays out whole weeks, Sunday first, ending with this week', () => {
    expect(result.weeks).toHaveLength(2)
    expect(result.weeks[0][0].key).toBe('2026-11-22')
    expect(result.weeks[1][0].key).toBe('2026-11-29')
  })

  it('counts answers, finished tasks and study sessions per day', () => {
    expect(day('2026-12-01')).toMatchObject({ answers: 2, tasks: 1, count: 3, level: 1 })
    expect(day('2026-12-02')).toMatchObject({ answers: 1, sessions: 1, count: 2 })
    expect(day('2026-11-30')).toMatchObject({ tasks: 1 })
  })

  it('marks future days and leaves them empty', () => {
    expect(day('2026-12-05')).toMatchObject({ future: true, level: 0 })
  })

  it('totals activity and counts the streak back from today', () => {
    expect(result.total).toBe(6)
    expect(result.activeDays).toBe(3)
    expect(result.streak).toBe(3) // Nov 30, Dec 1, Dec 2
  })

  it('keeps a streak alive when today has nothing yet', () => {
    expect(buildActivity({ attempts: [{ at: at(1) }], today, weeks: 1 }).streak).toBe(1)
  })
})

describe('describeDay', () => {
  it('describes a day in plain words', () => {
    expect(describeDay({ date: at(1), answers: 2, tasks: 1, sessions: 0 })).toMatch(/2 cards or questions, 1 task done$/)
    expect(describeDay({ date: at(1), answers: 0, tasks: 0, sessions: 0 })).toMatch(/nothing yet$/)
  })
})
