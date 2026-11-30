import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { FileUp, Loader2, Sparkles, X } from 'lucide-react'
import useStore from '../../../app/store/useStore'
import { aiAvailable, generateReviewPlan, generateSessionLesson } from '../../../shared/lib/gemini'
import { extractPdfText } from '../../../shared/lib/files'
import { parseMarkdownWithMath } from '../../../shared/lib/markdown'
import { normalisePlan, TIME_CHOICES } from '../../../shared/lib/reviewPlan'
import { findNotebookId } from '../studyPaths'
import { materialFallback, moduleText } from './reviewText'

const STEPS = {
  reading: 'Reading your materials…',
  plan: 'Planning your sessions…',
  lesson: 'Writing session 1…',
}

const readDataUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = (e) => resolve(e.target.result)
  reader.onerror = () => reject(new Error(`Couldn't read ${file.name}.`))
  reader.readAsDataURL(file)
})

// "Review with Mochi": what you're reviewing for, how long you have, and what to study from.
// Mochi plans the sessions, makes one module per session and writes the first lesson.
export default function ReviewSetup({ notebookId, onClose, onStarted }) {
  const { notes, subjects, startReview, writeLesson } = useStore()
  const titleId = useId()
  const fileInput = useRef(null)
  const [goal, setGoal] = useState('')
  const [minutes, setMinutes] = useState(180)
  const [files, setFiles] = useState([])
  const [pasted, setPasted] = useState('')
  const [step, setStep] = useState(null)
  const [error, setError] = useState('')

  // Modules in this notebook with something to study from (sessions of an old plan included).
  const modules = useMemo(
    () => notes.filter((n) => findNotebookId(subjects, n.subjectId) === notebookId && moduleText(n).length >= 40),
    [notes, subjects, notebookId],
  )
  const [picked, setPicked] = useState(() => new Set(modules.map((m) => m.id)))
  const busy = step != null

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  const toggleModule = (id) => setPicked((prev) => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })

  const addFiles = (e) => {
    const chosen = [...(e.target.files ?? [])]
    setFiles((prev) => [...prev, ...chosen.filter((f) => !prev.some((p) => p.name === f.name && p.size === f.size))])
    e.target.value = ''
  }

  const submit = async (e) => {
    e.preventDefault()
    if (busy || !goal.trim()) return
    setError('')
    try {
      setStep('reading')
      const fileParts = await Promise.all(files.map(async (file) => {
        let text = ''
        try {
          text = file.type === 'application/pdf' ? await extractPdfText(file) : await file.text()
        } catch { /* a file we can't read still gets kept as a resource */ }
        return { id: crypto.randomUUID(), type: 'file', name: file.name, mimeType: file.type, dataUrl: await readDataUrl(file), text }
      }))
      const material = [
        ...modules.filter((m) => picked.has(m.id)).map((m) => `# ${m.title || 'Untitled'}\n${moduleText(m)}`),
        ...fileParts.filter((f) => f.text).map((f) => `# ${f.name}\n${f.text}`),
        pasted.trim(),
      ].filter(Boolean).join('\n\n---\n\n')

      setStep('plan')
      const plan = normalisePlan(await generateReviewPlan({ goal: goal.trim(), minutes, material: material || materialFallback }), minutes)
      const firstId = await startReview(notebookId, { goal: goal.trim(), plan, sourceText: material, materials: fileParts })

      // The first lesson is written now; if it fails, the session offers to try again.
      setStep('lesson')
      try {
        const lesson = await generateSessionLesson({ goal: goal.trim(), number: 1, total: plan.sessions.length, session: plan.sessions[0], material: material || materialFallback })
        await writeLesson(firstId, parseMarkdownWithMath(lesson))
      } catch { /* shown as "Write the lesson" on the session */ }
      onStarted(firstId)
    } catch (err) {
      setStep(null)
      setError(err.message || 'Mochi couldn’t make a plan. Please try again.')
    }
  }

  return (
    <div className="review-setup-backdrop fade-in" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <form className="review-setup" role="dialog" aria-modal="true" aria-labelledby={titleId} onSubmit={submit}>
        <header className="review-setup__header">
          <div>
            <h2 id={titleId}>Review with Mochi</h2>
            <p>Mochi splits your review into sessions. Each one has a simple lesson and a quiz, and the next lesson starts by going over your mistakes.</p>
          </div>
          <button type="button" className="quiz-icon-btn" onClick={onClose} disabled={busy} aria-label="Close"><X size={18} aria-hidden="true" /></button>
        </header>

        <label className="review-setup__field">
          <span>What are you reviewing for?</span>
          <input className="mochi-field" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="e.g. IT201 final exam, a licensure exam, Chapter 4 quiz" required autoFocus disabled={busy} />
        </label>

        <fieldset className="review-setup__field">
          <legend>How much time do you have today?</legend>
          <div className="review-setup__chips">
            {TIME_CHOICES.map((t) => (
              <button key={t.minutes} type="button" className="mochi-chip" aria-pressed={minutes === t.minutes} onClick={() => setMinutes(t.minutes)} disabled={busy}>{t.label}</button>
            ))}
          </div>
        </fieldset>

        <fieldset className="review-setup__field">
          <legend>What should Mochi use?</legend>
          {modules.length > 0 && (
            <ul className="review-setup__modules">
              {modules.map((m) => (
                <li key={m.id}>
                  <label>
                    <input type="checkbox" checked={picked.has(m.id)} onChange={() => toggleModule(m.id)} disabled={busy} />
                    <span>{m.title || 'Untitled'}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {files.length > 0 && (
            <ul className="review-setup__files">
              {files.map((f) => (
                <li key={`${f.name}-${f.size}`}>
                  <span>{f.name}</span>
                  <button type="button" onClick={() => setFiles((prev) => prev.filter((p) => p !== f))} disabled={busy} aria-label={`Remove ${f.name}`}><X size={14} aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
          )}
          <input ref={fileInput} type="file" className="sr-only" accept=".pdf,.txt,.md,.csv" multiple onChange={addFiles} />
          <button type="button" className="mochi-btn mochi-btn--secondary mochi-btn--sm self-start" onClick={() => fileInput.current?.click()} disabled={busy}>
            <FileUp size={15} aria-hidden="true" /> Add files (PDF or text)
          </button>
          <textarea className="mochi-field review-setup__paste" value={pasted} onChange={(e) => setPasted(e.target.value)} rows={3} placeholder="Or paste notes, a syllabus or a list of topics" disabled={busy} />
          <p className="review-setup__hint">No materials? Mochi can plan from the goal alone, using what it knows about the topic.</p>
        </fieldset>

        {error && <p role="alert" className="review-setup__error">{error}</p>}

        <footer className="review-setup__footer">
          <button type="button" className="mochi-btn mochi-btn--ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="mochi-btn mochi-btn--primary" disabled={busy || !goal.trim() || !aiAvailable}>
            {busy
              ? <><Loader2 size={16} className="animate-spin" aria-hidden="true" /> {STEPS[step]}</>
              : <><Sparkles size={16} aria-hidden="true" /> Make my plan</>}
          </button>
        </footer>
        {!aiAvailable && <p className="review-setup__hint">Reviewing with Mochi needs a Gemini key (VITE_GEMINI_KEY) in mochi/.env.</p>}
      </form>
    </div>
  )
}
