// How well a student knows each topic, from their recent answers (quiz answers and flashcard
// "Got it" / "Still learning" ratings). Only the latest attempts count, so improving shows quickly.

const RECENT_ATTEMPTS = 8

export const LEVELS = {
  untested: { label: 'Not tested', color: 'var(--mochi-text-muted)', bg: 'var(--mochi-hover)' },
  weak: { label: 'Weak', color: 'var(--mochi-danger)', bg: 'color-mix(in srgb, var(--mochi-danger) 9%, transparent)' },
  shaky: { label: 'Shaky', color: 'var(--mochi-warning)', bg: 'color-mix(in srgb, var(--mochi-warning) 13%, transparent)' },
  strong: { label: 'Strong', color: 'var(--mochi-success)', bg: 'color-mix(in srgb, var(--mochi-success) 13%, transparent)' },
}

export const levelFor = (accuracy, attempts) => {
  if (!attempts) return 'untested'
  if (accuracy < 0.6) return 'weak'
  if (accuracy < 0.85) return 'shaky'
  return 'strong'
}

// → [{ topic, attempts, correct, accuracy (0-1 or null), level }] in the set's topic order.
export const topicStats = (topics, attempts) => {
  const byTopic = new Map(topics.map((name) => [name, []]))
  for (const attempt of attempts) {
    if (!byTopic.has(attempt.topic)) byTopic.set(attempt.topic, [])
    byTopic.get(attempt.topic).push(attempt)
  }
  return [...byTopic.entries()].map(([topic, list]) => {
    const recent = list.sort((a, b) => b.at - a.at).slice(0, RECENT_ATTEMPTS)
    const correct = recent.filter((a) => a.correct).length
    const accuracy = recent.length ? correct / recent.length : null
    return { topic, attempts: list.length, recentCount: recent.length, correct, accuracy, level: levelFor(accuracy, recent.length) }
  })
}

// Weakest first; untested topics are not "weak" (we don't know yet).
export const weakTopics = (stats) => stats
  .filter((s) => s.level === 'weak' || s.level === 'shaky')
  .sort((a, b) => a.accuracy - b.accuracy)
  .map((s) => s.topic)

// One number for a whole set: share of topics that are strong, partially counting shaky ones.
export const setMastery = (stats) => {
  if (!stats.length) return { percent: 0, tested: 0, total: 0 }
  const tested = stats.filter((s) => s.level !== 'untested').length
  const score = stats.reduce((sum, s) => sum + (s.level === 'strong' ? 1 : s.level === 'shaky' ? 0.5 : 0), 0)
  return { percent: Math.round((score / stats.length) * 100), tested, total: stats.length }
}
