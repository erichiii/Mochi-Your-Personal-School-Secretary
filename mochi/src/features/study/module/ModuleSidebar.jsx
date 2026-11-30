import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, FileText, MoreVertical, Plus, Search, Trash2, X } from 'lucide-react'
import useStore from '../../../app/store/useStore'
import ConfirmModal from '../../../shared/components/ConfirmModal'
import { formatMinutes, isSessionDone } from '../../../shared/lib/reviewPlan'

const collectSubjectIds = (subjects, subjectId) => {
  const ids = new Set([subjectId])
  const queue = [subjectId]
  while (queue.length) {
    const parentId = queue.shift()
    subjects.filter((subject) => subject.parentId === parentId).forEach((subject) => {
      ids.add(subject.id)
      queue.push(subject.id)
    })
  }
  return ids
}

const stripHtml = (html) => (html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

export default function ModuleSidebar({ notebookId, onOpenModule, onNewReview }) {
  const { notes, subjects, tasks, activeNoteId, activeSubjectFilter, loadNotes, loadSubjects, createNote, updateNote, deleteNote, setSubjectFilter, setActiveNote, setSessionDone, endReview } = useStore()
  const [planMenu, setPlanMenu] = useState(false)
  const [confirmEndPlan, setConfirmEndPlan] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [menuId, setMenuId] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [editingTitle, setEditingTitle] = useState('')
  const [confirmNote, setConfirmNote] = useState(null)
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => { Promise.all([loadNotes(), loadSubjects()]) }, [loadNotes, loadSubjects])

  const notebook = subjects.find((subject) => subject.id === (notebookId ?? activeSubjectFilter)) ?? null
  const notebookSubjectIds = useMemo(
    () => notebook ? collectSubjectIds(subjects, notebook.id) : new Set(),
    [notebook, subjects],
  )
  const notebookNotes = useMemo(
    () => notes.filter((note) => notebookSubjectIds.has(note.subjectId)).sort((a, b) => b.updatedAt - a.updatedAt),
    [notes, notebookSubjectIds],
  )
  const query = searchQuery.trim().toLowerCase()

  // A review plan lists its sessions first, in order, like the steps of a task.
  const plan = notebook?.review ?? null
  const planTask = plan ? tasks.find((t) => t.id === plan.taskId) ?? null : null
  const planSessions = (plan?.sessions ?? [])
    .map((session, i) => ({ ...session, number: i + 1, note: notes.find((n) => n.id === session.noteId), done: isSessionDone(session, planTask) }))
    .filter((session) => session.note)
  const planIds = new Set(planSessions.map((session) => session.noteId))
  const showPlan = !query && planSessions.length > 0
  const doneCount = planSessions.filter((session) => session.done).length

  const visibleNotes = query
    ? notebookNotes.filter((note) => note.title.toLowerCase().includes(query) || stripHtml(note.content).toLowerCase().includes(query))
    : notebookNotes.filter((note) => !showPlan || !planIds.has(note.id))

  const createPage = async () => {
    if (!notebook) return
    const id = await createNote({ subjectId: notebook.id })
    setSubjectFilter(notebook.id)
    setActiveNote(id)
    setEditingId(id)
    setEditingTitle('')
  }

  const savePageTitle = async () => {
    if (!editingId) return
    await updateNote(editingId, { title: editingTitle.trim() })
    setEditingId(null)
    setEditingTitle('')
  }

  if (collapsed) {
    return (
      <aside className="notes-module-sidebar notes-module-sidebar--collapsed">
        <button type="button" className="notes-module-edge-toggle" onClick={() => setCollapsed(false)} title="Show modules" aria-label="Show modules"><ChevronRight size={16} strokeWidth={2.5} /></button>
        <span aria-label={notebook?.name ?? 'Notes'}>{notebook?.name ?? 'Notes'}</span>
      </aside>
    )
  }

  return (
    <aside className="notes-module-sidebar">
      {confirmNote && <ConfirmModal
        title={`Delete "${confirmNote.title || 'Untitled'}"?`}
        message={confirmNote.setId != null ? 'Its notes, resources, flashcards, quiz and progress will be deleted.' : undefined}
        onCancel={() => setConfirmNote(null)}
        onConfirm={async () => {
          setConfirmNote(null)
          await deleteNote(confirmNote.id)
        }}
      />}
      {confirmEndPlan && <ConfirmModal
        title={`Remove the "${plan?.title ?? 'review'}" plan?`}
        message="Its session modules and its task stay where they are."
        confirmLabel="Remove"
        onCancel={() => setConfirmEndPlan(false)}
        onConfirm={async () => {
          setConfirmEndPlan(false)
          await endReview(notebook.id)
        }}
      />}
      <header className="notes-module-sidebar__header">
        <h1>{notebook?.name ?? 'Notes'}</h1>
        <button type="button" className="notes-module-add" onClick={createPage} title="New module" aria-label="New module"><Plus size={25} /></button>
      </header>
      <label className="notes-module-search">
        <Search size={19} aria-hidden="true" />
        <input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search modules" aria-label="Search modules" />
        {searchQuery && <button type="button" onClick={() => setSearchQuery('')} aria-label="Clear search"><X size={16} /></button>}
      </label>
      <div className="notes-module-list">
        {showPlan && (
          <section className="review-plan" aria-labelledby="review-plan-title">
            <div className="review-plan__head">
              <div className="min-w-0 flex-1">
                <h2 id="review-plan-title">{plan.title}</h2>
                <p>{doneCount} of {planSessions.length} sessions done · {formatMinutes(planSessions.reduce((sum, s) => sum + s.minutes, 0))}</p>
              </div>
              <div className="relative">
                <button type="button" className="quiz-icon-btn" onClick={() => setPlanMenu((v) => !v)} aria-expanded={planMenu} aria-label="Review plan options"><MoreVertical size={18} aria-hidden="true" /></button>
                {planMenu && (
                  <div className="notes-module-card__dropdown" onMouseLeave={() => setPlanMenu(false)}>
                    <button type="button" onClick={() => { setPlanMenu(false); onNewReview?.() }}>New review plan</button>
                    <button type="button" onClick={() => { setPlanMenu(false); setConfirmEndPlan(true) }}><Trash2 size={15} /> Remove plan</button>
                  </div>
                )}
              </div>
            </div>
            <ol className="review-plan__sessions">
              {planSessions.map((session) => (
                <li key={session.noteId} data-active={activeNoteId === session.noteId || undefined} data-done={session.done || undefined}>
                  <button type="button" className="task-row__check task-row__check--sm" data-checked={session.done || undefined} aria-pressed={session.done} onClick={() => setSessionDone(notebook.id, session.noteId, !session.done)} aria-label={session.done ? `Mark "${session.title}" not done` : `Mark "${session.title}" done`}>
                    <Check size={11} aria-hidden="true" />
                  </button>
                  <button type="button" className="review-plan__open" onClick={() => onOpenModule?.(session.noteId, 'notes')} aria-current={activeNoteId === session.noteId ? 'page' : undefined}>
                    <span className="review-plan__title">{session.number}. {session.note.title || session.title}</span>
                    <span className="review-plan__meta">{formatMinutes(session.minutes)}{session.score ? ` · ${session.score.correct}/${session.score.answered}` : ''}</span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        )}
        {showPlan && visibleNotes.length > 0 && <h2 className="review-plan__others">Other modules</h2>}
        {visibleNotes.map((note) => {
          const isActive = activeNoteId === note.id
          return <article key={note.id} className={`notes-module-card ${isActive ? 'is-active' : ''}`}>
            {editingId === note.id ? <input autoFocus value={editingTitle} onChange={(event) => setEditingTitle(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') savePageTitle(); if (event.key === 'Escape') setEditingId(null) }} onBlur={savePageTitle} placeholder="Module name" /> : <>
              <button type="button" className="notes-module-card__select" onClick={() => { setActiveNote(note.id); setSubjectFilter(note.subjectId ?? notebook?.id) }}><FileText size={17} aria-hidden="true" /><span>{note.title || 'Untitled'}</span></button>
              <div className="notes-module-card__menu"><button type="button" onClick={() => setMenuId(menuId === note.id ? null : note.id)} aria-label={`Options for ${note.title || 'Untitled'}`}><MoreVertical size={21} /></button>
                {menuId === note.id && <div className="notes-module-card__dropdown"><button type="button" onClick={() => { setEditingId(note.id); setEditingTitle(note.title); setMenuId(null) }}>Rename</button><button type="button" onClick={() => { setConfirmNote(note); setMenuId(null) }}><Trash2 size={15} /> Delete</button></div>}
              </div>
            </>}
          </article>
        })}
        {!notebook && <p className="notes-module-empty">Pick a notebook from Study.</p>}
        {notebook && visibleNotes.length === 0 && !showPlan && <p className="notes-module-empty">{query ? 'No modules match that search.' : 'No modules yet.'}</p>}
      </div>
      <button type="button" className="notes-module-edge-toggle" onClick={() => setCollapsed(true)} title="Hide modules" aria-label="Hide modules"><ChevronLeft size={16} strokeWidth={2.5} /></button>
    </aside>
  )
}
