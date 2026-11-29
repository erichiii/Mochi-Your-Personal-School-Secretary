import { useEffect, useEffectEvent, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Download, Loader2, Pencil, Plus, RotateCcw, Shuffle, Sparkles, Target, Trash2, X } from 'lucide-react'
import useStore from '../../../app/store/useStore'
import ConfirmModal from '../../../shared/components/ConfirmModal'
import { aiAvailable, generateTopicQuiz } from '../../../shared/lib/gemini'
import { levelFor } from '../../../shared/lib/mastery'
import { LevelBadge } from '../components/StudyBits'
import { counts, exportQuestions, nextQuestionId, orderQuestions, resultsByTopic, shuffleOrder, visibleQuestions } from '../quizSession'

const LETTERS = ['A', 'B', 'C', 'D']
const FILTER_LABELS = [['all', 'All'], ['unanswered', 'Unanswered'], ['mistakes', 'Mistakes']]

const download = (name, text) => {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  URL.revokeObjectURL(url)
}

export default function QuizTab({ setId, data }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [editing, setEditing] = useState(false)
  // Links from exam plans and the overview narrow the quiz to a topic or to weak spots.
  const topic = searchParams.get('topic')
  const weakOnly = searchParams.get('focus') === 'weak' && data.weak.length > 0
  const scopeTopics = topic ? [topic] : weakOnly ? data.weak : null
  const pool = data.questions.filter((q) => !scopeTopics || scopeTopics.includes(q.topic))
  const clearScope = () => setSearchParams({}, { replace: true })

  return (
    <div className="h-full overflow-y-auto px-5 py-5 sm:px-8">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        {editing || !data.questions.length ? (
          data.questions.length || editing
            ? <ManageQuestions setId={setId} data={data} onDone={data.questions.length ? () => setEditing(false) : null} />
            : <MakeQuiz setId={setId} data={data} onWrite={() => setEditing(true)} />
        ) : (
          <QuizPlayer
            // A fresh session whenever the scope or the set of questions changes.
            key={`${topic}|${weakOnly}|${pool.map((q) => q.id).join(',')}`}
            setId={setId}
            data={data}
            pool={pool}
            scopeLabel={topic ? `Topic: ${topic}` : weakOnly ? 'Weak spots only' : null}
            onClearScope={clearScope}
            onEdit={() => setEditing(true)}
          />
        )}
      </div>
    </div>
  )
}

// Shown when a set has no quiz yet (e.g. it was made as flashcards).
function MakeQuiz({ setId, data, onWrite }) {
  const addQuestionsToSet = useStore((s) => s.addQuestionsToSet)
  const [count, setCount] = useState(10)
  const [state, setState] = useState({ loading: false, error: '' })
  const canGenerate = aiAvailable && Boolean(data.studySet.sourceText)

  const generate = async () => {
    setState({ loading: true, error: '' })
    try {
      await addQuestionsToSet(setId, await generateTopicQuiz(data.studySet.sourceText, data.topicNames, count))
    } catch (e) {
      setState({ loading: false, error: e.message })
    }
  }

  return (
    <div className="mochi-panel flex flex-col items-center gap-3 px-6 py-12 text-center">
      <p className="mochi-page-title m-0 text-2xl">No quiz for this set yet</p>
      <p className="m-0 max-w-md text-sm" style={{ color: 'var(--mochi-text-soft)' }}>
        {canGenerate ? 'Mochi can write multiple-choice questions from the same material, sorted by topic.' : 'Write multiple-choice questions to test yourself, one topic at a time.'}
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        {canGenerate && (
          <>
            <select className="mochi-field" value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label="How many questions" disabled={state.loading}>
              {[5, 10, 15, 20].map((n) => <option key={n} value={n}>{n} questions</option>)}
            </select>
            <button type="button" onClick={generate} disabled={state.loading} className="mochi-btn mochi-btn--primary">
              {state.loading ? <><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Writing questions…</> : <><Sparkles size={16} aria-hidden="true" /> Make a quiz</>}
            </button>
          </>
        )}
        <button type="button" onClick={onWrite} disabled={state.loading} className={`mochi-btn ${canGenerate ? 'mochi-btn--ghost' : 'mochi-btn--primary'}`}>
          <Plus size={16} aria-hidden="true" /> Write questions myself
        </button>
      </div>
      {state.error && <p role="alert" className="m-0 text-sm font-semibold" style={{ color: 'var(--mochi-danger)' }}>{state.error}</p>}
    </div>
  )
}

