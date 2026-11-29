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

export function FlipCard({ card, flipped, onFlip, topic }) {
  if (!card) return null
  const face = { position: 'absolute', inset: 0, backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px', borderRadius: '20px', border: '2px solid var(--mochi-lavender-mid)', boxShadow: '0 4px 24px rgba(0,0,0,0.06)', textAlign: 'center', overflowY: 'auto' }
  return (
    <button type="button" onClick={onFlip} aria-label={flipped ? 'Show question' : 'Show answer'}
      style={{ width: '100%', maxWidth: '640px', height: '280px', perspective: '1000px', cursor: 'pointer', flexShrink: 0, background: 'none', border: 'none', padding: 0 }}>
      <div style={{ position: 'relative', width: '100%', height: '100%', transformStyle: 'preserve-3d', transition: 'transform 0.45s ease', transform: flipped ? 'rotateY(180deg)' : 'none' }}>
        <div style={{ ...face, background: 'var(--mochi-surface)' }} aria-hidden={flipped}>
          {topic && <p className="mb-3 text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--mochi-text-muted)' }}>{topic}</p>}
          <p style={{ color: 'var(--mochi-text)', fontSize: '19px', fontWeight: 600, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{card.front}</p>
          <p className="mt-5 text-[10px]" style={{ color: 'var(--mochi-text-muted)' }}>Click or press Space to flip</p>
        </div>
        <div style={{ ...face, background: 'var(--mochi-lavender)', transform: 'rotateY(180deg)' }} aria-hidden={!flipped}>
          <p className="mb-3 text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--mochi-lavender-dark)', opacity: 0.7 }}>Answer</p>
          <p style={{ color: 'var(--mochi-lavender-dark)', fontSize: '17px', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{card.back}</p>
        </div>
      </div>
    </button>
  )
}
