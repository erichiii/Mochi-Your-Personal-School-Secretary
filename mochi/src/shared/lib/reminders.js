// What Mochi reminds you about, and when. Pure functions; app/components/Reminders.jsx
// schedules them while Mochi is open (there is no server, so nothing can be sent while
// the app is closed).

import { dayKey, describeSession, formatClock, startOfDay } from './studyPlanner'

// Deadlines are dates without a time, so "due" means 8:00 AM on that day.
const DUE_HOUR = 8
const DIGEST_HOUR = 7

const fmtOffset = (minutes) => {
  if (minutes < 60) return `${minutes} min`
  if (minutes < 1440) return `${minutes / 60} hour${minutes === 60 ? '' : 's'}`
  const days = minutes / 1440
  return `${days} day${days === 1 ? '' : 's'}`
}

export const dueMoment = (deadline) => {
  const d = new Date(deadline)
  if (d.getHours() === 0 && d.getMinutes() === 0) d.setHours(DUE_HOUR, 0, 0, 0)
  return d.getTime()
}

/**
 * Everything worth a notification in the next `horizon` ms.
 * @returns [{ key, at, title, body, url }], key is unique per reminder so it fires once.
 */
export function upcomingReminders({ tasks = [], todaySessions = [], dueCards = 0, now = Date.now(), horizon = 24 * 60 * 60_000 }) {
  const reminders = []

  for (const task of tasks) {
    if (task.isDone || !Number.isFinite(task.deadline) || task.reminder == null) continue
    const at = dueMoment(task.deadline) - task.reminder * 60_000
    reminders.push({
      key: `task:${task.id}:${at}`,
      at,
      title: task.title?.trim() || 'Task due',
      body: task.reminder === 0 ? 'Due today.' : `Due in ${fmtOffset(task.reminder)}.`,
      url: '/todo',
    })
  }

  for (const { exam, studySet, session } of todaySessions) {
    if (session.done || session.start == null) continue
    const at = startOfDay(session.date) + session.start * 60_000
    reminders.push({
      key: `session:${exam.id}:${session.key}`,
      at,
      title: `Study for ${exam.title}`,
      body: `${studySet ? describeSession(session) : 'Review your notes'}, ${session.minutes} min at ${formatClock(session.start)}.`,
      url: '/dashboard',
    })
  }

  // One morning summary per day, if there's anything to study.
  const sessionsLeft = todaySessions.filter((s) => !s.session.done).length
  if (sessionsLeft || dueCards) {
    const today = startOfDay(now)
    const parts = [
      sessionsLeft && `${sessionsLeft} study session${sessionsLeft === 1 ? '' : 's'}`,
      dueCards && `${dueCards} flashcard${dueCards === 1 ? '' : 's'} due`,
    ].filter(Boolean)
    reminders.push({
      key: `digest:${dayKey(today)}`,
      at: today + DIGEST_HOUR * 60 * 60_000,
      title: 'Your study plan for today',
      body: `${parts.join(' and ')}.`,
      url: '/dashboard',
    })
  }

  // Reminders whose time passed in the last hour still go out (e.g. Mochi opened at 7:30).
  return reminders.filter((r) => r.at <= now + horizon && r.at >= now - 60 * 60_000).sort((a, b) => a.at - b.at)
}
