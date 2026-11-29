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
