import { useMemo } from 'react'
import { Flame } from 'lucide-react'
import { buildActivity, describeDay } from '../../shared/lib/activity'

const WEEKS = 26
const ROW_LABELS = ['', 'Mon', '', 'Wed', '', 'Fri', '']

// GitHub-style squares: each day you reviewed cards, answered questions or finished tasks.
export default function ActivityTracker({ attempts, tasks, today }) {
  const { weeks, total, streak, activeDays } = useMemo(
    () => buildActivity({ attempts, tasks, today, weeks: WEEKS }),
    [attempts, tasks, today],
  )

  // A month name above the first week that starts in that month.
  const months = weeks.map((week, i) => {
    const month = new Date(week[0].date).getMonth()
    const prev = i ? new Date(weeks[i - 1][0].date).getMonth() : null
    return month !== prev ? new Date(week[0].date).toLocaleDateString(undefined, { month: 'short' }) : ''
  })

  return (
    <section className="mochi-panel dash-card" aria-labelledby="activity-title">
      <div className="dash-card__head">
        <h2 id="activity-title" className="mochi-page-title dash-card__title">Your activity</h2>
        {streak > 0 && (
          <span className="activity-streak" title="Days in a row with something done">
            <Flame size={16} aria-hidden="true" /> {streak} day{streak === 1 ? '' : 's'} in a row
          </span>
        )}
      </div>
      <p className="dash-card__sub">
        {total
          ? `${total} thing${total === 1 ? '' : 's'} done on ${activeDays} day${activeDays === 1 ? '' : 's'} in the last ${WEEKS} weeks.`
          : 'Review cards, take a quiz or finish a task, and your squares will start to fill in.'}
      </p>

      <div className="activity" style={{ '--weeks': WEEKS }} role="img" aria-label={`Activity for the last ${WEEKS} weeks: ${total} things done on ${activeDays} days.`}>
        <span aria-hidden="true" />
        {months.map((m, i) => <span key={i} className="activity__month" aria-hidden="true">{m}</span>)}
        {ROW_LABELS.map((label, row) => (
          <Row key={row} label={label} days={weeks.map((w) => w[row])} />
        ))}
      </div>

      <div className="activity-legend" aria-hidden="true">
        Less {[0, 1, 2, 3, 4].map((l) => <span key={l} className="activity__day" data-level={l} />)} More
      </div>
    </section>
  )
}

function Row({ label, days }) {
  return (
    <>
      <span className="activity__weekday" aria-hidden="true">{label}</span>
      {days.map((day) => (
        <span
          key={day.key}
          className="activity__day"
          data-level={day.level}
          data-future={day.future || undefined}
          title={day.future ? undefined : describeDay(day)}
        />
      ))}
    </>
  )
}
