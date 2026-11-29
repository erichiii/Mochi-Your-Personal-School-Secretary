// A study set is one piece of material (a notebook, some notes, or uploaded PDFs) plus
// everything made from it: a topic outline (which is also the mind map), flashcards and
// quiz questions. Every card and question is tagged with one of the set's topics.

export const GENERAL_TOPIC = 'General'

export const emptyTopics = () => [{ name: GENERAL_TOPIC, summary: '', points: [] }]

// Mind-map positions the student dragged, saved as studySet.positions = { [key]: { x, y } }.
// Keys use the topic name (and point index), so they survive reordering topics.
export const topicKey = (name) => `t:${name}`
export const pointKey = (name, index) => `p:${name}:${index}`

// The same positions after a topic is renamed.
export const renamePositionKeys = (positions = {}, from, to) => Object.fromEntries(
  Object.entries(positions).map(([key, value]) => {
    if (key === topicKey(from)) return [topicKey(to), value]
    if (key.startsWith(`p:${from}:`)) return [`p:${to}:${key.slice(`p:${from}:`.length)}`, value]
    return [key, value]
  }),
)

// v10 upgrade (and restoring an older backup): every deck becomes a study set and keeps its
// cards and their review progress. Cards that were in no deck go into an "Unsorted cards" set.
export const migrateDecksToSets = async ({ decks, flashcards, studySets }) => {
  const now = Date.now()
  const setIdByDeck = new Map()
  for (const deck of await decks.toArray()) {
    const id = await studySets.add({
      title: deck.name || 'Untitled set',
      courseId: deck.courseId ?? null,
      sources: [],
      sourceText: '',
      topics: emptyTopics(),
      legacyDeckId: deck.id,
      createdAt: deck.createdAt ?? now,
      updatedAt: now,
    })
    setIdByDeck.set(deck.id, id)
  }

  const cards = await flashcards.toArray()
  let unsortedId = null
  if (cards.some((c) => c.setId == null && (c.deckId == null || !setIdByDeck.has(c.deckId)))) {
    unsortedId = await studySets.add({ title: 'Unsorted cards', courseId: null, sources: [], sourceText: '', topics: emptyTopics(), createdAt: now, updatedAt: now })
  }
  await flashcards.toCollection().modify((card) => {
    if (card.setId != null) return
    card.setId = setIdByDeck.get(card.deckId) ?? unsortedId
    card.topic = card.topic || GENERAL_TOPIC
  })
}
