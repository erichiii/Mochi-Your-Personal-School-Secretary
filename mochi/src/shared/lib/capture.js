// Quick capture turns "front :: back" (or "front | back") into a flashcard.
const CARD_SEPARATOR = /\s+(?:::|\|)\s+/

/** "ATP :: energy currency" → { front: 'ATP', back: 'energy currency' }, otherwise null. */
export function parseQuickCard(text = '') {
  const match = CARD_SEPARATOR.exec(text)
  if (!match) return null
  const front = text.slice(0, match.index).trim()
  const back = text.slice(match.index + match[0].length).trim()
  return front && back ? { front, back } : null
}

/** The notebook id in a saved notes path like "/notes/4/12", or null. */
export function notebookFromPath(path) {
  const match = /^\/notes\/(\d+)/.exec(path ?? '')
  return match ? Number(match[1]) : null
}
