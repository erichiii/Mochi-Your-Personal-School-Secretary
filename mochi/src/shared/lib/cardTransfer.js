// Moving flashcards in and out of Mochi as plain text.
//
// Import accepts what Anki ("Notes in Plain Text") and Quizlet export: one card per line,
// front and back separated by a tab. Comma- or semicolon-separated files (CSV) work too.
// Export writes tab-separated text, which both Anki and Quizlet can import.

const ENTITIES = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" }

// Anki fields can hold HTML: keep line breaks, drop the rest of the markup.
const cleanField = (value) => value
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<\/(div|p)>/gi, '\n')
  .replace(/<[^>]+>/g, '')
  .replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity])
  .replace(/\n{2,}/g, '\n')
  .trim()

// Splits one CSV line, respecting "quoted, fields" and doubled "" quotes.
const splitQuoted = (line, separator) => {
  const fields = []
  let field = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { field += '"'; i++ }
      else if (ch === '"') quoted = false
      else field += ch
    } else if (ch === '"' && field === '') quoted = true
    else if (ch === separator) { fields.push(field); field = '' }
    else field += ch
  }
  fields.push(field)
  return fields
}

const detectSeparator = (lines, header) => {
  if (header === 'tab' || header === '\t') return '\t'
  if (header === 'comma' || header === ',') return ','
  if (header === 'semicolon' || header === ';') return ';'
  if (lines.some((l) => l.includes('\t'))) return '\t'
  if (lines.every((l) => l.includes(';')) && !lines.every((l) => l.includes(','))) return ';'
  return ','
}

/**
 * Text from Anki, Quizlet or a CSV → { cards: [{ front, back }], skipped }.
 * Lines without both a front and a back are skipped (and counted).
 */
export function parseCards(text = '') {
  const allLines = String(text).replace(/\r\n?/g, '\n').split('\n')
  // Anki adds header lines such as "#separator:tab" and "#html:true".
  const header = allLines.find((l) => l.startsWith('#separator:'))?.slice('#separator:'.length).trim().toLowerCase()
  const lines = allLines.filter((l) => l.trim() && !l.startsWith('#'))
  if (!lines.length) return { cards: [], skipped: 0 }

  const separator = detectSeparator(lines, header)
  const cards = []
  let skipped = 0
  for (const line of lines) {
    const [front = '', back = ''] = separator === '\t' ? line.split('\t') : splitQuoted(line, separator)
    const card = { front: cleanField(front), back: cleanField(back) }
    if (card.front && card.back) cards.push(card)
    else skipped++
  }
  return { cards, skipped }
}

// Tabs and line breaks inside a field would break the one-card-per-line format.
const exportField = (value = '') => String(value).replace(/\t/g, ' ').replace(/\r?\n/g, '<br>')

/** Cards → tab-separated text that Anki and Quizlet can import. */
export const exportCards = (cards) => cards.map((c) => `${exportField(c.front)}\t${exportField(c.back)}`).join('\n')
