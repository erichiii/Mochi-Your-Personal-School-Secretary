// Exam study plans, worked out on the device (no AI needed).
//
// Sessions are spaced out before the exam (16, 11, 7, 4, 2 and 1 days before), each one
// goes into a free gap after that day's classes, and each practice session takes the next
// weakest topic. The day before the exam is a full quiz. Plans are recalculated from the
// latest quiz results, so they follow the student as weak spots change.

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

// Days before the exam that get a session, furthest first.
const SESSION_OFFSETS = [16, 11, 7, 4, 2, 1]
const AFTER_SCHOOL = 15 * 60 // 3:00 PM, the earliest a weekday session starts
const FREE_DAY_START = 10 * 60 // 10:00 AM on days with no classes
const LATEST_START = 20 * 60 // 8:00 PM
const BREAK_AFTER_CLASS = 30

export const startOfDay = (value) => {
  const d = new Date(value)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

const addDays = (ts, days) => {
  const d = new Date(ts)
  d.setDate(d.getDate() + days)
  return d.getTime()
}

export const dayKey = (ts) => {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// "8:00 AM - 9:30 AM", "1pm–2:30pm" or "13:00-14:30" → { start, end } in minutes after midnight.
export function parseTimeRange(text = '') {
  const times = [...String(text).matchAll(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/gi)]
    .map(([, h, m, meridiem]) => ({ hour: Number(h), minute: Number(m || 0), meridiem: meridiem?.toLowerCase() }))
    .filter((t) => t.hour <= 23 && t.minute < 60)
  if (!times.length) return null

  // A time without AM/PM borrows it from the other end of the range ("1 - 2:30 PM").
  const fallback = times.find((t) => t.meridiem)?.meridiem
  const toMinutes = ({ hour, minute, meridiem = fallback }) => {
    let h = hour
    if (meridiem === 'pm' && h < 12) h += 12
    if (meridiem === 'am' && h === 12) h = 0
    if (!meridiem && h < 7) h += 12 // "3:00" in a school timetable means the afternoon
    return h * 60 + minute
  }

  const start = toMinutes(times[0])
  const end = times[1] ? toMinutes(times[1]) : start + 90
  return end > start ? { start, end } : { start, end: start + 90 }
}

export const formatClock = (minutes) => {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

const roundUpToHalfHour = (minutes) => Math.ceil(minutes / 30) * 30

const EARLIEST_START = 7 * 60

// First start at or after `from` that fits between classes (with a short break after each one).
const firstGap = (busy, from, minutes) => {
  let start = from
  for (const block of busy) {
    if (start < block.end + BREAK_AFTER_CLASS && start + minutes > block.start) start = roundUpToHalfHour(block.end + BREAK_AFTER_CLASS)
  }
  return start <= LATEST_START ? start : null
}

// When to study on a day: after school if there's room, otherwise the earliest free gap.
// Returns minutes after midnight, or null when the day is fully booked.
export function findStudySlot(classes, minutes) {
  const busy = classes.map((c) => parseTimeRange(c.time)).filter(Boolean).sort((a, b) => a.start - b.start)
  if (!busy.length) return FREE_DAY_START
  return firstGap(busy, AFTER_SCHOOL, minutes) ?? firstGap(busy, EARLIEST_START, minutes)
}

const LEVEL_ORDER = { weak: 0, untested: 1, shaky: 2, strong: 3 }

// Weakest topics first; within a level, the lowest accuracy first.
export const prioritizeTopics = (stats) => [...stats]
  .sort((a, b) => (LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]) || ((a.accuracy ?? 0) - (b.accuracy ?? 0)))
  .map((s) => s.topic)

/**
 * Upcoming study sessions for one exam, from today until the day before it.
 * @param exam          a task with { deadline } (the exam day)
 * @param topicStats    topicStats() for the linked study set, or [] when no set is linked
 * @param classesByDay  { Monday: [{ time }], … } from the active schedule term
 * @returns [{ key, date, start, minutes, mode: 'cards'|'quiz', topic|null, final }]
 */
export function planExam({ exam, topicStats = [], classesByDay = {}, today = Date.now() }) {
  if (!Number.isFinite(exam?.deadline)) return []
  const examDay = startOfDay(exam.deadline)
  const firstDay = startOfDay(today)
  const days = SESSION_OFFSETS.map((offset) => ({ offset, date: addDays(examDay, -offset) })).filter((d) => d.date >= firstDay)

  const topics = prioritizeTopics(topicStats)
  let practiceIndex = 0
  return days.map(({ offset, date }) => {
    const final = offset === 1
    const minutes = final ? 45 : 30
    const topic = final || !topics.length ? null : topics[practiceIndex % topics.length]
    const mode = final || practiceIndex % 2 === 1 ? 'quiz' : 'cards'
    if (!final) practiceIndex += 1
    const classes = classesByDay[DAY_NAMES[new Date(date).getDay()]] ?? []
    return { key: dayKey(date), date, start: findStudySlot(classes, minutes), minutes, mode, topic, final }
  })
}

// Where "Start" takes the student for a session of a linked study set.
export const sessionLink = (setId, session) => {
  if (session.final) return `/study/set/${setId}/quiz`
  const topic = session.topic ? `?topic=${encodeURIComponent(session.topic)}` : ''
  return `/study/set/${setId}/${session.mode}${topic}`
}

export const describeSession = (session) => {
  if (session.final) return 'Full practice quiz'
  const what = session.mode === 'cards' ? 'Flashcards' : 'Quiz'
  return session.topic ? `${what}: ${session.topic}` : `${what}: everything`
}
