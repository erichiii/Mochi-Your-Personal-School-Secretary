import { LEVELS } from '../../../shared/lib/mastery'

// Small pieces shared by the Review screens.

export function LevelBadge({ level, accuracy }) {
  const meta = LEVELS[level]
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: meta.bg, color: meta.color }}>
      {meta.label}{accuracy != null && level !== 'untested' ? ` · ${Math.round(accuracy * 100)}%` : ''}
    </span>
  )
}

// Stacked bar: how many topics are strong / shaky / weak / untested.
export function MasteryBar({ stats, height = 8 }) {
  const total = stats.length || 1
  const order = ['strong', 'shaky', 'weak', 'untested']
  return (
    <div className="flex w-full overflow-hidden rounded-full" style={{ height, background: 'var(--mochi-hover)' }} role="img"
      aria-label={order.map((lvl) => `${stats.filter((s) => s.level === lvl).length} ${LEVELS[lvl].label.toLowerCase()}`).join(', ')}>
      {order.filter((lvl) => lvl !== 'untested').map((lvl) => {
        const count = stats.filter((s) => s.level === lvl).length
        return count ? <div key={lvl} style={{ width: `${(count / total) * 100}%`, background: LEVELS[lvl].color }} /> : null
      })}
    </div>
  )
}

// A big flashcard that flips over when tapped (Space works too). Styles: .flashcard in index.css.
export function FlipCard({ card, flipped, onFlip, topic }) {
  if (!card) return null
  return (
    <button type="button" className="flashcard" data-flipped={flipped || undefined} onClick={onFlip} aria-label={flipped ? `Answer: ${card.back}. Tap to see the question.` : `${card.front}. Tap to see the answer.`}>
      <span className="flashcard__inner">
        <span className="flashcard__face" aria-hidden="true">
          {topic && <span className="flashcard__corner">{topic}</span>}
          <span className="flashcard__text">{card.front}</span>
          <span className="flashcard__hint">Tap to flip</span>
        </span>
        <span className="flashcard__face flashcard__face--back" aria-hidden="true">
          <span className="flashcard__corner">Answer</span>
          <span className="flashcard__text flashcard__text--back">{card.back}</span>
        </span>
      </span>
    </button>
  )
}
