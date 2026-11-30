// Reads calendar files (.ics) exported from Google Calendar, Outlook or Apple Calendar.
//
// Google's export (Settings → Import & export → Export) is a .zip with one .ics per calendar,
// so .zip files are opened too. Repeating events are expanded into single events within a
// window (a year back, two years ahead), which is all the dashboard calendar needs.

const DAY = 86_400_000
const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const MAX_PER_EVENT = 800

// ── Lines and properties ──

/** Unfolds continuation lines and splits each into { name, params, value }. */
export function parseLines(text) {
  const raw = text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n')
  return raw.filter(Boolean).map((line) => {
    const colon = findValueColon(line)
    const head = line.slice(0, colon)
    const [name, ...paramParts] = head.split(';')
    const params = Object.fromEntries(paramParts.map((p) => {
      const eq = p.indexOf('=')
      return [p.slice(0, eq).toUpperCase(), p.slice(eq + 1).replace(/^"|"$/g, '')]
    }))
    return { name: name.toUpperCase(), params, value: line.slice(colon + 1) }
  })
}

// The first colon outside a quoted parameter (TZID="America/New_York" has no colon, but URLs might).
function findValueColon(line) {
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') quoted = !quoted
    else if (line[i] === ':' && !quoted) return i
  }
  return line.length
}

const unescapeText = (v) => v.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1')

// ── Dates ──

/** "20261203" or "20261203T090000[Z]" → wall-clock parts. */
function parseParts(value) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(value.trim())
  if (!m) return null
  return { y: +m[1], mo: +m[2], d: +m[3], h: +(m[4] ?? 0), mi: +(m[5] ?? 0), s: +(m[6] ?? 0), utc: Boolean(m[7]), dateOnly: !m[4] }
}

// Minutes a time zone is ahead of UTC at a given instant.
function zoneOffset(ts, timeZone) {
  try {
    const f = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
    const p = Object.fromEntries(f.formatToParts(new Date(ts)).map((x) => [x.type, x.value]))
    return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - ts) / 60_000
  } catch { return null }
}

/** Wall-clock parts in a zone (or UTC, or this device's zone) → timestamp. */
export function toTimestamp(parts, tzid) {
  const { y, mo, d, h, mi, s } = parts
  if (parts.utc) return Date.UTC(y, mo - 1, d, h, mi, s)
  if (tzid && !parts.dateOnly) {
    const guess = Date.UTC(y, mo - 1, d, h, mi, s)
    const off1 = zoneOffset(guess, tzid)
    if (off1 != null) {
      const first = guess - off1 * 60_000
      const off2 = zoneOffset(first, tzid)
      return guess - (off2 ?? off1) * 60_000
    }
  }
  return new Date(y, mo - 1, d, h, mi, s).getTime()
}

// Calendar arithmetic on wall-clock parts (no time zones involved).
const partsDay = (p) => Date.UTC(p.y, p.mo - 1, p.d) / DAY
const withDay = (p, dayNumber) => {
  const dt = new Date(dayNumber * DAY)
  return { ...p, y: dt.getUTCFullYear(), mo: dt.getUTCMonth() + 1, d: dt.getUTCDate() }
}
const daysInMonth = (y, mo) => new Date(Date.UTC(y, mo, 0)).getUTCDate()

// ── Repeating events ──

function parseRule(value) {
  const rule = Object.fromEntries(value.split(';').map((kv) => kv.split('=')).map(([k, v]) => [k.toUpperCase(), v]))
  return {
    freq: rule.FREQ,
    interval: Math.max(1, Number(rule.INTERVAL) || 1),
    count: rule.COUNT ? Number(rule.COUNT) : null,
    until: rule.UNTIL ? parseParts(rule.UNTIL) : null,
    byDay: rule.BYDAY ? rule.BYDAY.split(',').map((d) => {
      const m = /^([+-]?\d+)?([A-Z]{2})$/.exec(d)
      return m ? { n: m[1] ? Number(m[1]) : null, wd: WEEKDAYS.indexOf(m[2]) } : null
    }).filter(Boolean) : [],
    byMonthDay: rule.BYMONTHDAY ? rule.BYMONTHDAY.split(',').map(Number) : [],
  }
}

