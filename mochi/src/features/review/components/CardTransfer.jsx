import { useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import useStore from '../../../app/store/useStore'
import { exportCards, parseCards } from '../../../shared/lib/cardTransfer'
import { readTextFile } from '../../../shared/lib/files'

const fileName = (title) => `${(title || 'flashcards').replace(/[\\/:*?"<>|]+/g, '').trim() || 'flashcards'}.txt`

// Import cards from Anki or Quizlet, and export this set's cards for them.
export default function CardTransfer({ setId, data, topic }) {
  const addCardsToSet = useStore((s) => s.addCardsToSet)
  const showToast = useStore((s) => s.showToast)
  const fileRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [importTopic, setImportTopic] = useState(topic || data.topicNames[0])
  const [error, setError] = useState('')

  const { cards, skipped } = parseCards(text)

  const readFile = async (file) => {
    setError('')
    try { setText(await readTextFile(file)) } catch (e) { setError(e.message) }
    if (fileRef.current) fileRef.current.value = ''
  }

  const importCards = async () => {
    await addCardsToSet(setId, cards.map((c) => ({ ...c, topic: importTopic })))
    showToast(`Imported ${cards.length} card${cards.length === 1 ? '' : 's'}`)
    setText('')
    setOpen(false)
  }

  const download = () => {
    const blob = new Blob([exportCards(data.cards)], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = Object.assign(document.createElement('a'), { href: url, download: fileName(data.studySet.title) })
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="mochi-btn mochi-btn--secondary mochi-btn--sm">
          <Upload size={14} aria-hidden="true" /> Import from Anki or Quizlet
        </button>
        {data.cards.length > 0 && (
          <button type="button" onClick={download} className="mochi-btn mochi-btn--ghost mochi-btn--sm" title="Tab-separated text that Anki and Quizlet can import">
            <Download size={14} aria-hidden="true" /> Export cards
          </button>
        )}
      </div>

      {open && (
        <section className="mochi-panel flex flex-col gap-3 p-4" aria-label="Import cards">
          <p className="m-0 text-sm" style={{ color: 'var(--mochi-text-soft)' }}>
            In Anki, use File › Export › “Notes in Plain Text”. In Quizlet, use Export and keep “Tab” between term and definition. Then paste the text here or choose the file.
          </p>
          <textarea
            className="mochi-field"
            rows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'Mitochondria\tMakes ATP\nNucleus\tStores DNA'}
            aria-label="Cards to import, one per line"
            spellCheck={false}
          />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} className="mochi-btn mochi-btn--ghost mochi-btn--sm">Choose a file…</button>
            <input ref={fileRef} type="file" accept=".txt,.tsv,.csv,text/plain,text/csv" hidden onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0])} />
            <label className="flex items-center gap-2">
              <span className="mochi-label">Topic</span>
              <select className="mochi-field" value={importTopic} onChange={(e) => setImportTopic(e.target.value)} style={{ padding: '4px 8px' }}>
                {data.topicNames.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
          </div>
          <p className="m-0 text-sm font-semibold" role="status">
            {text.trim()
              ? `${cards.length} card${cards.length === 1 ? '' : 's'} found${skipped ? `, ${skipped} line${skipped === 1 ? '' : 's'} skipped (no back side)` : ''}.`
              : 'Nothing pasted yet.'}
          </p>
          {error && <p role="alert" className="m-0 text-sm font-semibold" style={{ color: 'var(--mochi-danger)' }}>{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={importCards} disabled={!cards.length} className="mochi-btn mochi-btn--primary mochi-btn--sm">
              Import {cards.length || ''} card{cards.length === 1 ? '' : 's'}
            </button>
            <button type="button" onClick={() => { setOpen(false); setText('') }} className="mochi-btn mochi-btn--ghost mochi-btn--sm">Cancel</button>
          </div>
        </section>
      )}
    </>
  )
}
