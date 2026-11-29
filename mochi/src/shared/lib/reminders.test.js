import { describe, expect, it } from 'vitest'
import { dueMoment, upcomingReminders } from './reminders'

const at = (d, h = 0, m = 0) => new Date(2026, 11, d, h, m).getTime()

describe('dueMoment', () => {
  it('treats a date-only deadline as 8:00 AM that day', () => expect(dueMoment(at(3))).toBe(at(3, 8)))
  it('keeps deadlines that have a time', () => expect(dueMoment(at(3, 14, 30))).toBe(at(3, 14, 30)))
})

describe('upcomingReminders', () => {
  const now = at(2, 9)

  it('reminds about tasks before their due time', () => {
    const tasks = [
      { id: 1, title: 'Lab report', deadline: at(3), reminder: 1440 }, // 8 AM on the 2nd
      { id: 2, title: 'Essay', deadline: at(3), reminder: 60 }, // 7 AM on the 3rd
      { id: 3, title: 'Done already', deadline: at(3), reminder: 60, isDone: true },
      { id: 4, title: 'No reminder', deadline: at(3), reminder: null },
    ]
    const result = upcomingReminders({ tasks, now })
    expect(result.map((r) => [r.title, r.at, r.body])).toEqual([
      ['Lab report', at(2, 8), 'Due in 1 day.'],
      ['Essay', at(3, 7), 'Due in 1 hour.'],
    ])
  })

  it('skips reminders more than an hour late or beyond the horizon', () => {
    const tasks = [
      { id: 1, title: 'Too late', deadline: at(2), reminder: 0 }, // 8 AM today, 1 hour ago is the limit
      { id: 2, title: 'Too far', deadline: at(10), reminder: 0 },
    ]
    expect(upcomingReminders({ tasks, now: at(2, 9, 30) })).toEqual([])
  })

  it('reminds at the start of today’s study sessions and sends one morning summary', () => {
    const todaySessions = [{
      exam: { id: 7, title: 'Biology midterm' },
      studySet: { id: 3 },
      session: { key: '2026-12-02', date: at(2), start: 16 * 60, minutes: 30, mode: 'cards', topic: 'Osmosis', done: false },
    }]
    const result = upcomingReminders({ todaySessions, dueCards: 4, now: at(2, 7, 15) })
    expect(result.map((r) => [r.key, r.at])).toEqual([
      ['digest:2026-12-02', at(2, 7)],
      ['session:7:2026-12-02', at(2, 16)],
    ])
    expect(result[0].body).toBe('1 study session and 4 flashcards due.')
    expect(result[1].body).toBe('Flashcards: Osmosis, 30 min at 4:00 PM.')
  })

  it('sends no summary when there is nothing to study', () => {
    expect(upcomingReminders({ now: at(2, 7) })).toEqual([])
  })
})
