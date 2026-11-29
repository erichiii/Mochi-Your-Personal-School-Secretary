import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Loader2, Pencil, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import useStore from '../../../app/store/useStore'
import ConfirmModal from '../../../shared/components/ConfirmModal'
import { aiAvailable, generateTopicCards } from '../../../shared/lib/gemini'
import { isDue } from '../../../shared/lib/srs'
import { FlipCard, LevelBadge } from '../components/StudyBits'
import CardTransfer from '../components/CardTransfer'

export default function CardsTab({ setId, data }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const topicFilter = searchParams.get('topic') || ''
  const [view, setView] = useState(data.cards.length ? 'study' : 'manage')

  const setTopic = (topic) => setSearchParams(topic ? { topic } : {}, { replace: true })

  return (
    <div className="h-full overflow-y-auto px-5 py-5 sm:px-8">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="mochi-segmented" role="tablist">
            {[['study', 'Study'], ['manage', `All cards (${data.cards.length})`]].map(([key, label]) => (
              <button key={key} type="button" role="tab" aria-selected={view === key} onClick={() => setView(key)}>{label}</button>
            ))}
          </div>
          <span className="flex-1" />
          <label className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--mochi-text-muted)' }}>Topic
            <select className="mochi-field" value={topicFilter} onChange={(e) => setTopic(e.target.value)} style={{ padding: '4px 8px', fontSize: '13px' }}>
              <option value="">All topics</option>
              {data.topicNames.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
        </div>

        {view === 'study'
          ? <StudySession key={topicFilter} setId={setId} data={data} topic={topicFilter} onManage={() => setView('manage')} />
          : <ManageCards setId={setId} data={data} topic={topicFilter} />}
      </div>
    </div>
  )
}

