// Calendars imported from .ics or .zip files (Google Calendar's export). Importing a calendar
// again replaces its events, so the student can refresh it any time.

import { db } from '../../shared/lib/db'
import { nameFromFile, parseIcs, readZip } from '../../shared/lib/icsImport'

const DAY = 86_400_000
export const CALENDAR_COLORS = ['#4285f4', '#33b679', '#f4511e', '#8e24aa', '#f6bf26', '#039be5']

/** Reads the picked files and saves their events. Returns [{ name, count }] per calendar. */
export async function importCalendarFiles(fileList, existingNames = []) {
  const now = Date.now()
  const range = { from: now - 365 * DAY, to: now + 2 * 365 * DAY }
  const sources = []
  for (const file of fileList) {
    if (/\.zip$/i.test(file.name)) sources.push(...await readZip(await file.arrayBuffer()))
    else sources.push({ name: file.name, text: await file.text() })
  }
  const calendars = sources
    .map(({ name, text }) => {
      if (!text.includes('BEGIN:VCALENDAR')) return null
      const { calendarName, events } = parseIcs(text, range)
      return { name: calendarName || nameFromFile(name), events }
    })
    .filter(Boolean)
  if (!calendars.length) throw new Error('No calendar found in that file. Pick the .zip or .ics file you exported.')

  const names = [...existingNames]
  await db.transaction('rw', db.calendarEvents, async () => {
    for (const cal of calendars) {
      await db.calendarEvents.where('calendar').equals(cal.name).delete()
      if (!names.includes(cal.name)) names.push(cal.name)
      const color = CALENDAR_COLORS[names.indexOf(cal.name) % CALENDAR_COLORS.length]
      await db.calendarEvents.bulkAdd(cal.events.map((e) => ({ ...e, calendar: cal.name, color })))
    }
  })
  return calendars.map((c) => ({ name: c.name, count: c.events.length }))
}

/** Imported calendars as [{ name, color, count }]. */
export async function listCalendars() {
  const byName = new Map()
  await db.calendarEvents.each((e) => {
    const cal = byName.get(e.calendar) ?? { name: e.calendar, color: e.color, count: 0 }
    cal.count += 1
    byName.set(e.calendar, cal)
  })
  return [...byName.values()]
}

/** Events overlapping a time range (events are at most a few weeks long). */
export const eventsBetween = (from, to) => db.calendarEvents.where('start').between(from - 31 * DAY, to).filter((e) => e.end >= from).toArray()

export const removeCalendar = (name) => db.calendarEvents.where('calendar').equals(name).delete()