function QuizPlayer({ setId, data, pool, scopeLabel, onClearScope, onEdit }) {
  const recordAttempt = useStore((s) => s.recordAttempt)
  const [order, setOrder] = useState(() => orderQuestions(pool, data.attempts, data.statsByTopic))
  const [answers, setAnswers] = useState({})
  const [filter, setFilter] = useState('all')
  const [currentId, setCurrentId] = useState(() => order[0]?.id ?? null)
  const [finished, setFinished] = useState(false)

  const tally = counts(order, answers)
  const list = visibleQuestions(order, answers, filter, currentId)
  const index = Math.max(0, list.findIndex((q) => q.id === currentId))
  const q = list[index] ?? null
  const answer = q ? answers[q.id] : null

  const answerWith = (picked) => {
    if (!q || answer) return
    const correct = picked === q.answer
    setAnswers((a) => ({ ...a, [q.id]: { picked, correct } }))
    recordAttempt({ setId, topic: q.topic, itemType: 'quiz', itemId: q.id, correct })
  }

  const goNext = () => {
    const nextId = nextQuestionId(order, answers, filter, currentId)
    if (nextId == null) setFinished(true)
    else setCurrentId(nextId)
  }
  const goPrev = () => { if (index > 0) setCurrentId(list[index - 1].id) }

  const changeFilter = (key) => {
    setFilter(key)
    const first = order.find((x) => key === 'all' || (key === 'unanswered' ? !answers[x.id] : answers[x.id] && !answers[x.id].correct))
    if (first) setCurrentId(first.id)
  }

  const shuffle = () => {
    const next = shuffleOrder(order)
    setOrder(next)
    setCurrentId(next.find((x) => !answers[x.id])?.id ?? next[0].id)
  }

  const restart = (onlyMistakes) => {
    const keep = onlyMistakes ? Object.fromEntries(Object.entries(answers).filter(([, a]) => a.correct)) : {}
    const next = onlyMistakes ? order : orderQuestions(pool, data.attempts, data.statsByTopic)
    setAnswers(keep)
    setOrder(next)
    setFilter(onlyMistakes ? 'unanswered' : 'all')
    setCurrentId(next.find((x) => !keep[x.id])?.id ?? next[0].id)
    setFinished(false)
  }

  const onKey = useEffectEvent((e) => {
    const tag = e.target?.tagName
    if (finished || !q || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.metaKey || e.ctrlKey) return
    const key = e.key.toUpperCase()
    const pick = /^[1-4]$/.test(key) ? Number(key) - 1 : LETTERS.indexOf(key)
    if (!answer && pick >= 0 && pick < q.options.length) { e.preventDefault(); answerWith(pick) }
    else if (e.key === 'ArrowRight' || (answer && e.key === 'Enter')) { e.preventDefault(); goNext() }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); goPrev() }
  })
  useEffect(() => {
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!pool.length) {
    return (
      <div className="mochi-panel flex flex-col items-center gap-3 px-6 py-12 text-center">
        <p className="m-0 text-lg font-bold">No questions for this topic yet</p>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" onClick={onClearScope} className="mochi-btn mochi-btn--primary">Quiz me on everything</button>
          <button type="button" onClick={onEdit} className="mochi-btn mochi-btn--ghost"><Pencil size={15} aria-hidden="true" /> Edit questions</button>
        </div>
      </div>
    )
  }

  const toolbar = (
    <div className="flex items-center gap-2">
      <span className="quiz-score" title="Right / answered">{tally.correct}/{tally.answered}</span>
      <button type="button" onClick={shuffle} className="quiz-icon-btn" aria-label="Shuffle questions" title="Shuffle questions"><Shuffle size={18} aria-hidden="true" /></button>
      <button type="button" onClick={() => download(`${data.studySet.title} quiz.txt`, exportQuestions(data.studySet.title, pool))} className="quiz-icon-btn" aria-label="Download questions" title="Download questions (.txt)"><Download size={18} aria-hidden="true" /></button>
      <button type="button" onClick={onEdit} className="quiz-icon-btn" aria-label="Edit questions" title="Edit questions"><Pencil size={17} aria-hidden="true" /></button>
    </div>
  )

  if (finished) {
    return (
      <>
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={() => setFinished(false)} className="mochi-btn mochi-btn--ghost mochi-btn--sm"><ArrowLeft size={15} aria-hidden="true" /> Review answers</button>
          {toolbar}
        </div>
        <QuizResults setId={setId} data={data} order={order} answers={answers} onRetryMistakes={() => restart(true)} onRestart={() => restart(false)} />
      </>
    )
  }

  const optionState = (i) => {
    if (!answer) return undefined
    if (i === q.answer) return 'correct'
    if (i === answer.picked) return 'wrong'
    return 'faded'
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="m-0 text-base font-bold">Question {index + 1} of {list.length}</p>
          {scopeLabel && (
            <button type="button" onClick={onClearScope} className="mochi-chip mt-1" aria-label={`${scopeLabel}. Show all questions`}>
              {scopeLabel} <X size={13} aria-hidden="true" />
            </button>
          )}
        </div>
        {toolbar}
      </div>

      <div className="mochi-segmented quiz-filters" role="tablist" aria-label="Show questions">
        {FILTER_LABELS.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={filter === key} onClick={() => changeFilter(key)} disabled={key !== 'all' && tally[key] === 0}>
            {label} <span className="quiz-filters__count">{tally[key]}</span>
          </button>
        ))}
      </div>

      <div className="quiz-progress" role="progressbar" aria-label="Answered" aria-valuemin={0} aria-valuemax={tally.all} aria-valuenow={tally.answered}>
        <span style={{ width: `${(tally.answered / tally.all) * 100}%` }} />
      </div>

      <section className="quiz-card" aria-labelledby="quiz-question">
        <div className="flex items-center justify-between gap-3">
          <span className="mochi-label">Multiple choice{q.topic ? `, ${q.topic}` : ''}</span>
          <span className="mochi-label" style={{ fontVariantNumeric: 'tabular-nums' }}>{order.indexOf(q) + 1} / {order.length}</span>
        </div>
        <h2 id="quiz-question" className="quiz-card__question">{q.question}</h2>
        <p className="m-0 text-sm" style={{ color: 'var(--mochi-text-soft)' }}>{answer ? (answer.correct ? 'Correct!' : answer.picked == null ? 'Here’s the answer.' : 'Not quite.') : 'Choose one answer.'}</p>

        <div className="flex flex-col gap-2.5" role="group" aria-label="Answers">
          {q.options.map((opt, i) => (
            <button key={i} type="button" className="quiz-option" data-state={optionState(i)} onClick={() => answerWith(i)} disabled={Boolean(answer)}>
              <span className="quiz-option__letter" aria-hidden="true">
                {optionState(i) === 'correct' ? <Check size={14} /> : optionState(i) === 'wrong' ? <X size={14} /> : LETTERS[i]}
              </span>
              <span className="min-w-0 flex-1">{opt}</span>
            </button>
          ))}
        </div>

        {answer && q.explanation && (
          <p className="quiz-card__explanation" aria-live="polite">{q.explanation}</p>
        )}
      </section>

      <div className="flex items-center gap-3">
        <button type="button" onClick={goPrev} disabled={index === 0} className="quiz-icon-btn quiz-icon-btn--lg" aria-label="Previous question"><ChevronLeft size={20} aria-hidden="true" /></button>
        <span className="flex-1" />
        {answer ? (
          <button type="button" onClick={goNext} className="mochi-btn mochi-btn--primary">
            {tally.unanswered === 0 ? 'See results' : 'Next'} <ChevronRight size={16} aria-hidden="true" />
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                setAnswers((a) => ({ ...a, [q.id]: { picked: null, correct: false } }))
                recordAttempt({ setId, topic: q.topic, itemType: 'quiz', itemId: q.id, correct: false })
              }}
              className="mochi-btn mochi-btn--ghost"
              title="Counts as a mistake, so it comes back in Mistakes"
            >
              Show answer
            </button>
            <button type="button" onClick={goNext} className="mochi-btn mochi-btn--secondary">Skip <ChevronRight size={16} aria-hidden="true" /></button>
          </>
        )}
      </div>
      <p className="m-0 text-center text-xs" style={{ color: 'var(--mochi-text-soft)' }}>Keys: A–D or 1–4 to answer, → next, ← back</p>
    </>
  )
}