function StudySession({ data, topic, onManage }) {
  const { rateCard, recordAttempt } = useStore()
  const pool = useMemo(() => data.cards.filter((c) => !topic || c.topic === topic), [data.cards, topic])
  // The queue is fixed when the session starts; "Still learning" sends a card to the back.
  const [queue, setQueue] = useState(() => pool.filter((c) => isDue(c)).sort((a, b) => (a.dueAt ?? 0) - (b.dueAt ?? 0)).map((c) => c.id))
  const [practice, setPractice] = useState(false) // practising cards that aren't due: counts for weak spots, schedule unchanged
  const [position, setPosition] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [busy, setBusy] = useState(false)
  const [results, setResults] = useState([]) // { topic, knew }

  const card = position < queue.length ? data.cards.find((c) => c.id === queue[position]) : null
  const done = queue.length > 0 && position >= queue.length

  const rate = async (knewIt) => {
    if (!card || !flipped || busy) return
    setBusy(true)
    try {
      if (practice) await recordAttempt({ setId: card.setId, topic: card.topic, itemType: 'card', itemId: card.id, correct: knewIt })
      else await rateCard(card.id, knewIt)
      setResults((r) => [...r, { topic: card.topic, knew: knewIt }])
      if (!knewIt) setQueue((q) => [...q, card.id])
      setPosition((p) => p + 1)
      setFlipped(false)
    } finally {
      setBusy(false)
    }
  }

  const startPractice = () => {
    setPractice(true)
    setQueue([...pool].sort(() => Math.random() - 0.5).map((c) => c.id))
    setPosition(0); setFlipped(false); setResults([])
  }

  const onKey = useEffectEvent((e) => {
    const tag = e.target?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !card) return
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setFlipped((v) => !v) }
    else if (flipped && (e.key === '1' || e.key === 'ArrowLeft')) { e.preventDefault(); rate(false) }
    else if (flipped && (e.key === '2' || e.key === 'ArrowRight')) { e.preventDefault(); rate(true) }
  })
  useEffect(() => {
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Skip a card that was deleted mid-session.
  const [skipped, setSkipped] = useState(-1)
  if (!done && position < queue.length && !card && skipped !== position) { setSkipped(position); setPosition(position + 1) }

  if (pool.length === 0) {
    return (
      <div className="mochi-panel flex flex-col items-center gap-3 px-6 py-12 text-center">
        <p className="m-0 text-lg font-bold">No flashcards{topic ? ` for ${topic}` : ''} yet</p>
        <button type="button" onClick={onManage} className="mochi-btn mochi-btn--primary">Add or generate cards</button>
      </div>
    )
  }

  if (queue.length === 0) {
    return (
      <div className="mochi-panel flex flex-col items-center gap-3 px-6 py-12 text-center">
        <Check size={36} style={{ color: 'var(--mochi-success)' }} />
        <p className="m-0 text-lg font-bold">Nothing due{topic ? ` in ${topic}` : ''}</p>
        <p className="m-0 max-w-sm text-sm" style={{ color: 'var(--mochi-text-soft)' }}>These cards come back when it's time to review them. You can still practise now. It counts toward your weak spots but won't change when cards are due.</p>
        <button type="button" onClick={startPractice} className="mochi-btn mochi-btn--primary">Practise {pool.length} card{pool.length === 1 ? '' : 's'} anyway</button>
      </div>
    )
  }

  if (done) {
    const knew = results.filter((r) => r.knew).length
    const byTopic = [...new Set(results.map((r) => r.topic))].map((t) => {
      const list = results.filter((r) => r.topic === t)
      return { topic: t, rate: list.filter((r) => r.knew).length / list.length }
    }).sort((a, b) => a.rate - b.rate)
    return (
      <div className="mochi-panel flex flex-col items-center gap-3 px-6 py-10 text-center">
        <p className="mochi-page-title m-0 text-2xl">Session done!</p>
        <p className="m-0 text-sm" style={{ color: 'var(--mochi-text-soft)' }}>You knew {knew} of {results.length} answers ({Math.round((knew / results.length) * 100)}%).</p>
        <ul className="m-0 flex w-full max-w-sm list-none flex-col gap-1.5 p-0 text-left">
          {byTopic.map((t) => (
            <li key={t.topic} className="flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 truncate font-semibold">{t.topic}</span>
              <LevelBadge level={t.rate >= 0.85 ? 'strong' : t.rate >= 0.6 ? 'shaky' : 'weak'} accuracy={t.rate} />
            </li>
          ))}
        </ul>
        <button type="button" onClick={startPractice} className="mochi-btn mochi-btn--secondary mt-2"><RotateCcw size={14} /> Practise again</button>
      </div>
    )
  }

  if (!card) return null
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex w-full max-w-2xl items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ background: 'var(--mochi-border)' }}>
          <div style={{ height: '100%', width: `${(position / queue.length) * 100}%`, background: 'var(--mochi-pink-dark)', transition: 'width .3s' }} />
        </div>
        <span className="text-xs font-semibold" style={{ color: 'var(--mochi-text-muted)' }}>{queue.length - position} left{practice ? ' · practice' : ''}</span>
      </div>
      {/* The next card slides in, so rating a card visibly moves you along the deck. */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${card.id}-${position}`}
          className="flex w-full justify-center"
          initial={{ opacity: 0, x: 28 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -28 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          <FlipCard card={card} flipped={flipped} onFlip={() => setFlipped((v) => !v)} topic={card.topic} />
        </motion.div>
      </AnimatePresence>
      {flipped ? (
        <div className="grid w-full max-w-md grid-cols-2 gap-3">
          <button type="button" disabled={busy} onClick={() => rate(false)} className="rounded-xl px-4 py-3 text-sm font-bold" style={{ background: 'color-mix(in srgb, var(--mochi-danger) 9%, transparent)', color: 'var(--mochi-danger)', border: '1.5px solid color-mix(in srgb, var(--mochi-danger) 27%, transparent)' }}>Still learning <span className="text-[10px] opacity-70">· 1</span></button>
          <button type="button" disabled={busy} onClick={() => rate(true)} className="rounded-xl px-4 py-3 text-sm font-bold" style={{ background: 'color-mix(in srgb, var(--mochi-success) 13%, transparent)', color: 'var(--mochi-success)', border: '1.5px solid color-mix(in srgb, var(--mochi-success) 33%, transparent)' }}>Got it <span className="text-[10px] opacity-70">· 2</span></button>
        </div>
      ) : (
        <button type="button" onClick={() => setFlipped(true)} className="mochi-btn mochi-btn--primary">Show answer <span className="text-[10px] opacity-75">· Space</span></button>
      )}
    </div>
  )
}

function ManageCards({ setId, data, topic }) {
  const { addCardsToSet, updateFlashcard, deleteFlashcard } = useStore()
  const [draft, setDraft] = useState(null) // { id?, front, back, topic }
  const [confirm, setConfirm] = useState(null)
  const [genCount, setGenCount] = useState(8)
  const [genFocus, setGenFocus] = useState('all')
  const [genState, setGenState] = useState({ loading: false, error: '', added: 0 })
  const cards = data.cards.filter((c) => !topic || c.topic === topic)

  const save = async (e) => {
    e.preventDefault()
    const front = draft.front.trim(), back = draft.back.trim()
    if (!front || !back) return
    if (draft.id) await updateFlashcard(draft.id, { front, back, topic: draft.topic })
    else await addCardsToSet(setId, [{ front, back, topic: draft.topic }])
    setDraft(null)
  }

  const generate = async () => {
    const focus = genFocus === 'weak' ? data.weak : genFocus === 'all' ? [] : [genFocus]
    setGenState({ loading: true, error: '', added: 0 })
    try {
      const made = await generateTopicCards(data.studySet.sourceText, data.topicNames, genCount, focus)
      await addCardsToSet(setId, made)
      setGenState({ loading: false, error: '', added: made.length })
    } catch (e) {
      setGenState({ loading: false, error: e.message, added: 0 })
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {draft ? (
        <form onSubmit={save} className="mochi-panel flex flex-col gap-2 p-4">
          <textarea className="mochi-field" autoFocus value={draft.front} onChange={(e) => setDraft({ ...draft, front: e.target.value })} placeholder="Question or term" rows={2} aria-label="Front" />
          <textarea className="mochi-field" value={draft.back} onChange={(e) => setDraft({ ...draft, back: e.target.value })} placeholder="Answer" rows={2} aria-label="Back" />
          <div className="flex flex-wrap items-center gap-2">
            <select className="mochi-field" value={draft.topic} onChange={(e) => setDraft({ ...draft, topic: e.target.value })} aria-label="Topic" style={{ padding: '6px 8px' }}>
              {data.topicNames.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <span className="flex-1" />
            <button type="button" onClick={() => setDraft(null)} className="mochi-btn mochi-btn--secondary mochi-btn--sm">Cancel</button>
            <button type="submit" disabled={!draft.front.trim() || !draft.back.trim()} className="mochi-btn mochi-btn--primary mochi-btn--sm">{draft.id ? 'Save' : 'Add card'}</button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setDraft({ front: '', back: '', topic: topic || data.topicNames[0] })} className="mochi-btn mochi-btn--primary"><Plus size={15} /> Add card</button>
          {aiAvailable && data.studySet.sourceText ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl px-2 py-1" style={{ background: 'var(--mochi-hover)' }}>
              <Sparkles size={15} style={{ color: 'var(--mochi-pink-dark)' }} />
              <input className="mochi-field" type="number" min="1" max="30" value={genCount} onChange={(e) => setGenCount(Math.max(1, Math.min(30, Number(e.target.value) || 1)))} aria-label="How many cards" style={{ width: 60, padding: '4px 6px' }} />
              <select className="mochi-field" value={genFocus} onChange={(e) => setGenFocus(e.target.value)} aria-label="Focus" style={{ padding: '4px 6px', fontSize: '13px' }}>
                <option value="all">across all topics</option>
                {data.weak.length > 0 && <option value="weak">on my weak spots</option>}
                {data.topicNames.map((t) => <option key={t} value={t}>on {t}</option>)}
              </select>
              <button type="button" onClick={generate} disabled={genState.loading} className="mochi-btn mochi-btn--primary mochi-btn--sm">
                {genState.loading ? <><Loader2 size={14} className="animate-spin" /> Making…</> : 'Generate'}
              </button>
            </div>
          ) : (
            <span className="text-xs" style={{ color: 'var(--mochi-text-muted)' }}>{aiAvailable ? 'AI generation needs source material. This set was made by hand.' : 'Add cards by hand. AI generation needs a Gemini key.'}</span>
          )}
        </div>
      )}
      {genState.error && <p role="alert" className="m-0 text-sm font-semibold" style={{ color: 'var(--mochi-danger)' }}>{genState.error}</p>}
      {genState.added > 0 && <p role="status" className="m-0 text-sm font-semibold" style={{ color: 'var(--mochi-success)' }}>Added {genState.added} cards.</p>}
      {!draft && <CardTransfer setId={setId} data={data} topic={topic} />}

      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {cards.map((c) => (
          <li key={c.id} className="flex items-start gap-3 rounded-xl px-4 py-3" style={{ background: 'var(--mochi-surface)', border: '1.5px solid var(--mochi-border)' }}>
            <div className="min-w-0 flex-1">
              <p className="m-0 text-sm font-bold">{c.front}</p>
              <p className="m-0 mt-0.5 text-sm" style={{ color: 'var(--mochi-text-soft)' }}>{c.back}</p>
              <p className="m-0 mt-1 text-[11px] font-semibold" style={{ color: 'var(--mochi-text-muted)' }}>{c.topic}{c.dueAt == null ? ' · new' : isDue(c) ? ' · due' : ` · next ${new Date(c.dueAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`}</p>
            </div>
            <button type="button" onClick={() => setDraft({ id: c.id, front: c.front, back: c.back, topic: data.topicNames.includes(c.topic) ? c.topic : data.topicNames[0] })} aria-label="Edit card" className="p-1" style={{ color: 'var(--mochi-text-muted)' }}><Pencil size={14} /></button>
            <button type="button" onClick={() => setConfirm(c)} aria-label="Delete card" className="p-1" style={{ color: 'var(--mochi-text-muted)' }}><Trash2 size={14} /></button>
          </li>
        ))}
        {cards.length === 0 && <li className="text-sm" style={{ color: 'var(--mochi-text-muted)' }}>No cards{topic ? ` in ${topic}` : ''} yet.</li>}
      </ul>
      {confirm && <ConfirmModal title="Delete card?" message={`"${confirm.front}" will be deleted.`} onCancel={() => setConfirm(null)} onConfirm={async () => { await deleteFlashcard(confirm.id); setConfirm(null) }} />}
    </div>
  )
}