// The nth weekday of a month (n = -1 is the last one), as a day number.
function nthWeekday(y, mo, wd, n) {
  const days = daysInMonth(y, mo)
  const matches = []
  for (let d = 1; d <= days; d++) if (new Date(Date.UTC(y, mo - 1, d)).getUTCDay() === wd) matches.push(d)
  const day = n > 0 ? matches[n - 1] : matches[matches.length + n]
  return day ? Date.UTC(y, mo - 1, day) / DAY : null
}

/** Start dates (as wall-clock parts) of every occurrence, oldest first, up to `windowEnd`. */
export function expandRule(start, ruleText, windowEnd, tzid) {
  const rule = parseRule(ruleText)
  const untilTs = rule.until ? toTimestamp(rule.until, rule.until.utc ? null : tzid) : Infinity
  const startDay = partsDay(start)
  const out = []
  const push = (dayNumber) => {
    if (dayNumber < startDay) return true
    const p = withDay(start, dayNumber)
    const ts = toTimestamp(p, tzid)
    if (ts > untilTs || ts > windowEnd) return false
    if (rule.count != null && out.length >= rule.count) return false
    out.push(p)
    return out.length < MAX_PER_EVENT
  }

  if (rule.freq === 'DAILY') {
    for (let day = startDay; ; day += rule.interval) if (!push(day)) break
  } else if (rule.freq === 'WEEKLY') {
    const days = rule.byDay.length ? rule.byDay.map((b) => b.wd).sort((a, b) => a - b) : [new Date(startDay * DAY).getUTCDay()]
    const weekStart = startDay - new Date(startDay * DAY).getUTCDay()
    outer: for (let w = weekStart; ; w += 7 * rule.interval) {
      for (const wd of days) if (!push(w + wd)) break outer
    }
  } else if (rule.freq === 'MONTHLY' || rule.freq === 'YEARLY') {
    const step = rule.freq === 'MONTHLY' ? rule.interval : rule.interval * 12
    outer: for (let i = 0; ; i += step) {
      const y = start.y + Math.floor((start.mo - 1 + i) / 12)
      const mo = ((start.mo - 1 + i) % 12) + 1
      let dayNumbers
      if (rule.freq === 'MONTHLY' && rule.byDay.length) {
        dayNumbers = rule.byDay.map((b) => nthWeekday(y, mo, b.wd, b.n ?? 1)).filter((n) => n != null)
      } else {
        const wanted = rule.byMonthDay.length ? rule.byMonthDay : [start.d]
        dayNumbers = wanted
          .map((d) => (d < 0 ? daysInMonth(y, mo) + d + 1 : d))
          .filter((d) => d >= 1 && d <= daysInMonth(y, mo)) // Jan 31 monthly skips short months, like Google
          .map((d) => Date.UTC(y, mo - 1, d) / DAY)
      }
      for (const n of dayNumbers.sort((a, b) => a - b)) if (!push(n)) break outer
      if (y > new Date(windowEnd).getUTCFullYear() + 1) break
    }
  } else {
    push(startDay)
  }
  return out
}

// ── Events ──

/**
 * Every event in one .ics file between `from` and `to`, as
 * { uid, title, start, end, allDay, location }. Also returns the calendar's own name.
 */
