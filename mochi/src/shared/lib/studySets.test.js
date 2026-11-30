import { describe, expect, it } from 'vitest'
import { foldRemovedTabs, linkSetsToModules, topicsToHtml } from './studySets'

// Just enough of a Dexie table for the migration.
const table = (rows) => {
  let nextId = Math.max(0, ...rows.map((r) => r.id)) + 1
  return {
    rows,
    toArray: async () => rows.map((r) => ({ ...r })),
    add: async (row) => { const id = nextId++; rows.push({ ...row, id }); return id },
    update: async (id, data) => { Object.assign(rows.find((r) => r.id === id), data) },
  }
}

describe('topicsToHtml', () => {
  it('writes topics as key concepts and escapes text', () => {
    const html = topicsToHtml([{ name: 'A < B', summary: 'Why', points: [{ label: 'One', detail: 'Two' }] }])
    expect(html).toBe('<h2>A &lt; B</h2><p>Why</p><ul><li><p><strong>One</strong> — Two</p></li></ul>')
  })

  it('skips the empty General topic', () => {
    expect(topicsToHtml([{ name: 'General', summary: '', points: [] }])).toBe('')
  })
})

describe('foldRemovedTabs', () => {
  it('ignores notes that never had extra tabs', () => {
    expect(foldRemovedTabs({ content: '<p>hi</p>' })).toBeNull()
  })

  it('turns a primer into key concepts and keeps the rest under headings', () => {
    const folded = foldRemovedTabs({
      content: '<p>notes</p>',
      noteVariants: { long: '<p>notes</p>' },
      studyContent: { primer: '<p>primer</p>', test: '<p>q1</p>' },
      moduleTabs: [{ id: 'custom-1', label: 'Lab', kind: 'custom' }],
      customTabContent: { 'custom-1': '<p>lab</p>' },
    })
    expect(folded.noteVariants.short).toBe('<p>primer</p>')
    expect(folded.content).toBe('<p>notes</p><h2>Practice Test</h2><p>q1</p><h2>Lab</h2><p>lab</p>')
    expect(folded.noteVariants.long).toBe(folded.content)
  })

  it('keeps an existing short version and appends the primer instead', () => {
    const folded = foldRemovedTabs({ content: '', noteVariants: { short: '<p>s</p>' }, studyContent: { primer: '<p>p</p>' } })
    expect(folded.noteVariants.short).toBe('<p>s</p>')
    expect(folded.content).toBe('<h2>Primer</h2><p>p</p>')
  })
})

describe('linkSetsToModules', () => {
  const folder = { id: 1, name: 'Year 2', parentId: null }
  const notebook = { id: 2, name: 'Biology', parentId: 1, courseId: 7 }

  it('links a set made from one page to that page', async () => {
    const notes = table([{ id: 10, title: 'Cells', subjectId: 2 }])
    const studySets = table([{ id: 5, title: 'Cells', sources: [{ type: 'notebook', id: 2 }, { type: 'note', id: 10 }], topics: [] }])
    await linkSetsToModules({ notes, studySets, subjects: table([folder, notebook]) })
    expect(notes.rows).toHaveLength(1)
    expect(notes.rows[0].setId).toBe(5)
  })

  it('gives other sets a new module in their notebook, with the material as a resource', async () => {
    const notes = table([])
    const studySets = table([{ id: 6, title: 'Midterm', courseId: 7, sources: [{ type: 'file', name: 'a.pdf' }], sourceText: 'Mitochondria make ATP.', topics: [{ name: 'Energy', summary: 'ATP', points: [] }] }])
    await linkSetsToModules({ notes, studySets, subjects: table([folder, notebook]) })
    const [module] = notes.rows
    expect(module).toMatchObject({ title: 'Midterm', subjectId: 2, setId: 6, content: '<h2>Energy</h2><p>ATP</p>' })
    expect(module.resources[0]).toMatchObject({ type: 'file', label: 'Original material', text: 'Mitochondria make ATP.' })
  })

  it('puts sets with no notebook into a "Study sets" folder, once', async () => {
    const subjects = table([])
    const notes = table([])
    const studySets = table([{ id: 1, title: 'A', topics: [] }, { id: 2, title: 'B', topics: [] }])
    await linkSetsToModules({ notes, studySets, subjects })
    expect(subjects.rows.map((s) => s.name)).toEqual(['Study sets', 'My decks'])
    expect(notes.rows.map((n) => n.subjectId)).toEqual([subjects.rows[1].id, subjects.rows[1].id])
  })

  it('leaves sets that already have a module alone', async () => {
    const notes = table([{ id: 3, title: 'X', subjectId: 2, setId: 9 }])
    await linkSetsToModules({ notes, studySets: table([{ id: 9, title: 'X', topics: [] }]), subjects: table([folder, notebook]) })
    expect(notes.rows).toHaveLength(1)
  })
})