function QuizResults({ setId, data, order, answers, onRetryMistakes, onRestart }) {
  const addQuestionsToSet = useStore((s) => s.addQuestionsToSet)
  const [gen, setGen] = useState({ loading: false, error: '', added: 0 })
  const tally = counts(order, answers)
  const byTopic = resultsByTopic(order, answers)
  const missedTopics = byTopic.filter((t) => t.accuracy < 0.85).map((t) => t.topic)
  const percent = tally.answered ? Math.round((tally.correct / tally.answered) * 100) : 0

  const generateFresh = async () => {
    setGen({ loading: true, error: '', added: 0 })
    try {
      const made = await generateTopicQuiz(data.studySet.sourceText, data.topicNames, 6, missedTopics)
      await addQuestionsToSet(setId, made)
      setGen({ loading: false, error: '', added: made.length })
    } catch (e) {
      setGen({ loading: false, error: e.message, added: 0 })
    }
  }

  return (
    <>
      <div className="quiz-card items-center text-center">
        <p className="mochi-page-title m-0 text-5xl" style={{ fontVariantNumeric: 'tabular-nums' }}>{tally.correct}/{tally.answered}</p>
        <p className="m-0 text-base font-semibold" style={{ color: 'var(--mochi-text-soft)' }}>
          {percent === 100 ? 'Perfect score! Mochi is proud of you.' : percent >= 70 ? `${percent}% right. Nice work, a few things to tighten up.` : `${percent}% right. Good practice: your weak spots are below.`}
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {tally.mistakes > 0 && <button type="button" onClick={onRetryMistakes} className="mochi-btn mochi-btn--primary"><Target size={15} aria-hidden="true" /> Retry {tally.mistakes} mistake{tally.mistakes === 1 ? '' : 's'}</button>}
          <button type="button" onClick={onRestart} className="mochi-btn mochi-btn--secondary"><RotateCcw size={15} aria-hidden="true" /> Start over</button>
        </div>
      </div>

      <div className="mochi-panel flex flex-col gap-2 p-5">
        <p className="m-0 mb-1 mochi-label">By topic</p>
        {byTopic.map((t) => (
          <div key={t.topic} className="flex items-center gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate font-semibold">{t.topic}</span>
            <span className="text-xs" style={{ color: 'var(--mochi-text-soft)' }}>{t.right}/{t.total}</span>
            <LevelBadge level={levelFor(t.accuracy, t.total)} />
          </div>
        ))}
        {missedTopics.length > 0 && aiAvailable && data.studySet.sourceText && (
          <button type="button" onClick={generateFresh} disabled={gen.loading} className="mochi-btn mochi-btn--secondary mt-2 self-start">
            {gen.loading ? <><Loader2 size={14} className="animate-spin" aria-hidden="true" /> Writing…</> : <><Sparkles size={14} aria-hidden="true" /> New questions on my weak topics</>}
          </button>
        )}
        {gen.error && <p role="alert" className="m-0 text-xs font-semibold" style={{ color: 'var(--mochi-danger)' }}>{gen.error}</p>}
        {gen.added > 0 && <p role="status" className="m-0 text-xs font-semibold" style={{ color: 'var(--mochi-success)' }}>Added {gen.added} new questions. Start over to try them.</p>}
      </div>
    </>
  )
}