export function parseIcs(text, { from, to }) {
  const lines = parseLines(text)
  let calendarName = null
  const vevents = []
  let current = null
  let depth = 0
  for (const line of lines) {
    if (line.name === 'BEGIN') {
      depth += 1
      if (line.value === 'VEVENT') current = {}
    } else if (line.name === 'END') {
      depth -= 1
      if (line.value === 'VEVENT' && current) { vevents.push(current); current = null }
    } else if (current && depth >= 2) {
      if (line.name === 'EXDATE') (current.EXDATE ??= []).push(line)
      else current[line.name] ??= line
    } else if (line.name === 'X-WR-CALNAME') calendarName = unescapeText(line.value)
  }

  // Edited single occurrences of a repeating event (RECURRENCE-ID) replace the generated one.
  const overridden = new Set()
  for (const ev of vevents) {
    if (ev['RECURRENCE-ID'] && ev.UID) {
      const p = parseParts(ev['RECURRENCE-ID'].value)
      if (p) overridden.add(`${ev.UID.value}@${toTimestamp(p, ev['RECURRENCE-ID'].params.TZID)}`)
    }
  }

  const events = []
  for (const ev of vevents) {
    if (!ev.DTSTART || ev.STATUS?.value === 'CANCELLED') continue
    const start = parseParts(ev.DTSTART.value)
    if (!start) continue
    const tzid = ev.DTSTART.params.TZID
    const allDay = start.dateOnly
    const startTs = toTimestamp(start, tzid)
    let length = allDay ? DAY : 0
    const endParts = ev.DTEND && parseParts(ev.DTEND.value)
    if (endParts) length = toTimestamp(endParts, ev.DTEND.params.TZID ?? tzid) - startTs
    else if (ev.DURATION) length = parseDuration(ev.DURATION.value)

    const uid = ev.UID?.value ?? `${startTs}-${ev.SUMMARY?.value ?? ''}`
    const base = { uid, title: unescapeText(ev.SUMMARY?.value ?? '') || '(No title)', allDay, location: ev.LOCATION ? unescapeText(ev.LOCATION.value) : null }
    const excluded = new Set((ev.EXDATE ?? []).flatMap((line) => line.value.split(',').map((v) => {
      const p = parseParts(v)
      return p ? toTimestamp(p, line.params.TZID ?? tzid) : null
    })))

    const starts = ev.RRULE && !ev['RECURRENCE-ID']
      ? expandRule(start, ev.RRULE.value, to, tzid).map((p) => toTimestamp(p, tzid))
      : [startTs]
    for (const s of starts) {
      if (excluded.has(s) || (ev.RRULE && overridden.has(`${uid}@${s}`))) continue
      const e = s + Math.max(length, 0)
      // All-day events end at the start of the next day; keep the end inside the last day.
      const end = allDay ? e - 1 : e
      if (end < from || s > to) continue
      events.push({ ...base, start: s, end })
    }
  }
  return { calendarName, events }
}

function parseDuration(value) {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(value)
  if (!m) return 0
  const [, sign, w, d, h, mi, s] = m
  const ms = (((+(w ?? 0) * 7 + +(d ?? 0)) * 24 + +(h ?? 0)) * 60 + +(mi ?? 0)) * 60_000 + +(s ?? 0) * 1000
  return sign === '-' ? -ms : ms
}

// ── Files ──

/** The .ics files in a .zip (Google's export), as [{ name, text }]. Uses the browser's own unzip. */
export async function readZip(buffer) {
  const bytes = new Uint8Array(buffer)
  const view = new DataView(buffer)
  // Find the end-of-central-directory record, then walk the directory.
  let eocd = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 66_000); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw new Error('That .zip file couldn’t be opened.')
  const entries = view.getUint16(eocd + 10, true)
  let p = view.getUint32(eocd + 16, true)
  const files = []
  const decoder = new TextDecoder()
  for (let i = 0; i < entries; i++) {
    const method = view.getUint16(p + 10, true)
    const size = view.getUint32(p + 20, true)
    const nameLen = view.getUint16(p + 28, true)
    const extraLen = view.getUint16(p + 30, true)
    const commentLen = view.getUint16(p + 32, true)
    const local = view.getUint32(p + 42, true)
    const name = decoder.decode(bytes.subarray(p + 46, p + 46 + nameLen))
    p += 46 + nameLen + extraLen + commentLen
    if (!name.toLowerCase().endsWith('.ics')) continue
    const dataStart = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
    const data = bytes.subarray(dataStart, dataStart + size)
    let text
    if (method === 0) text = decoder.decode(data)
    else if (method === 8) text = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()
    else continue
    files.push({ name: name.split('/').pop(), text })
  }
  return files
}

/** Calendar name from a Google export file name: "you@gmail.com.ics" → "you@gmail.com". */
export const nameFromFile = (fileName) => fileName.replace(/\.ics$/i, '').replace(/_/g, ' ')
