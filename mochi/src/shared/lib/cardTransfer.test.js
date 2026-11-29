import { describe, expect, it } from 'vitest'
import { exportCards, parseCards } from './cardTransfer'

describe('parseCards', () => {
  it('reads Quizlet-style tab-separated lines', () => {
    expect(parseCards('Mitochondria\tMakes ATP\nNucleus\tStores DNA\n')).toEqual({
      cards: [{ front: 'Mitochondria', back: 'Makes ATP' }, { front: 'Nucleus', back: 'Stores DNA' }],
      skipped: 0,
    })
  })

  it('reads an Anki plain-text export with headers and HTML', () => {
    const anki = '#separator:tab\n#html:true\nOsmosis\tWater moves<br>across a membrane&nbsp;&amp; evens it out\n'
    expect(parseCards(anki).cards).toEqual([{ front: 'Osmosis', back: 'Water moves\nacross a membrane & evens it out' }])
  })

  it('reads CSV with quoted commas', () => {
    expect(parseCards('"Cell, plant",Has a wall\n"Say ""hi""",Greeting').cards).toEqual([
      { front: 'Cell, plant', back: 'Has a wall' },
      { front: 'Say "hi"', back: 'Greeting' },
    ])
  })

  it('reads semicolon-separated files', () => {
    expect(parseCards('ATP;Energy, mostly\nDNA;Genes').cards).toEqual([
      { front: 'ATP', back: 'Energy, mostly' },
      { front: 'DNA', back: 'Genes' },
    ])
  })

  it('counts lines without a back as skipped', () => {
    expect(parseCards('Only a front\nFront\tBack')).toEqual({ cards: [{ front: 'Front', back: 'Back' }], skipped: 1 })
  })

  it('handles empty input and Windows line endings', () => {
    expect(parseCards('')).toEqual({ cards: [], skipped: 0 })
    expect(parseCards('A\tB\r\nC\tD\r\n').cards).toHaveLength(2)
  })
})

describe('exportCards', () => {
  it('writes one tab-separated card per line and keeps line breaks as <br>', () => {
    expect(exportCards([{ front: 'Q\t1', back: 'line one\nline two' }, { front: 'A', back: 'B' }]))
      .toBe('Q 1\tline one<br>line two\nA\tB')
  })

  it('round-trips through parseCards', () => {
    const cards = [{ front: 'Front', back: 'Two\nlines' }, { front: 'Comma, here', back: 'ok' }]
    expect(parseCards(exportCards(cards)).cards).toEqual(cards)
  })
})
