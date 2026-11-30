import { useState } from 'react'
import { Bell, CalendarDays, Check, GraduationCap, Plus, Star, Sun, Timer, Trash2, X } from 'lucide-react'
import useStore from '../../app/store/useStore'
import { dayKey } from '../../shared/lib/studyPlanner'

const REMINDERS = [
  ['', 'No reminder'],
  ['0', 'Morning of the due date'],
  ['60', '1 hour before (7 AM)'],
  ['1440', 'The day before'],
  ['2880', '2 days before'],
]

const EFFORT = ['Quick', 'Small', 'Medium', 'Big', 'Huge']

const toDateInput = (ts) => {
  if (!Number.isFinite(ts)) return ''
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// The right-hand pane: everything about one task, Microsoft To Do-style.
export default function TaskDetails({ task, courses, studySets, today, onClose }) {
  const { updateTask, deleteTask, startPomodoro } = useStore()
  const [title, setTitle] = useState(task.title ?? '')
  const [note, setNote] = useState(task.additionalNotes ?? '')
  const [newStep, setNewStep] = useState('')
  const steps = task.steps ?? []
  const inMyDay = task.myDay === dayKey(today)
  const save = (data) => updateTask(task.id, data)

  const addStep = (e) => {
    e.preventDefault()
    if (!newStep.trim()) return
    save({ steps: [...steps, { id: crypto.randomUUID(), title: newStep.trim(), done: false }] })
    setNewStep('')
  }
  const setStep = (id, patch) => save({ steps: steps.map((s) => (s.id === id ? { ...s, ...patch } : s)) })
  const removeStep = (id) => save({ steps: steps.filter((s) => s.id !== id) })

  return (
    <aside className="task-details" aria-label="Task details">
      <div className="task-details__top">
        <button type="button" className="quiz-icon-btn" onClick={onClose} aria-label="Close details"><X size={18} aria-hidden="true" /></button>
      </div>

      <section className="task-details__card">
        <div className="flex items-start gap-3">
          <button type="button" className="task-row__check" data-checked={task.isDone || undefined} onClick={() => save({ isDone: !task.isDone })} aria-label={task.isDone ? 'Mark not done' : 'Complete task'} aria-pressed={Boolean(task.isDone)}>
            <Check size={14} aria-hidden="true" />
          </button>
          <textarea
            className="task-details__title"
            value={title}
            rows={1}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => title.trim() && title.trim() !== task.title && save({ title: title.trim() })}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } }}
            aria-label="Task name"
          />
          <button type="button" className="task-row__star" onClick={() => save({ important: !task.important })} aria-pressed={Boolean(task.important)} aria-label={task.important ? 'Remove importance' : 'Mark as important'}>
            <Star size={18} aria-hidden="true" fill={task.important ? 'currentColor' : 'none'} />
          </button>
        </div>

        <ul className="task-steps">
          {steps.map((step) => (
            <li key={step.id}>
              <button type="button" className="task-row__check task-row__check--sm" data-checked={step.done || undefined} onClick={() => setStep(step.id, { done: !step.done })} aria-label={step.done ? `Mark step "${step.title}" not done` : `Complete step "${step.title}"`} aria-pressed={step.done}>
                <Check size={11} aria-hidden="true" />
              </button>
              <span data-done={step.done || undefined}>{step.title}</span>
              <button type="button" className="task-steps__remove" onClick={() => removeStep(step.id)} aria-label={`Delete step "${step.title}"`}><X size={14} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
        <form onSubmit={addStep} className="task-steps__add">
          <Plus size={16} aria-hidden="true" />
          <input value={newStep} onChange={(e) => setNewStep(e.target.value)} placeholder={steps.length ? 'Next step' : 'Add step'} aria-label="Add a step" autoComplete="off" />
        </form>
      </section>

      <section className="task-details__card">
        <button type="button" className="task-details__row" onClick={() => save({ myDay: inMyDay ? null : dayKey(today) })} aria-pressed={inMyDay}>
          <Sun size={18} aria-hidden="true" /> {inMyDay ? 'Added to My Day' : 'Add to My Day'}
        </button>
      </section>

      <section className="task-details__card">
        <label className="task-details__row">
          <CalendarDays size={18} aria-hidden="true" />
          <span className="flex-1">{task.deadline ? 'Due' : 'Add due date'}</span>
          <input type="date" className="task-details__inline" value={toDateInput(task.deadline)} onChange={(e) => save({ deadline: e.target.value ? new Date(`${e.target.value}T00:00:00`).getTime() : null })} aria-label="Due date" />
        </label>
        <label className="task-details__row">
          <Bell size={18} aria-hidden="true" />
          <span className="flex-1">Remind me</span>
          <select className="task-details__inline" value={task.reminder ?? ''} disabled={!task.deadline} onChange={(e) => save({ reminder: e.target.value === '' ? null : Number(e.target.value) })} title={task.deadline ? undefined : 'Add a due date first'} aria-label="Reminder">
            {REMINDERS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="task-details__row">
          <span className="w-[18px]" aria-hidden="true">#</span>
          <span className="flex-1">Subject</span>
          <select className="task-details__inline" value={task.category ?? ''} onChange={(e) => save({ category: e.target.value })} aria-label="Subject">
            <option value="">None</option>
            {courses.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
          </select>
        </label>
      </section>

      <section className="task-details__card">
        <button type="button" className="task-details__row" onClick={() => save({ isExam: !task.isExam })} aria-pressed={Boolean(task.isExam)}>
          <GraduationCap size={18} aria-hidden="true" /> {task.isExam ? 'This is an exam' : 'Mark as exam'}
        </button>
        {task.isExam && (
          <label className="task-details__row">
            <span className="w-[18px]" aria-hidden="true" />
            <span className="flex-1">Study from</span>
            <select className="task-details__inline" value={task.setId ?? ''} onChange={(e) => save({ setId: e.target.value ? Number(e.target.value) : null })} aria-label="Study module">
              <option value="">No module</option>
              {studySets.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
          </label>
        )}
        {task.isExam && <p className="task-details__help">Mochi plans short study sessions before it. You’ll find them in Study and on Today.</p>}
      </section>

      <section className="task-details__card">
        <p className="task-details__label">How much work is it?</p>
        <div className="task-effort" role="radiogroup" aria-label="Effort">
          {EFFORT.map((label, i) => (
            <button key={label} type="button" role="radio" aria-checked={(task.effort ?? 3) === i + 1} onClick={() => save({ effort: i + 1 })}>{label}</button>
          ))}
        </div>
        <p className="task-details__help">Used by “Let Mochi arrange” to order your tasks.</p>
      </section>

      <section className="task-details__card">
        <button type="button" className="task-details__row" onClick={() => startPomodoro(task.id)} disabled={task.isDone}>
          <Timer size={18} aria-hidden="true" /> Focus on this task
        </button>
      </section>

      <textarea
        className="task-details__note"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onBlur={() => note !== (task.additionalNotes ?? '') && save({ additionalNotes: note })}
        placeholder="Add note"
        rows={4}
        aria-label="Note"
      />

      <footer className="task-details__footer">
        <span>{task.isDone ? 'Completed' : `Created ${new Date(task.createdAt ?? today).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}`}</span>
        <button type="button" className="quiz-icon-btn" onClick={() => { onClose(); deleteTask(task.id) }} aria-label="Delete task" title="Delete task"><Trash2 size={18} aria-hidden="true" /></button>
      </footer>
    </aside>
  )
}
