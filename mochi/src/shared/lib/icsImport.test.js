import { describe, expect, it } from 'vitest'
import { deflateRawSync } from 'node:zlib'
import { parseIcs, readZip, toTimestamp } from './icsImport'

const window = { from: new Date(2026, 0, 1).getTime(), to: new Date(2027, 11, 31).getTime() }
const ics = (...events) => ['BEGIN:VCALENDAR', 'X-WR-CALNAME:School', ...events.flatMap((e) => ['BEGIN:VEVENT', ...e, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n')
const day = (ts) => new Date(ts).toDateString()

describe('parseIcs', () => {
  it('reads timed and all-day events and the calendar name', () => {
    const { calendarName, events } = parseIcs(ics(
      ['UID:a', 'SUMMARY:Bio lab\\, room 2', 'DTSTART:20261203T090000', 'DTEND:20261203T103000'],
      ['UID:b', 'SUMMARY:Holiday', 'DTSTART;VALUE=DATE:20261225', 'DTEND;VALUE=DATE:20261226'],
    ), window)
    expect(calendarName).toBe('School')
    expect(events[0]).toMatchObject({ title: 'Bio lab, room 2', allDay: false, start: new Date(2026, 11, 3, 9).getTime(), end: new Date(2026, 11, 3, 10, 30).getTime() })
    expect(events[1].allDay).toBe(true)
    expect(day(events[1].start)).toBe(day(events[1].end)) // one day, not two
  })

  it('unfolds long lines', () => {
    const text = ics(['UID:a', 'SUMMARY:Very long', ' title here', 'DTSTART:20261203T090000'])
    expect(parseIcs(text, window).events[0].title).toBe('Very longtitle here')
  })

  it('converts times from the event’s time zone', () => {
    const utc = parseIcs(ics(['UID:a', 'SUMMARY:x', 'DTSTART:20261203T090000Z']), window).events[0]
    expect(utc.start).toBe(Date.UTC(2026, 11, 3, 9))
    const tokyo = parseIcs(ics(['UID:a', 'SUMMARY:x', 'DTSTART;TZID=Asia/Tokyo:20261203T090000']), window).events[0]
    expect(tokyo.start).toBe(Date.UTC(2026, 11, 3, 0)) // Tokyo is UTC+9
  })

  it('expands weekly classes, skipping deleted and edited occurrences', () => {
    const { events } = parseIcs(ics(
      ['UID:c', 'SUMMARY:Chem', 'DTSTART:20261201T080000', 'DTEND:20261201T090000', 'RRULE:FREQ=WEEKLY;BYDAY=TU,TH;COUNT=6', 'EXDATE:20261203T080000'],
      ['UID:c', 'SUMMARY:Chem (moved)', 'RECURRENCE-ID:20261208T080000', 'DTSTART:20261209T080000', 'DTEND:20261209T090000'],
    ), window)
    expect(events.map((e) => `${e.title} ${new Date(e.start).getDate()}`)).toEqual([
      'Chem 1', 'Chem 10', 'Chem 15', 'Chem 17', 'Chem (moved) 9',
    ])
  })

  it('expands monthly and yearly rules and stops at UNTIL', () => {
    const monthly = parseIcs(ics(['UID:m', 'SUMMARY:Club', 'DTSTART:20260105T150000', 'RRULE:FREQ=MONTHLY;BYDAY=1MO;UNTIL=20260430T000000Z']), window).events
    expect(monthly.map((e) => new Date(e.start).getDate())).toEqual([5, 2, 2, 6]) // first Monday of Jan–Apr
    const yearly = parseIcs(ics(['UID:y', 'SUMMARY:Birthday', 'DTSTART;VALUE=DATE:20200310', 'RRULE:FREQ=YEARLY']), window).events
    expect(yearly.map((e) => new Date(e.start).getFullYear())).toEqual([2026, 2027])
  })

  it('leaves out cancelled events and events outside the window', () => {
    const { events } = parseIcs(ics(
      ['UID:x', 'SUMMARY:Old', 'DTSTART:20200101T090000'],
      ['UID:y', 'SUMMARY:Cancelled', 'STATUS:CANCELLED', 'DTSTART:20261201T090000'],
    ), window)
    expect(events).toEqual([])
  })
})

describe('toTimestamp', () => {
  it('handles daylight saving time', () => {
    // 9:00 in New York is 14:00 UTC in winter, 13:00 UTC in summer.
    expect(toTimestamp({ y: 2026, mo: 1, d: 15, h: 9, mi: 0, s: 0 }, 'America/New_York')).toBe(Date.UTC(2026, 0, 15, 14))
    expect(toTimestamp({ y: 2026, mo: 7, d: 15, h: 9, mi: 0, s: 0 }, 'America/New_York')).toBe(Date.UTC(2026, 6, 15, 13))
  })
})

describe('readZip', () => {
  it('reads the .ics files in a Google export', async () => {
    const zip = makeZip([['School_abc@group.calendar.google.com.ics', 'BEGIN:VCALENDAR\nEND:VCALENDAR'], ['notes.txt', 'skip me']])
    const files = await readZip(zip)
    expect(files).toEqual([{ name: 'School_abc@group.calendar.google.com.ics', text: 'BEGIN:VCALENDAR\nEND:VCALENDAR' }])
  })
})

// A minimal .zip writer (deflate) for the test.
function makeZip(files) {
  const enc = new TextEncoder()
  const locals = []
  const centrals = []
  let offset = 0
  for (const [name, text] of files) {
    const nameBytes = enc.encode(name)
    const data = deflateRawSync(enc.encode(text))
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true); local.setUint16(8, 8, true)
    local.setUint32(18, data.length, true); local.setUint16(26, nameBytes.length, true)
    const central = new DataView(new ArrayBuffer(46))
    central.setUint32(0, 0x02014b50, true); central.setUint16(10, 8, true)
    central.setUint32(20, data.length, true); central.setUint16(28, nameBytes.length, true); central.setUint32(42, offset, true)
    locals.push(new Uint8Array(local.buffer), nameBytes, data)
    centrals.push(new Uint8Array(central.buffer), nameBytes)
    offset += 30 + nameBytes.length + data.length
  }
  const centralSize = centrals.reduce((n, b) => n + b.length, 0)
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true); end.setUint16(10, files.length, true)
  end.setUint32(12, centralSize, true); end.setUint32(16, offset, true)
  const parts = [...locals, ...centrals, new Uint8Array(end.buffer)]
  const out = new Uint8Array(parts.reduce((n, b) => n + b.length, 0))
  let p = 0
  for (const b of parts) { out.set(b, p); p += b.length }
  return out.buffer
}
