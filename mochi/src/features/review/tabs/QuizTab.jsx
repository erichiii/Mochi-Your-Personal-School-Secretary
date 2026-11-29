import { useEffect, useEffectEvent, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Loader2, Pencil, Plus, Sparkles, Target, Trash2, X } from 'lucide-react'
import useStore from '../../../app/store/useStore'
import ConfirmModal from '../../../shared/components/ConfirmModal'
import { generateTopicQuiz } from '../../../shared/lib/gemini'
import { levelFor } from '../../../shared/lib/mastery'
import { LevelBadge } from '../components/StudyBits'
import { fieldStyle, ghostButton, primaryButton } from '../components/styles'

const LETTERS = ['A', 'B', 'C', 'D']
const LEVEL_PRIORITY = { weak: 0, shaky: 1, untested: 1.5, strong: 3 }

// Most useful questions first: weak topics, ones answered wrong last time, ones never seen.
const pickQuestions = (questions, attempts, statsByTopic, count) => {
  const last = new Map()
  for (const a of attempts) if (a.itemType === 'quiz' && (!last.has(a.itemId) || last.get(a.itemId).at < a.at)) last.set(a.itemId, a)
  return questions
    .map((q) => {
      const prev = last.get(q.id)
      const score = (LEVEL_PRIORITY[statsByTopic.get(q.topic)?.level] ?? 1.5) + (prev ? (prev.correct ? 0.5 : -1) : -0.5) + Math.random() * 0.8
      return { q, score }
    })
    .sort((a, b) => a.score - b.score)
    .slice(0, count)
    .map(({ q }) => {
      const order = q.options.map((_, i) => i).sort(() => Math.random() - 0.5) // shuffle answer positions each time
      return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) }
    })
}