const blankQuestion = (topic) => ({ question: '', options: ['', '', '', ''], answer: 0, explanation: '', topic })

function ManageQuestions({ setId, data, onDone }) {
  const { addQuestionsToSet, updateQuizQuestion, deleteQuizQuestion } = useStore()
  const [draft, setDraft] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [genCount, setGenCount] = useState(6)
  const [genFocus, setGenFocus] = useState('all')
  const [gen, setGen] = useState({ loading: false, error: '', added: 0 })

  const valid = draft && draft.question.trim() && draft.options.filter((o) => o.trim()).length >= 2 && draft.options[draft.answer]?.trim()
  const save = async (e) => {
    e.preventDefault()
    if (!valid) return
    // Drop empty options but keep the correct one pointing at the same text.
    const kept = draft.options.map((o, i) => ({ o: o.trim(), i })).filter((x) => x.o)
    const q = { question: draft.question.trim(), options: kept.map((x) => x.o), answer: kept.findIndex((x) => x.i === draft.answer), explanation: draft.explanation.trim(), topic: draft.topic }
    if (draft.id) await updateQuizQuestion(draft.id, q)
    else await addQuestionsToSet(setId, [q])
    setDraft(null)
  }
  const generate = async () => {
    const focus = genFocus === 'weak' ? data.weak : genFocus === 'all' ? [] : [genFocus]
    setGen({ loading: true, error: '', added: 0 })
    try {
      const made = await generateTopicQuiz(data.studySet.sourceText, data.topicNames, genCount, focus)
      await addQuestionsToSet(setId, made)
      setGen({ loading: false, error: '', added: made.length })
    } catch (e) {
      setGen({ loading: false, error: e.message, added: 0 })
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-base font-bold">Edit questions ({data.questions.length})</p>
        {onDone && <button type="button" onClick={onDone} className="mochi-btn mochi-btn--secondary mochi-btn--sm"><ArrowLeft size={15} aria-hidden="true" /> Back to quiz</button>}
      </div>
      {draft ? (
        <form onSubmit={save} className="mochi-panel flex flex-col gap-2 p-4">
          <textarea className="mochi-field" autoFocus value={draft.question} onChange={(e) => setDraft({ ...draft, question: e.target.value })} rows={2} placeholder="Question" aria-label="Question" />
          {draft.options.map((opt, i) => (
            <label key={i} className="flex items-center gap-2">
              <input type="radio" name="correct" checked={draft.answer === i} onChange={() => setDraft({ ...draft, answer: i })} aria-label={`Option ${LETTERS[i]} is correct`} />
              <input className="mochi-field" value={opt} onChange={(e) => setDraft({ ...draft, options: draft.options.map((o, j) => (j === i ? e.target.value : o)) })} placeholder={`Option ${LETTERS[i]}${i > 1 ? ' (optional)' : ''}`} style={{ flex: 1 }} />
            </label>
          ))}
          <textarea className="mochi-field" value={draft.explanation} onChange={(e) => setDraft({ ...draft, explanation: e.target.value })} rows={2} placeholder="Why is it right? (optional)" aria-label="Explanation" />
          <div className="flex flex-wrap items-center gap-2">
            <select className="mochi-field" value={draft.topic} onChange={(e) => setDraft({ ...draft, topic: e.target.value })} aria-label="Topic" style={{ padding: '6px 8px' }}>
              {data.topicNames.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <span className="text-xs" style={{ color: 'var(--mochi-text-muted)' }}>Select the radio next to the right answer.</span>
            <span className="flex-1" />
            <button type="button" onClick={() => setDraft(null)} className="mochi-btn mochi-btn--secondary mochi-btn--sm">Cancel</button>
            <button type="submit" disabled={!valid} className="mochi-btn mochi-btn--primary mochi-btn--sm">{draft.id ? 'Save' : 'Add question'}</button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setDraft(blankQuestion(data.topicNames[0]))} className="mochi-btn mochi-btn--primary"><Plus size={15} /> Add question</button>
          {aiAvailable && data.studySet.sourceText && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl px-2 py-1" style={{ background: 'var(--mochi-hover)' }}>
              <Sparkles size={15} style={{ color: 'var(--mochi-pink-dark)' }} />
              <input className="mochi-field" type="number" min="1" max="20" value={genCount} onChange={(e) => setGenCount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} aria-label="How many questions" style={{ width: 60, padding: '4px 6px' }} />
              <select className="mochi-field" value={genFocus} onChange={(e) => setGenFocus(e.target.value)} aria-label="Focus" style={{ padding: '4px 6px', fontSize: '13px' }}>
                <option value="all">across all topics</option>
                {data.weak.length > 0 && <option value="weak">on my weak spots</option>}
                {data.topicNames.map((t) => <option key={t} value={t}>on {t}</option>)}
              </select>
              <button type="button" onClick={generate} disabled={gen.loading} className="mochi-btn mochi-btn--primary mochi-btn--sm">
                {gen.loading ? <><Loader2 size={14} className="animate-spin" /> Writing…</> : 'Generate'}
              </button>
            </div>
          )}
        </div>
      )}
      {gen.error && <p role="alert" className="m-0 text-sm font-semibold" style={{ color: 'var(--mochi-danger)' }}>{gen.error}</p>}
      {gen.added > 0 && <p role="status" className="m-0 text-sm font-semibold" style={{ color: 'var(--mochi-success)' }}>Added {gen.added} questions.</p>}

      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {data.questions.map((q) => (
          <li key={q.id} className="flex items-start gap-3 rounded-xl px-4 py-3" style={{ background: 'var(--mochi-surface)', border: '1.5px solid var(--mochi-border)' }}>
            <div className="min-w-0 flex-1">
              <p className="m-0 text-sm font-bold">{q.question}</p>
              <p className="m-0 mt-0.5 text-sm" style={{ color: 'var(--mochi-success)' }}>✓ {q.options[q.answer]}</p>
              <p className="m-0 mt-1 text-[11px] font-semibold" style={{ color: 'var(--mochi-text-muted)' }}>{q.topic} · {q.options.length} options</p>
            </div>
            <button type="button" onClick={() => setDraft({ ...q, options: [...q.options, '', '', '', ''].slice(0, 4), topic: data.topicNames.includes(q.topic) ? q.topic : data.topicNames[0] })} aria-label="Edit question" className="p-1" style={{ color: 'var(--mochi-text-muted)' }}><Pencil size={14} /></button>
            <button type="button" onClick={() => setConfirm(q)} aria-label="Delete question" className="p-1" style={{ color: 'var(--mochi-text-muted)' }}><Trash2 size={14} /></button>
          </li>
        ))}
        {data.questions.length === 0 && <li className="text-sm" style={{ color: 'var(--mochi-text-muted)' }}>No questions yet.</li>}
      </ol>
      {confirm && <ConfirmModal title="Delete question?" message={`"${confirm.question.slice(0, 80)}" will be deleted.`} onCancel={() => setConfirm(null)} onConfirm={async () => { await deleteQuizQuestion(confirm.id); setConfirm(null) }} />}
    </div>
  )
}
