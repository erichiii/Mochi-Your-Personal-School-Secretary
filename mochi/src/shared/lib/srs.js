// Spaced repetition (a simplified SM-2, the method Anki is based on), in whole days.
// Each card stores: dueAt (ms, null = new), interval (days), ease, reps, lapses, lastReviewedAt.
//   Again → relearn: due again today, ease drops, counted as a lapse
//   Hard  → small step forward, ease drops a little
//   Good  → 1 day, then 3 days, then interval × ease
//   Easy  → bigger jump, ease rises

export const RATINGS = [
  { key: 'again', label: 'Again', shortcut: '1' },
  { key: 'hard', label: 'Hard', shortcut: '2' },
  { key: 'good', label: 'Good', shortcut: '3' },
  { key: 'easy', label: 'Easy', shortcut: '4' },
]

const DAY = 86_400_000
const DEFAULT_EASE = 2.5
const MIN_EASE = 1.3
const MAX_INTERVAL = 365

export const startOfDay = (time) => { const d = new Date(time); d.setHours(0, 0, 0, 0); return d.getTime() }
export const endOfDay = (time) => startOfDay(time) + DAY - 1

export const isNewCard = (card) => !card.reps && card.dueAt == null
// New cards count as due; a reviewed card is due once its day arrives.
export const isDue = (card, now = Date.now()) => card.dueAt == null || card.dueAt <= endOfDay(now)

// Returns the card fields to save after a rating. Pure: never mutates the card.
export const schedule = (card, rating, now = Date.now()) => {
  const ease = card.ease ?? DEFAULT_EASE
  const reps = card.reps ?? 0
  const interval = card.interval ?? 0
  const lapses = card.lapses ?? 0
  let next

  switch (rating) {
    case 'again':
      next = { reps: 0, interval: 0, ease: Math.max(MIN_EASE, ease - 0.2), lapses: reps > 0 ? lapses + 1 : lapses }
      break
    case 'hard':
      next = { reps: reps + 1, interval: reps === 0 ? 1 : Math.max(interval + 1, Math.round(interval * 1.2)), ease: Math.max(MIN_EASE, ease - 0.15), lapses }
      break
    case 'good':
      next = { reps: reps + 1, interval: reps === 0 ? 1 : reps === 1 ? 3 : Math.max(interval + 1, Math.round(interval * ease)), ease, lapses }
      break
    case 'easy':
      next = { reps: reps + 1, interval: reps === 0 ? 4 : Math.max(interval + 2, Math.round(interval * ease * 1.3)), ease: ease + 0.15, lapses }
      break
    default:
      throw new Error(`Unknown rating "${rating}"`)
  }

  next.interval = Math.min(next.interval, MAX_INTERVAL)
  next.ease = Math.round(next.ease * 100) / 100
  // Due at the start of the target day, so "due today" is simple to count.
  next.dueAt = startOfDay(now) + next.interval * DAY
  next.lastReviewedAt = now
  return next
}

// Human label for when a rating would bring the card back ("today", "1d", "3d", "2mo").
export const previewInterval = (card, rating, now = Date.now()) => {
  const days = schedule(card, rating, now).interval
  if (days === 0) return 'today'
  if (days < 30) return `${days}d`
  if (days < 365) return `${Math.round(days / 30)}mo`
  return '1y'
}
