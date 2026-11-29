import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, Loader2, Pencil, Plus, RotateCcw, Shuffle, Sparkles, Trash2, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import useStore from '../../../app/store/useStore'
import ConfirmModal from '../../../shared/components/ConfirmModal'
import { aiAvailable, generateTopicCards } from '../../../shared/lib/gemini'
import { isDue } from '../../../shared/lib/srs'
import { FlipCard } from '../components/StudyBits'
import CardTransfer from '../components/CardTransfer'

const shuffle = (list) => {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export default function CardsTab({ setId, data }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const topic = searchParams.get('topic') || ''
  const [editing, setEditing] = useState(false)
  const pool = useMemo(() => data.cards.filter((c) => !topic || c.topic === topic), [data.cards, topic])
  const due = pool.filter((c) => isDue(c))
  // Due cards use spaced repetition; "All" is free practice that doesn't move due dates.
  const [mode, setMode] = useState(() => (due.length ? 'due' : 'all'))
  const [shuffled, setShuffled] = useState(false)
  const [round, setRound] = useState(0) // bump to restart the session

  const setTopic = (value) => setSearchParams(value ? { topic: value } : {}, { replace: true })

  if (editing || !data.cards.length) {
    return (
      <div className="h-full overflow-y-auto px-5 py-5 sm:px-8">
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          {data.cards.length || editing
            ? <ManageCards setId={setId} data={data} topic={topic} onDone={data.cards.length ? () => setEditing(false) : null} />
            : <MakeCards setId={setId} data={data} onWrite={() => setEditing(true)} />}
        </div>
      </div>
    )
  }

  const deck = mode === 'due' ? due : pool
  return (
    <div className="h-full overflow-y-auto px-5 py-5 sm:px-8">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="mochi-segmented" role="tablist" aria-label="Which cards">
            <button type="button" role="tab" aria-selected={mode === 'due'} onClick={() => setMode('due')}>Due {due.length}</button>
            <button type="button" role="tab" aria-selected={mode === 'all'} onClick={() => setMode('all')}>All {pool.length}</button>
          </div>
          <span className="flex-1" />
          <select className="mochi-field" value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic" style={{ padding: '6px 10px' }}>
            <option value="">All topics</option>
            {data.topicNames.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <button type="button" onClick={() => setShuffled((v) => !v)} aria-pressed={shuffled} className="quiz-icon-btn" data-on={shuffled || undefined} aria-label="Shuffle cards" title={shuffled ? 'Shuffle is on' : 'Shuffle'}><Shuffle size={18} aria-hidden="true" /></button>
          <button type="button" onClick={() => setEditing(true)} className="quiz-icon-btn" aria-label="Edit cards" title="Edit cards"><Pencil size={17} aria-hidden="true" /></button>
        </div>

        <FlashcardSession
          // The deck is fixed when a session starts, so finishing the due cards keeps the summary on screen.
          key={`${mode}|${topic}|${shuffled}|${round}`}
          deck={shuffled ? shuffle(deck) : deck}
          spaced={mode === 'due'}
          onRestart={() => setRound((r) => r + 1)}
          empty={(
            <div className="mochi-panel flex flex-col items-center gap-3 px-6 py-12 text-center">
              <Check size={36} aria-hidden="true" style={{ color: 'var(--mochi-success)' }} />
              <p className="m-0 text-lg font-bold">{pool.length ? `Nothing due${topic ? ` in ${topic}` : ''}` : `No cards${topic ? ` in ${topic}` : ''} yet`}</p>
              {pool.length > 0 && (
                <>
                  <p className="m-0 max-w-sm text-sm" style={{ color: 'var(--mochi-text-soft)' }}>These cards come back when it’s time to review them. You can still practise now; it won’t change when they’re due.</p>
                  <button type="button" onClick={() => setMode('all')} className="mochi-btn mochi-btn--primary">Study all {pool.length} cards</button>
                </>
              )}
            </div>
          )}
        />
      </div>
    </div>
  )
}

// Shown when a set has no flashcards yet (e.g. it was made as a quiz).
function MakeCards({ setId, data, onWrite }) {
  const addCardsToSet = useStore((s) => s.addCardsToSet)
  const [count, setCount] = useState(12)
  const [state, setState] = useState({ loading: false, error: '' })
  const canGenerate = aiAvailable && Boolean(data.studySet.sourceText)

  const generate = async () => {
    setState({ loading: true, error: '' })
    try {
      await addCardsToSet(setId, await generateTopicCards(data.studySet.sourceText, data.topicNames, count))
    } catch (e) {
      setState({ loading: false, error: e.message })
    }
  }

  return (
    <div className="mochi-panel flex flex-col items-center gap-3 px-6 py-12 text-center">
      <p className="mochi-page-title m-0 text-2xl">No flashcards for this set yet</p>
      <p className="m-0 max-w-md text-sm" style={{ color: 'var(--mochi-text-soft)' }}>
        {canGenerate ? 'Mochi can turn the same material into flashcards, sorted by topic.' : 'Add terms and definitions, or import them from Anki or Quizlet.'}
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        {canGenerate && (
          <>
            <select className="mochi-field" value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label="How many cards" disabled={state.loading}>
              {[8, 12, 20, 30].map((n) => <option key={n} value={n}>{n} cards</option>)}
            </select>
            <button type="button" onClick={generate} disabled={state.loading} className="mochi-btn mochi-btn--primary">
              {state.loading ? <><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Making cards…</> : <><Sparkles size={16} aria-hidden="true" /> Make flashcards</>}
            </button>
          </>
        )}
        <button type="button" onClick={onWrite} disabled={state.loading} className={`mochi-btn ${canGenerate ? 'mochi-btn--ghost' : 'mochi-btn--primary'}`}>
          <Plus size={16} aria-hidden="true" /> Add cards myself
        </button>
      </div>
      {state.error && <p role="alert" className="m-0 text-sm font-semibold" style={{ color: 'var(--mochi-danger)' }}>{state.error}</p>}
    </div>
  )
}

// Quizlet-style rounds: go through the deck marking each card "Still learning" or "Know",
// then keep reviewing the ones you're still learning until you know them all.
function FlashcardSession({ deck, spaced, onRestart, empty }) {
  const { rateCard, recordAttempt, flashcards } = useStore()
  const [ids, setIds] = useState(() => deck.map((c) => c.id))
  const [roundSpaced, setRoundSpaced] = useState(spaced) // only the first pass of due cards reschedules them
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [results, setResults] = useState({}) // id → knew it
  const [lastKnew, setLastKnew] = useState(true)
  const [busy, setBusy] = useState(false)

  // Cards deleted mid-session drop out of the round.
  const roundCards = ids.map((id) => flashcards.find((c) => c.id === id)).filter(Boolean)
  const card = roundCards[index] ?? null
  const learning = Object.values(results).filter((k) => !k).length
  const known = Object.values(results).filter(Boolean).length

  const rate = async (knew) => {
    if (!card || busy) return
    setBusy(true)
    try {
      if (roundSpaced) await rateCard(card.id, knew)
      else await recordAttempt({ setId: card.setId, topic: card.topic, itemType: 'card', itemId: card.id, correct: knew })
      setLastKnew(knew)
      setResults((r) => ({ ...r, [card.id]: knew }))
      setIndex((i) => i + 1)
      setFlipped(false)
    } finally {
      setBusy(false)
    }
  }

  const keepReviewing = () => {
    setIds(roundCards.filter((c) => results[c.id] === false).map((c) => c.id))
    setRoundSpaced(false)
    setResults({})
    setIndex(0)
    setFlipped(false)
  }

  const onKey = useEffectEvent((e) => {
    const tag = e.target?.tagName
    if (!card || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.metaKey || e.ctrlKey) return
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); setFlipped((v) => !v) }
    else if (e.key === 'ArrowLeft' || e.key === '1') { e.preventDefault(); rate(false) }
    else if (e.key === 'ArrowRight' || e.key === '2') { e.preventDefault(); rate(true) }
  })
  useEffect(() => {
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (ids.length === 0) return empty

  if (!card) {
    const total = known + learning
    const percent = total ? Math.round((known / total) * 100) : 0
    return (
      <div className="quiz-card items-center text-center">
        <div className="flashcard-ring" style={{ '--percent': `${percent}%` }} role="img" aria-label={`You know ${percent}% of these cards`}>
          <span>{percent}%</span>
        </div>
        <p className="mochi-page-title m-0 text-2xl">{learning ? 'Nice round! Keep going.' : 'Way to go! You know every card.'}</p>
        <p className="m-0 text-sm font-semibold" style={{ color: 'var(--mochi-text-soft)' }}>
          Know <strong style={{ color: 'var(--mochi-success)' }}>{known}</strong>, still learning <strong style={{ color: 'var(--mochi-warning)' }}>{learning}</strong>
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {learning > 0 && <button type="button" onClick={keepReviewing} className="mochi-btn mochi-btn--primary">Keep reviewing {learning} card{learning === 1 ? '' : 's'}</button>}
          <button type="button" onClick={onRestart} className="mochi-btn mochi-btn--secondary"><RotateCcw size={15} aria-hidden="true" /> Restart</button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <span className="flashcard-count flashcard-count--learning"><span>{learning}</span> Still learning</span>
        <span className="flashcard-count flashcard-count--know">Know <span>{known}</span></span>
      </div>

      <AnimatePresence mode="wait" initial={false} custom={lastKnew}>
        <motion.div
          key={`${card.id}-${index}`}
          custom={lastKnew}
          variants={{
            enter: { opacity: 0, y: 12 },
            center: { opacity: 1, x: 0, y: 0, rotate: 0 },
            // A known card flies right, a card you're still learning flies left.
            exit: (knew) => ({ opacity: 0, x: knew ? 80 : -80, rotate: knew ? 4 : -4 }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          <FlipCard card={card} flipped={flipped} onFlip={() => setFlipped((v) => !v)} topic={card.topic} />
        </motion.div>
      </AnimatePresence>

      <div className="flex items-center justify-center gap-6">
        <button type="button" onClick={() => rate(false)} disabled={busy} className="flashcard-rate flashcard-rate--learning" aria-label="Still learning (left arrow)" title="Still learning (←)">
          <X size={24} aria-hidden="true" />
        </button>
        <span className="min-w-[4.5rem] text-center text-base font-bold" style={{ fontVariantNumeric: 'tabular-nums' }}>{index + 1} / {roundCards.length}</span>
        <button type="button" onClick={() => rate(true)} disabled={busy} className="flashcard-rate flashcard-rate--know" aria-label="Know (right arrow)" title="Know (→)">
          <Check size={24} aria-hidden="true" />
        </button>
      </div>
      <p className="m-0 text-center text-xs" style={{ color: 'var(--mochi-text-soft)' }}>
        Space to flip, ← still learning, → know{roundSpaced ? '' : '. Practice round: due dates don’t change.'}
      </p>
    </div>
  )
}

function ManageCards({ setId, data, topic, onDone }) {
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-base font-bold">Edit cards ({cards.length}{topic ? ` in ${topic}` : ''})</p>
        {onDone && <button type="button" onClick={onDone} className="mochi-btn mochi-btn--secondary mochi-btn--sm"><ArrowLeft size={15} aria-hidden="true" /> Back to studying</button>}
      </div>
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
