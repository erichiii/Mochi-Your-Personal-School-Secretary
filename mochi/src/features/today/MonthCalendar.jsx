import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Upload, X } from 'lucide-react'
import { dayKey, startOfDay } from '../../shared/lib/studyPlanner'
import useStore from '../../app/store/useStore'
import { eventsBetween, importCalendarFiles, listCalendars, removeCalendar } from './importedCalendars'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const firstOfMonth = (ts) => { const d = new Date(ts); return new Date(d.getFullYear(), d.getMonth(), 1).getTime() }
const shiftMonth = (ts, by) => { const d = new Date(ts); return new Date(d.getFullYear(), d.getMonth() + by, 1).getTime() }
const addDays = (ts, n) => { const d = new Date(ts); d.setDate(d.getDate() + n); return d.getTime() }
const clock = (ts) => new Date(ts).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })

// A month at a glance: your due dates and exams from Mochi, plus calendars you imported
// (Google Calendar's export, or any .ics file).
export default function MonthCalendar({ tasks, today }) {
  const [month, setMonth] = useState(() => firstOfMonth(today))
  const [selected, setSelected] = useState(() => dayKey(today))
  const showToast = useStore((s) => s.showToast)
  const [calendars, setCalendars] = useState([])
  const [events, setEvents] = useState([])
  const [version, setVersion] = useState(0) // bumps after an import or removal to reload
  const [error, setError] = useState('')
  const [showHelp, setShowHelp] = useState(false)
  const fileInput = useRef(null)

  // Six rows of weeks, starting on the Sunday on or before the 1st.
  const gridStart = addDays(month, -new Date(month).getDay())
  const days = useMemo(() => Array.from({ length: 42 }, (_, i) => addDays(gridStart, i)), [gridStart])
  const gridEnd = addDays(gridStart, 42)

  useEffect(() => {
    let cancelled = false
    Promise.all([listCalendars(), eventsBetween(gridStart, gridEnd)]).then(([cals, list]) => {
      if (cancelled) return
      setCalendars(cals)
      setEvents(list)
    })
    return () => { cancelled = true }
  }, [gridStart, gridEnd, version])

  // Everything on each day: Mochi tasks by due date, imported events across every day they span.
  const byDay = useMemo(() => {
    const map = new Map()
    const put = (key, item) => map.set(key, [...(map.get(key) ?? []), item])
    for (const t of tasks) {
      if (t.isDone || !Number.isFinite(t.deadline)) continue
      put(dayKey(t.deadline), { id: `t${t.id}`, kind: t.isExam ? 'exam' : 'task', title: t.title || 'Untitled task', to: `/tasks/planned?task=${t.id}` })
    }
    for (const e of events) {
      for (let d = startOfDay(e.start); d <= e.end; d = addDays(d, 1)) {
        put(dayKey(d), { id: `e${e.id}-${d}`, kind: 'event', title: e.title, time: e.allDay ? null : e.start, color: e.color, place: e.location })
      }
    }
    for (const list of map.values()) list.sort((a, b) => (a.time ?? 0) - (b.time ?? 0))
    return map
  }, [tasks, events])

  const importFiles = async (e) => {
    const files = [...e.target.files]
    e.target.value = ''
    if (!files.length) return
    setError('')
    try {
      const imported = await importCalendarFiles(files, calendars.map((c) => c.name))
      const total = imported.reduce((n, c) => n + c.count, 0)
      showToast(`Imported ${total} event${total === 1 ? '' : 's'} from ${imported.length} calendar${imported.length === 1 ? '' : 's'}`)
      setShowHelp(false)
      setVersion((v) => v + 1)
    } catch (err) {
      setError(err.message || 'That file couldn’t be read.')
    }
  }
  const remove = async (name) => {
    await removeCalendar(name)
    setVersion((v) => v + 1)
  }

  const todayKey = dayKey(today)
  const selectedItems = byDay.get(selected) ?? []
  const selectedLabel = new Date(`${selected}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })

  return (
    <section className="mochi-panel dash-card" aria-labelledby="calendar-title">
      <div className="dash-card__head">
        <h2 id="calendar-title" className="mochi-page-title dash-card__title">
          {new Date(month).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
        </h2>
        <button type="button" className="quiz-icon-btn" onClick={() => setMonth((m) => shiftMonth(m, -1))} aria-label="Previous month"><ChevronLeft size={18} aria-hidden="true" /></button>
        <button type="button" className="mochi-btn mochi-btn--ghost mochi-btn--sm" onClick={() => { setMonth(firstOfMonth(today)); setSelected(todayKey) }}>Today</button>
        <button type="button" className="quiz-icon-btn" onClick={() => setMonth((m) => shiftMonth(m, 1))} aria-label="Next month"><ChevronRight size={18} aria-hidden="true" /></button>
      </div>

      <div className="cal">
        {WEEKDAYS.map((d) => <span key={d} className="cal__weekday" aria-hidden="true">{d}</span>)}
        {days.map((ts) => {
          const key = dayKey(ts)
          const items = byDay.get(key) ?? []
          return (
            <button
              key={key}
              type="button"
              className="cal__day"
              data-outside={new Date(ts).getMonth() !== new Date(month).getMonth() || undefined}
              data-today={key === todayKey || undefined}
              aria-pressed={key === selected}
              aria-label={`${new Date(ts).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}${items.length ? `, ${items.length} item${items.length === 1 ? '' : 's'}` : ''}`}
              onClick={() => setSelected(key)}
            >
              <span className="cal__num">{new Date(ts).getDate()}</span>
              {items.slice(0, 2).map((item) => (
                <span key={item.id} className="cal__item" data-kind={item.kind} style={item.color ? { '--event': item.color } : undefined}>{item.title}</span>
              ))}
              {items.length > 2 && <span className="cal__more">+{items.length - 2}</span>}
            </button>
          )
        })}
      </div>

      <div className="cal-agenda">
        <p className="cal-agenda__date">{selectedLabel}</p>
        {selectedItems.length ? (
          <ul className="cal-agenda__list">
            {selectedItems.map((item) => (
              <li key={item.id} data-kind={item.kind} style={item.color ? { '--event': item.color } : undefined}>
                <span className="cal-agenda__time">{item.kind === 'event' ? (item.time ? clock(item.time) : 'All day') : item.kind === 'exam' ? 'Exam' : 'Due'}</span>
                {item.to
                  ? <Link to={item.to}>{item.title}</Link>
                  : <span className="cal-agenda__event">{item.title}{item.place && <small>{item.place}</small>}</span>}
              </li>
            ))}
          </ul>
        ) : <p className="dash-card__sub">Nothing on this day.</p>}
      </div>

      <div className="cal-import">
        {calendars.length > 0 && (
          <ul className="cal-import__list">
            {calendars.map((c) => (
              <li key={c.name} style={{ '--event': c.color }}>
                <span className="min-w-0 flex-1 truncate">{c.name}</span>
                <button type="button" className="quiz-icon-btn" onClick={() => remove(c.name)} aria-label={`Remove ${c.name}`} title="Remove this calendar"><X size={14} aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
        )}
        <div className="cal-import__actions">
          <button type="button" className="mochi-btn mochi-btn--secondary mochi-btn--sm" onClick={() => fileInput.current?.click()}>
            <Upload size={14} aria-hidden="true" /> {calendars.length ? 'Import again' : 'Import Google Calendar'}
          </button>
          <button type="button" className="study-link cal-import__how" onClick={() => setShowHelp((v) => !v)} aria-expanded={showHelp}>How?</button>
          <input ref={fileInput} type="file" accept=".ics,.zip,text/calendar" multiple hidden onChange={importFiles} />
        </div>
        {showHelp && (
          <ol className="cal-import__help">
            <li>Open Google Calendar on a computer, then <strong>Settings → Import &amp; export → Export</strong>.</li>
            <li>Pick the <strong>.zip</strong> file it downloads here. No need to unzip it.</li>
            <li>Import again whenever you want to bring in new events. Outlook and Apple Calendar <strong>.ics</strong> files work too.</li>
          </ol>
        )}
        {error && <p className="cal-google__error" role="alert">{error}</p>}
      </div>
    </section>
  )
}
