import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, FileUp, Loader2, NotebookText, Sparkles, Upload, X } from 'lucide-react'
import useStore from '../../app/store/useStore'
import { extractHtmlText, extractPdfText, readTextFile } from '../../shared/lib/files'
import { aiAvailable, generateStudyOutline, generateTopicCards, generateTopicQuiz } from '../../shared/lib/gemini'
import { emptyTopics } from '../../shared/lib/studySets'

const STEPS = ['Reading your material', 'Finding the main topics', 'Writing flashcards and quiz questions', 'Saving']

export default function NewStudySet() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { subjects, notes, courses, loadSubjects, loadNotes, loadCourses, createStudySet } = useStore()
  const [source, setSource] = useState('notes') // 'notes' | 'files'
  // Opened from a note ("Make a study set"): that notebook, with only that note ticked.
  const [notebookId, setNotebookId] = useState(() => searchParams.get('notebook') ?? '')
  const [onlyNoteId, setOnlyNoteId] = useState(() => (searchParams.get('note') ? Number(searchParams.get('note')) : null))
  const [excludedNoteIds, setExcludedNoteIds] = useState(() => new Set())
  const [files, setFiles] = useState([]) // [{ name, text }]
  const [readingFiles, setReadingFiles] = useState(false)
  const [title, setTitle] = useState('')
  const [courseChoice, setCourseChoice] = useState(null) // null = follow the notebook's subject
  const [cardCount, setCardCount] = useState(12)
  const [quizCount, setQuizCount] = useState(8)
  const [step, setStep] = useState(-1)
  const [error, setError] = useState('')
  const fileRef = useRef(null)

  useEffect(() => { loadSubjects(); loadNotes(); loadCourses() }, [loadSubjects, loadNotes, loadCourses])

  // Notebooks sit directly inside a top-level folder; a page can be inside deeper sections.
  const notebooks = useMemo(() => {
    const folders = new Map(subjects.filter((s) => s.parentId == null).map((s) => [s.id, s]))
    return subjects.filter((s) => folders.has(s.parentId)).map((nb) => ({ ...nb, folderName: folders.get(nb.parentId).name }))
      .sort((a, b) => a.folderName.localeCompare(b.folderName) || a.name.localeCompare(b.name))
  }, [subjects])

  const notebookNotes = useMemo(() => {
    if (!notebookId) return []
    const ids = new Set([Number(notebookId)])
    let grew = true
    while (grew) { grew = false; subjects.forEach((s) => { if (ids.has(s.parentId) && !ids.has(s.id)) { ids.add(s.id); grew = true } }) }
    return notes.filter((n) => ids.has(n.subjectId))
  }, [notebookId, subjects, notes])
  const isChosen = (id) => (onlyNoteId != null ? id === onlyNoteId : !excludedNoteIds.has(id))
  const chosenNotes = notebookNotes.filter((n) => isChosen(n.id))
  const toggleNote = (id) => {
    const excluded = onlyNoteId != null
      ? new Set(notebookNotes.filter((n) => n.id !== onlyNoteId).map((n) => n.id))
      : new Set(excludedNoteIds)
    if (excluded.has(id)) excluded.delete(id)
    else excluded.add(id)
    setOnlyNoteId(null)
    setExcludedNoteIds(excluded)
  }

  const notebook = notebooks.find((n) => n.id === Number(notebookId))
  const courseId = courseChoice ?? (notebook?.courseId ? String(notebook.courseId) : '')

  const pickNotebook = (id) => {
    setNotebookId(id)
    setOnlyNoteId(null)
    setExcludedNoteIds(new Set())
    setCourseChoice(null)
  }

  const addFiles = async (fileList) => {
    setReadingFiles(true); setError('')
    try {
      const read = []
      for (const file of fileList) {
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
        const text = isPdf ? await extractPdfText(file) : await readTextFile(file)
        if (!text.trim()) throw new Error(`"${file.name}" has no readable text (scanned PDFs aren't supported yet).`)
        read.push({ name: file.name, text })
      }
      setFiles((prev) => [...prev, ...read])
    } catch (e) {
      setError(e.message)
    } finally {
      setReadingFiles(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const material = () => (source === 'notes'
    ? chosenNotes.map((n) => `# ${n.title || 'Untitled'}\n${extractHtmlText(n.content)}`).join('\n\n')
    : files.map((f) => `# ${f.name}\n${f.text}`).join('\n\n'))
  const sources = () => (source === 'notes'
    ? [{ type: 'notebook', id: Number(notebookId), name: notebook?.name }, ...chosenNotes.map((n) => ({ type: 'note', id: n.id, name: n.title || 'Untitled' }))]
    : files.map((f) => ({ type: 'file', name: f.name })))

  const ready = source === 'notes' ? chosenNotes.length > 0 : files.length > 0
  const busy = step >= 0

  const generate = async () => {
    setError('')
    try {
      setStep(0)
      const text = material()
      if (text.replace(/#.*\n/g, '').trim().length < 80) throw new Error('There isn\'t enough text here to study from yet. Add more notes or pick another source.')
      setStep(1)
      const outline = await generateStudyOutline(text)
      const topicNames = outline.topics.map((t) => t.name)
      setStep(2)
      const [cards, questions] = await Promise.all([
        cardCount > 0 ? generateTopicCards(text, topicNames, cardCount) : [],
        quizCount > 0 ? generateTopicQuiz(text, topicNames, quizCount) : [],
      ])
      setStep(3)
      const id = await createStudySet({ title: title.trim() || outline.title, courseId: courseId ? Number(courseId) : null, sources: sources(), sourceText: text, topics: outline.topics, cards, questions })
      navigate(`/review/${id}`, { replace: true })
    } catch (e) {
      setError(e.message)
      setStep(-1)
    }
  }

  const createEmpty = async () => {
    const id = await createStudySet({ title: title.trim() || 'Untitled set', courseId: courseId ? Number(courseId) : null, sources: ready ? sources() : [], sourceText: ready ? material() : '', topics: emptyTopics() })
    navigate(`/review/${id}/cards`, { replace: true })
  }

  const tab = (key, label, Icon) => (
    <button type="button" role="tab" aria-selected={source === key} onClick={() => setSource(key)} disabled={busy}
      className="flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold"
      style={source === key ? { background: 'var(--mochi-pink-dark)', color: 'var(--mochi-surface)' } : { color: 'var(--mochi-text-soft)' }}>
      <Icon size={16} /> {label}
    </button>
  )

  return (
    <main className="mochi-page">
      <div className="mochi-page__inner max-w-2xl">
        <Link to="/review" className="flex items-center gap-1.5 text-sm font-bold" style={{ color: 'var(--mochi-pink-dark)', textDecoration: 'none' }}><ArrowLeft size={16} /> Review</Link>
        <div>
          <h1 className="mochi-page-title m-0 text-3xl">New study set</h1>
          <p className="m-0 mt-1 text-sm" style={{ color: 'var(--mochi-text-soft)' }}>{aiAvailable ? 'Mochi reads your material and makes a mind map, flashcards and a quiz, all sorted by topic.' : 'Pick your material, then add flashcards and quiz questions by topic.'}</p>
        </div>

        <section className="mochi-panel flex flex-col gap-4 p-5">
          <p className="m-0 mochi-label">1 · What do you want to study?</p>
          <div className="flex gap-1 rounded-2xl p-1" role="tablist" style={{ background: 'var(--mochi-hover)' }}>
            {tab('notes', 'From my notes', NotebookText)}
            {tab('files', 'Upload PDF', Upload)}
          </div>

          {source === 'notes' ? (
            notebooks.length === 0 ? (
              <p className="m-0 text-sm" style={{ color: 'var(--mochi-text-soft)' }}>You don't have any notebooks yet. <Link to="/notes" style={{ color: 'var(--mochi-pink-dark)', fontWeight: 700 }}>Create one in Notes</Link>, or upload a PDF instead.</p>
            ) : (
              <>
                <select className="mochi-field" value={notebookId} onChange={(e) => pickNotebook(e.target.value)} disabled={busy} aria-label="Notebook">
                  <option value="">Choose a notebook…</option>
                  {notebooks.map((nb) => <option key={nb.id} value={nb.id}>{nb.folderName} › {nb.name}</option>)}
                </select>
                {notebookId && (notebookNotes.length === 0 ? (
                  <p className="m-0 text-sm" style={{ color: 'var(--mochi-text-soft)' }}>This notebook has no pages yet.</p>
                ) : (
                  <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0" disabled={busy}>
                    <legend className="mb-1 text-xs font-semibold" style={{ color: 'var(--mochi-text-muted)' }}>{chosenNotes.length} of {notebookNotes.length} pages included</legend>
                    {notebookNotes.map((n) => (
                      <label key={n.id} className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm" style={{ background: 'var(--mochi-hover)' }}>
                        <input type="checkbox" checked={isChosen(n.id)} onChange={() => toggleNote(n.id)} />
                        <span className="truncate font-semibold">{n.title || 'Untitled'}</span>
                      </label>
                    ))}
                  </fieldset>
                ))}
              </>
            )
          ) : (
            <div className="flex flex-col gap-2">
              {files.map((f) => (
                <div key={f.name} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm" style={{ background: 'var(--mochi-hover)' }}>
                  <FileUp size={15} style={{ color: 'var(--mochi-pink-dark)' }} />
                  <span className="min-w-0 flex-1 truncate font-semibold">{f.name}</span>
                  <span className="text-xs" style={{ color: 'var(--mochi-text-muted)' }}>{Math.round(f.text.length / 1000)}k chars</span>
                  <button type="button" onClick={() => setFiles((prev) => prev.filter((x) => x !== f))} aria-label={`Remove ${f.name}`} disabled={busy}><X size={14} /></button>
                </div>
              ))}
              <button type="button" onClick={() => fileRef.current?.click()} disabled={busy || readingFiles} className="flex items-center justify-center gap-2 rounded-xl px-3 py-4 text-sm font-semibold" style={{ border: '2px dashed var(--mochi-border)', color: 'var(--mochi-text-soft)' }}>
                {readingFiles ? <><Loader2 size={16} className="animate-spin" /> Reading…</> : <><Upload size={16} /> Choose PDF, .txt or .md files</>}
              </button>
              <input ref={fileRef} type="file" multiple accept=".pdf,.txt,.md,application/pdf,text/plain" hidden onChange={(e) => e.target.files?.length && addFiles([...e.target.files])} />
            </div>
          )}
        </section>

        <section className="mochi-panel flex flex-col gap-3 p-5">
          <p className="m-0 mochi-label">2 · Details</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-semibold" style={{ color: 'var(--mochi-text-muted)' }}>Name (optional)
              <input className="mochi-field" value={title} onChange={(e) => setTitle(e.target.value)} disabled={busy} placeholder="Mochi will suggest one" />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold" style={{ color: 'var(--mochi-text-muted)' }}>Subject
              <select className="mochi-field" value={courseId} onChange={(e) => setCourseChoice(e.target.value)} disabled={busy}>
                <option value="">No subject</option>
                {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            {aiAvailable && (
              <>
                <label className="flex flex-col gap-1 text-xs font-semibold" style={{ color: 'var(--mochi-text-muted)' }}>Flashcards
                  <input className="mochi-field" type="number" min="0" max="40" value={cardCount} onChange={(e) => setCardCount(Math.max(0, Math.min(40, Number(e.target.value) || 0)))} disabled={busy} />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold" style={{ color: 'var(--mochi-text-muted)' }}>Quiz questions
                  <input className="mochi-field" type="number" min="0" max="30" value={quizCount} onChange={(e) => setQuizCount(Math.max(0, Math.min(30, Number(e.target.value) || 0)))} disabled={busy} />
                </label>
              </>
            )}
          </div>
          {!aiAvailable && (
            <p className="m-0 text-sm" style={{ color: 'var(--mochi-text-soft)' }}>
              AI isn’t set up, so you’ll write the cards and quiz questions yourself. Your notes stay attached to the set for reference.
            </p>
          )}
        </section>

        {error && <p role="alert" className="m-0 rounded-xl px-4 py-2 text-sm font-semibold" style={{ background: 'color-mix(in srgb, var(--mochi-danger) 9%, transparent)', color: 'var(--mochi-danger)' }}>{error}</p>}

        {busy ? (
          <ol className="mochi-panel m-0 flex list-none flex-col gap-2 p-5" aria-live="polite">
            {STEPS.map((label, i) => (
              <li key={label} className="flex items-center gap-2 text-sm font-semibold" style={{ color: i <= step ? 'var(--mochi-text)' : 'var(--mochi-text-muted)' }}>
                {i < step ? '✓' : i === step ? <Loader2 size={14} className="animate-spin" /> : '·'} {label}
              </li>
            ))}
          </ol>
        ) : (
          <div className="flex flex-wrap items-center justify-end gap-3">
            {aiAvailable ? (
              <>
                <button type="button" onClick={createEmpty} className="mochi-btn mochi-btn--secondary">Make cards myself</button>
                <button type="button" onClick={generate} disabled={!ready} className="mochi-btn mochi-btn--primary">
                  <Sparkles size={16} aria-hidden="true" /> Create study set
                </button>
              </>
            ) : (
              <button type="button" onClick={createEmpty} className="mochi-btn mochi-btn--primary">Create study set</button>
            )}
          </div>
        )}
      </div>
    </main>
  )
}
