// A study set is one piece of material (a notebook, some notes, or uploaded PDFs) plus
// everything made from it: a topic outline, flashcards and
// quiz questions. Every card and question is tagged with one of the set's topics.

export const GENERAL_TOPIC = 'General'

export const emptyTopics = () => [{ name: GENERAL_TOPIC, summary: '', points: [] }]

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

// ── v12: Notes and Study merged ───────────────────────────────
// Every study set now belongs to a module (a page in a notebook): the module's Flashcards and
// Quiz tabs are that set. Sets made from one page link to that page; the rest get a new module.

const escapeHtml = (text = '') => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// A set's topic outline as a page of key concepts.
export const topicsToHtml = (topics = []) => topics
  .filter((t) => t.name && (t.summary || t.points?.length))
  .map((t) => [
    `<h2>${escapeHtml(t.name)}</h2>`,
    t.summary ? `<p>${escapeHtml(t.summary)}</p>` : '',
    t.points?.length ? `<ul>${t.points.map((p) => `<li><p><strong>${escapeHtml(p.label)}</strong>${p.detail ? ` — ${escapeHtml(p.detail)}` : ''}</p></li>`).join('')}</ul>` : '',
  ].join(''))
  .join('')

const toBase64 = (text) => {
  let binary = ''
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte)
  return btoa(binary)
}

// The material a set was made from, kept as a resource so it can be opened and studied from again.
export const sourceResource = (text, id = crypto.randomUUID()) => ({
  id,
  type: 'file',
  name: 'Original material.txt',
  label: 'Original material',
  mimeType: 'text/plain',
  dataUrl: `data:text/plain;base64,${toBase64(text)}`,
  text,
})

export const linkSetsToModules = async ({ studySets, notes, subjects }) => {
  const now = Date.now()
  const allSubjects = await subjects.toArray()
  const allNotes = await notes.toArray()
  const linked = new Set(allNotes.map((n) => n.setId).filter((id) => id != null))
  const isNotebook = (s) => s.parentId != null && allSubjects.some((p) => p.id === s.parentId && p.parentId == null)
  const notebooks = allSubjects.filter(isNotebook)
  const fallbackNotebooks = new Map() // name → id

  const fallbackNotebook = async (name) => {
    if (fallbackNotebooks.has(name)) return fallbackNotebooks.get(name)
    let folder = allSubjects.find((s) => s.parentId == null && s.name === 'Study sets')
    if (!folder) {
      folder = { name: 'Study sets', parentId: null, courseId: null, color: '#FF8FAB', createdAt: now }
      folder.id = await subjects.add(folder)
      allSubjects.push(folder)
    }
    let notebook = allSubjects.find((s) => s.parentId === folder.id && s.name === name)
    if (!notebook) {
      notebook = { name, parentId: folder.id, courseId: null, color: '#C9B8F5', createdAt: now }
      notebook.id = await subjects.add(notebook)
      allSubjects.push(notebook)
    }
    fallbackNotebooks.set(name, notebook.id)
    return notebook.id
  }

  for (const set of await studySets.toArray()) {
    if (linked.has(set.id)) continue
    const sources = set.sources ?? []
    const noteSources = sources.filter((s) => s.type === 'note')

    // Made from a single page: that page becomes the module.
    const onlyNote = noteSources.length === 1 ? allNotes.find((n) => n.id === noteSources[0].id && n.setId == null) : null
    if (onlyNote) {
      await notes.update(onlyNote.id, { setId: set.id })
      onlyNote.setId = set.id
      continue
    }

    const fromNotebook = sources.find((s) => s.type === 'notebook' && allSubjects.some((x) => x.id === s.id))?.id
    const forCourse = set.courseId != null ? notebooks.find((n) => n.courseId === set.courseId)?.id : null
    const subjectId = fromNotebook ?? forCourse ?? await fallbackNotebook('My decks')
    const content = topicsToHtml(set.topics)
    await notes.add({
      title: set.title || 'Untitled',
      content,
      subjectId,
      isPinned: false,
      setId: set.id,
      resources: set.sourceText?.trim() ? [sourceResource(set.sourceText)] : [],
      createdAt: set.createdAt ?? now,
      updatedAt: set.updatedAt ?? now,
    })
  }
}

// Custom tabs, Primer, Reviewer and Practice Test are gone. Their writing is kept: a Primer
// becomes the Key concepts version (if there wasn't one), everything else is added to the end
// of the detailed notes under its old tab name.
const OLD_TAB_LABELS = { primer: 'Primer', reviewer: 'Reviewer', test: 'Practice Test' }
const hasText = (html) => Boolean(String(html ?? '').replace(/<[^>]+>/g, '').trim())

export const foldRemovedTabs = (note) => {
  const studyContent = note.studyContent ?? {}
  const customContent = note.customTabContent ?? {}
  const customLabels = new Map((note.moduleTabs ?? []).filter((t) => t.kind === 'custom').map((t) => [t.id, t.label]))
  if (!note.moduleTabs && !note.studyContent && !note.customTabContent) return null

  const variants = { ...(note.noteVariants ?? {}) }
  const extras = []
  if (hasText(studyContent.primer) && !hasText(variants.short)) variants.short = studyContent.primer
  else if (hasText(studyContent.primer)) extras.push(['Primer', studyContent.primer])
  for (const key of ['reviewer', 'test']) if (hasText(studyContent[key])) extras.push([OLD_TAB_LABELS[key], studyContent[key]])
  for (const [id, html] of Object.entries(customContent)) if (hasText(html)) extras.push([customLabels.get(id) || 'More notes', html])

  const appended = extras.map(([label, html]) => `<h2>${escapeHtml(label)}</h2>${html}`).join('')
  const content = `${note.content ?? ''}${appended}`
  if (variants.long) variants.long = `${variants.long}${appended}`
  return { content, noteVariants: variants }
}
