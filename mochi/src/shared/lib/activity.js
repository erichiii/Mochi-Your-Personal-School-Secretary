// The GitHub-style activity tracker on Today: one square per day, darker the more you did.
// A day counts flashcards and quiz answers, finished tasks, and finished study sessions.

import { dayKey, startOfDay } from './studyPlanner'

const LEVELS = [1, 5, 15, 30] // activity needed for levels 1–4

export const levelFor = (count) => LEVELS.filter((min) => count >= min).length

const addDays = (ts, days) => {
  const d = new Date(ts)
  d.setDate(d.getDate() + days)
  return d.getTime()
}

/**
 * @returns {
 *   weeks: [[{ key, date, answers, tasks, sessions, count, level, future }]] (Sunday first),
 *   total, streak, activeDays
 * }
 */
export function buildActivity({ attempts = [], tasks = [], today = Date.now(), weeks = 20 }) {
  const t0 = startOfDay(today)
  const byDay = new Map()
  const bump = (ts, field) => {
    if (!Number.isFinite(ts)) return
    const key = dayKey(ts)
    const day = byDay.get(key) ?? { answers: 0, tasks: 0, sessions: 0 }
    day[field] += 1
    byDay.set(key, day)
  }

  for (const a of attempts) bump(a.at, 'answers')
  for (const t of tasks) {
    if (t.isDone) bump(t.doneAt ?? t.updatedAt, 'tasks')
    for (const key of t.studyDone ?? []) bump(new Date(`${key}T12:00:00`).getTime(), 'sessions')
  }

  // Start on the Sunday `weeks - 1` weeks before this week's Sunday.
  const thisSunday = addDays(t0, -new Date(t0).getDay())
  const start = addDays(thisSunday, -7 * (weeks - 1))
  const grid = []
  let total = 0
  let activeDays = 0
  for (let w = 0; w < weeks; w++) {
    const week = []
    for (let d = 0; d < 7; d++) {
      const date = addDays(start, w * 7 + d)
      const key = dayKey(date)
      const day = byDay.get(key) ?? { answers: 0, tasks: 0, sessions: 0 }
      const count = day.answers + day.tasks + day.sessions
      const future = date > t0
      if (!future) { total += count; if (count) activeDays += 1 }
      week.push({ key, date, ...day, count, level: future ? 0 : levelFor(count), future })
    }
    grid.push(week)
  }

  // Days in a row with something done, ending today (or yesterday, if today hasn't started yet).
  let streak = 0
  let cursor = byDay.get(dayKey(t0)) ? t0 : addDays(t0, -1)
  while (byDay.get(dayKey(cursor))) {
    streak += 1
    cursor = addDays(cursor, -1)
  }

  return { weeks: grid, total, streak, activeDays }
}

export const describeDay = (day) => {
  const parts = [
    day.answers && `${day.answers} card${day.answers === 1 ? '' : 's'} or question${day.answers === 1 ? '' : 's'}`,
    day.tasks && `${day.tasks} task${day.tasks === 1 ? '' : 's'} done`,
    day.sessions && `${day.sessions} study session${day.sessions === 1 ? '' : 's'}`,
  ].filter(Boolean)
  const date = new Date(day.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
  return `${date}: ${parts.length ? parts.join(', ') : 'nothing yet'}`
}