export default function QuizTab({ setId, data }) {
  const [searchParams] = useSearchParams()
  const initialScope = searchParams.get('topic') || (searchParams.get('focus') === 'weak' && data.weak.length ? 'weak' : 'all')
  const [view, setView] = useState(data.questions.length ? 'setup' : 'manage')
  const [scope, setScope] = useState(initialScope)
  const [length, setLength] = useState(10)
  const [run, setRun] = useState(null) // { questions, index, picked, answers: [{q, picked, correct}] }

  const scopeTopics = scope === 'all' ? null : scope === 'weak' ? data.weak : [scope]
  const pool = data.questions.filter((q) => !scopeTopics || scopeTopics.includes(q.topic))

  const start = (topics = scopeTopics) => {
    const p = data.questions.filter((q) => !topics || topics.includes(q.topic))
    if (!p.length) return
    setRun({ questions: pickQuestions(p, data.attempts, data.statsByTopic, length), index: 0, picked: null, answers: [] })
    setView('run')
  }

  return (
    <div className="h-full overflow-y-auto px-5 py-5 sm:px-8">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        {view !== 'run' && (
          <div className="flex gap-1 self-start rounded-xl p-1" style={{ background: 'var(--mochi-hover)' }} role="tablist">
            {[['setup', 'Take a quiz'], ['manage', `Questions (${data.questions.length})`]].map(([key, label]) => (
              <button key={key} type="button" role="tab" aria-selected={view === key || (key === 'setup' && view === 'results')} onClick={() => setView(key)} className="rounded-lg px-3 py-1.5 text-sm font-bold"
                style={view === key || (key === 'setup' && view === 'results') ? primaryButton : { color: 'var(--mochi-text-soft)' }}>{label}</button>
            ))}
          </div>
        )}

        {view === 'setup' && (data.questions.length === 0 ? (
          <div className="mochi-panel flex flex-col items-center gap-3 px-6 py-12 text-center">
            <p className="m-0 text-lg font-bold">No quiz questions yet</p>
            <button type="button" onClick={() => setView('manage')} className="rounded-xl px-4 py-2 text-sm font-bold" style={primaryButton}>Add or generate questions</button>
          </div>
        ) : (
          <div className="mochi-panel flex flex-col gap-4 p-5">
            <div>
              <p className="m-0 mb-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--mochi-text-muted)' }}>What to practise</p>
              <div className="flex flex-wrap gap-2">
                {[['all', 'Everything'], ...(data.weak.length ? [['weak', `My weak spots (${data.weak.length})`]] : []), ...data.topicNames.map((t) => [t, t])].map(([key, label]) => (
                  <button key={key} type="button" onClick={() => setScope(key)} aria-pressed={scope === key} className="flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold"
                    style={scope === key ? { ...primaryButton, border: '1.5px solid var(--mochi-pink-dark)' } : { ...ghostButton }}>
                    {key === 'weak' && <Target size={13} />}{label}
                    {key !== 'all' && key !== 'weak' && <span className="text-[10px] opacity-75">{data.statsByTopic.get(key)?.level === 'untested' ? '' : `· ${Math.round((data.statsByTopic.get(key)?.accuracy ?? 0) * 100)}%`}</span>}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--mochi-text-soft)' }}>Questions
              <select value={length} onChange={(e) => setLength(Number(e.target.value))} style={{ ...fieldStyle, padding: '4px 8px' }}>
                {[5, 10, 15, 20].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              <span className="text-xs" style={{ color: 'var(--mochi-text-muted)' }}>({pool.length} available)</span>
            </label>
            <button type="button" onClick={() => start()} disabled={!pool.length} className="self-start rounded-xl px-5 py-2.5 text-sm font-bold" style={{ ...primaryButton, opacity: pool.length ? 1 : 0.5 }}>Start quiz</button>
            {!pool.length && <p className="m-0 text-xs" style={{ color: 'var(--mochi-text-muted)' }}>No questions for this choice yet. Generate some under Questions.</p>}
          </div>
        ))}

        {view === 'run' && run && <QuizRun setId={setId} run={run} setRun={setRun} onFinish={() => setView('results')} onQuit={() => { setRun(null); setView('setup') }} />}
        {view === 'results' && run && <QuizResults setId={setId} data={data} run={run} onPracticeWeak={(topics) => start(topics)} onRetake={() => start()} />}
        {view === 'manage' && <ManageQuestions setId={setId} data={data} />}
      </div>
    </div>
  )
}

function QuizRun({ setId, run, setRun, onFinish, onQuit }) {
  const { recordAttempt } = useStore()
  const q = run.questions[run.index]
  const answered = run.picked !== null

  const choose = async (i) => {
    if (answered) return
    const correct = i === q.answer
    setRun((r) => ({ ...r, picked: i, answers: [...r.answers, { q, picked: i, correct }] }))
    await recordAttempt({ setId, topic: q.topic, itemType: 'quiz', itemId: q.id, correct })
  }
  const next = () => {
    if (run.index + 1 >= run.questions.length) onFinish()
    else setRun((r) => ({ ...r, index: r.index + 1, picked: null }))
  }

  const onKey = useEffectEvent((e) => {
    if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return
    const n = Number(e.key)
    if (!answered && n >= 1 && n <= q.options.length) { e.preventDefault(); choose(n - 1) }
    else if (answered && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); next() }
  })
  useEffect(() => {
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const score = run.answers.filter((a) => a.correct).length
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ background: 'var(--mochi-border)' }}>
          <div style={{ height: '100%', width: `${((run.index + (answered ? 1 : 0)) / run.questions.length) * 100}%`, background: 'var(--mochi-pink-dark)', transition: 'width .3s' }} />
        </div>
        <span className="text-xs font-semibold" style={{ color: 'var(--mochi-text-muted)' }}>{run.index + 1}/{run.questions.length} · {score} right</span>
        <button type="button" onClick={onQuit} aria-label="Quit quiz" title="Quit" style={{ color: 'var(--mochi-text-muted)' }}><X size={18} /></button>
      </div>
      <div className="mochi-panel flex flex-col gap-4 p-6">
        <p className="m-0 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--mochi-text-muted)' }}>{q.topic}</p>
        <p className="m-0 text-lg font-bold" style={{ whiteSpace: 'pre-wrap' }}>{q.question}</p>
        <div className="flex flex-col gap-2" role="group" aria-label="Answers">
          {q.options.map((opt, i) => {
            const isRight = answered && i === q.answer
            const isWrongPick = answered && i === run.picked && i !== q.answer
            return (
              <button key={i} type="button" onClick={() => choose(i)} disabled={answered}
                className="flex items-start gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition-colors"
                style={{
                  background: isRight ? 'color-mix(in srgb, var(--mochi-success) 13%, transparent)' : isWrongPick ? 'color-mix(in srgb, var(--mochi-danger) 9%, transparent)' : 'var(--mochi-surface)',
                  border: `2px solid ${isRight ? 'var(--mochi-success)' : isWrongPick ? 'var(--mochi-danger)' : 'var(--mochi-border)'}`,
                  color: 'var(--mochi-text)', opacity: answered && !isRight && !isWrongPick ? 0.6 : 1, cursor: answered ? 'default' : 'pointer',
                }}>
                <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold" style={{ background: 'var(--mochi-hover)' }}>
                  {isRight ? <Check size={14} style={{ color: 'var(--mochi-success)' }} /> : isWrongPick ? <X size={14} style={{ color: 'var(--mochi-danger)' }} /> : LETTERS[i]}
                </span>
                <span className="pt-0.5">{opt}</span>
              </button>
            )
          })}
        </div>
        {answered && (
          <div className="flex flex-col gap-3 rounded-xl p-4" style={{ background: run.picked === q.answer ? 'color-mix(in srgb, var(--mochi-success) 8%, transparent)' : 'color-mix(in srgb, var(--mochi-danger) 6%, transparent)' }} aria-live="polite">
            <p className="m-0 text-sm font-bold" style={{ color: run.picked === q.answer ? 'var(--mochi-success)' : 'var(--mochi-danger)' }}>{run.picked === q.answer ? 'Correct!' : `Not quite. The answer is ${LETTERS[q.answer]}.`}</p>
            {q.explanation && <p className="m-0 text-sm" style={{ color: 'var(--mochi-text-soft)' }}>{q.explanation}</p>}
            <button type="button" onClick={next} className="self-end rounded-xl px-5 py-2 text-sm font-bold" style={primaryButton}>
              {run.index + 1 >= run.questions.length ? 'See results' : 'Next'} <span className="text-[10px] opacity-75">· Enter</span>
            </button>
          </div>
        )}
        {!answered && <p className="m-0 text-[11px]" style={{ color: 'var(--mochi-text-muted)' }}>Tip: press 1–{q.options.length} to answer.</p>}
      </div>
    </div>
  )
}

function QuizResults({ setId, data, run, onPracticeWeak, onRetake }) {
  const { addQuestionsToSet } = useStore()
  const [gen, setGen] = useState({ loading: false, error: '', added: 0 })
  const right = run.answers.filter((a) => a.correct).length
  const byTopic = [...new Set(run.answers.map((a) => a.q.topic))].map((topic) => {
    const list = run.answers.filter((a) => a.q.topic === topic)
    const acc = list.filter((a) => a.correct).length / list.length
    return { topic, acc, right: list.filter((a) => a.correct).length, total: list.length }
  }).sort((a, b) => a.acc - b.acc)
  const missedTopics = byTopic.filter((t) => t.acc < 0.85).map((t) => t.topic)
  const missed = run.answers.filter((a) => !a.correct)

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
    <div className="flex flex-col gap-4">
      <div className="mochi-panel flex flex-col items-center gap-2 p-6 text-center">
        <p className="mochi-page-title m-0 text-4xl">{right}/{run.answers.length}</p>
        <p className="m-0 text-sm" style={{ color: 'var(--mochi-text-soft)' }}>{right === run.answers.length ? 'Perfect score!' : right / run.answers.length >= 0.7 ? 'Nice work. A few things to tighten up.' : 'Good practice. Your weak spots are below.'}</p>
      </div>

      <div className="mochi-panel flex flex-col gap-2 p-5">
        <p className="m-0 mb-1 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--mochi-text-muted)' }}>By topic</p>
        {byTopic.map((t) => (
          <div key={t.topic} className="flex items-center gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate font-semibold">{t.topic}</span>
            <span className="text-xs" style={{ color: 'var(--mochi-text-muted)' }}>{t.right}/{t.total}</span>
            <LevelBadge level={levelFor(t.acc, t.total)} />
          </div>
        ))}
        <div className="mt-2 flex flex-wrap gap-2">
          {missedTopics.length > 0 && <button type="button" onClick={() => onPracticeWeak(missedTopics)} className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold" style={primaryButton}><Target size={14} /> Practise these topics</button>}
          {missedTopics.length > 0 && data.studySet.sourceText && (
            <button type="button" onClick={generateFresh} disabled={gen.loading} className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold" style={ghostButton}>
              {gen.loading ? <><Loader2 size={14} className="animate-spin" /> Writing…</> : <><Sparkles size={14} /> New questions on these</>}
            </button>
          )}
          <button type="button" onClick={onRetake} className="rounded-xl px-4 py-2 text-sm font-semibold" style={ghostButton}>Another quiz</button>
        </div>
        {gen.error && <p role="alert" className="m-0 text-xs font-semibold" style={{ color: 'var(--mochi-danger)' }}>{gen.error}</p>}
        {gen.added > 0 && <p role="status" className="m-0 text-xs font-semibold" style={{ color: 'var(--mochi-success)' }}>Added {gen.added} new questions on your weak topics. Start a quiz to try them.</p>}
      </div>

      {missed.length > 0 && (
        <div className="mochi-panel flex flex-col gap-3 p-5">
          <p className="m-0 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--mochi-text-muted)' }}>Review what you missed</p>
          {missed.map(({ q, picked }, i) => (
            <div key={i} className="flex flex-col gap-1 border-t pt-3 first:border-t-0 first:pt-0" style={{ borderColor: 'var(--mochi-hover)' }}>
              <p className="m-0 text-sm font-bold">{q.question}</p>
              <p className="m-0 text-sm" style={{ color: 'var(--mochi-danger)' }}>Your answer: {q.options[picked]}</p>
              <p className="m-0 text-sm" style={{ color: 'var(--mochi-success)' }}>Correct: {q.options[q.answer]}</p>
              {q.explanation && <p className="m-0 text-xs" style={{ color: 'var(--mochi-text-soft)' }}>{q.explanation}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const blankQuestion = (topic) => ({ question: '', options: ['', '', '', ''], answer: 0, explanation: '', topic })

function ManageQuestions({ setId, data }) {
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
      {draft ? (
        <form onSubmit={save} className="mochi-panel flex flex-col gap-2 p-4">
          <textarea autoFocus value={draft.question} onChange={(e) => setDraft({ ...draft, question: e.target.value })} rows={2} placeholder="Question" aria-label="Question" style={fieldStyle} />
          {draft.options.map((opt, i) => (
            <label key={i} className="flex items-center gap-2">
              <input type="radio" name="correct" checked={draft.answer === i} onChange={() => setDraft({ ...draft, answer: i })} aria-label={`Option ${LETTERS[i]} is correct`} />
              <input value={opt} onChange={(e) => setDraft({ ...draft, options: draft.options.map((o, j) => (j === i ? e.target.value : o)) })} placeholder={`Option ${LETTERS[i]}${i > 1 ? ' (optional)' : ''}`} style={{ ...fieldStyle, flex: 1 }} />
            </label>
          ))}
          <textarea value={draft.explanation} onChange={(e) => setDraft({ ...draft, explanation: e.target.value })} rows={2} placeholder="Why is it right? (optional)" aria-label="Explanation" style={fieldStyle} />
          <div className="flex flex-wrap items-center gap-2">
            <select value={draft.topic} onChange={(e) => setDraft({ ...draft, topic: e.target.value })} aria-label="Topic" style={{ ...fieldStyle, padding: '6px 8px' }}>
              {data.topicNames.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <span className="text-xs" style={{ color: 'var(--mochi-text-muted)' }}>Select the radio next to the right answer.</span>
            <span className="flex-1" />
            <button type="button" onClick={() => setDraft(null)} className="rounded-xl px-3 py-1.5 text-sm font-semibold" style={ghostButton}>Cancel</button>
            <button type="submit" disabled={!valid} className="rounded-xl px-4 py-1.5 text-sm font-bold" style={{ ...primaryButton, opacity: valid ? 1 : 0.5 }}>{draft.id ? 'Save' : 'Add question'}</button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setDraft(blankQuestion(data.topicNames[0]))} className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold" style={primaryButton}><Plus size={15} /> Add question</button>
          {data.studySet.sourceText && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl px-2 py-1" style={{ background: 'var(--mochi-hover)' }}>
              <Sparkles size={15} style={{ color: 'var(--mochi-pink-dark)' }} />
              <input type="number" min="1" max="20" value={genCount} onChange={(e) => setGenCount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} aria-label="How many questions" style={{ ...fieldStyle, width: 60, padding: '4px 6px' }} />
              <select value={genFocus} onChange={(e) => setGenFocus(e.target.value)} aria-label="Focus" style={{ ...fieldStyle, padding: '4px 6px', fontSize: '13px' }}>
                <option value="all">across all topics</option>
                {data.weak.length > 0 && <option value="weak">on my weak spots</option>}
                {data.topicNames.map((t) => <option key={t} value={t}>on {t}</option>)}
              </select>
              <button type="button" onClick={generate} disabled={gen.loading} className="flex items-center gap-1 rounded-lg px-3 py-1 text-sm font-bold" style={primaryButton}>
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
