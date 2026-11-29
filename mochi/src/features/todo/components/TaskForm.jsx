import { useRef, useState } from 'react'
import { Calendar, Check, Plus } from 'lucide-react'

const EFFORT_LABELS = ['', 'Very easy', 'Easy', 'Medium', 'Hard', 'Very hard']

const toDateInput = (deadline) => {
  if (!deadline) return ''
  const date = new Date(deadline)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export default function TaskForm({ onCreate, onUpdate, task = null, onCancel, categories = [] }) {
  const isEditing = Boolean(task)
  const [title, setTitle] = useState(task?.title || '')
  const [category, setCategory] = useState(task?.category || '')
  const [deadline, setDeadline] = useState(toDateInput(task?.deadline))
  const [additionalNotes, setAdditionalNotes] = useState(task?.additionalNotes || '')
  const [categoryMode, setCategoryMode] = useState(task?.category && !categories.includes(task.category) ? 'custom' : 'select')
  const [effort, setEffort] = useState(task?.effort || 3)
  const deadlineRef = useRef(null)

  const reset = () => {
    setTitle('')
    setCategory('')
    setDeadline('')
    setAdditionalNotes('')
    setEffort(3)
    setCategoryMode('select')
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!title.trim()) return
    const payload = {
      title: title.trim(),
      category: category.trim(),
      deadline: deadline ? new Date(deadline + 'T00:00:00').getTime() : null,
      additionalNotes: additionalNotes.trim(),
      effort,
    }

    if (isEditing) {
      onUpdate?.(task.id, payload)
      onCancel?.()
      return
    }

    onCreate?.(payload)
    reset()
  }

  const handleCancel = () => {
    reset()
    onCancel?.()
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <label className="mochi-label">
          Task
        </label>
        <input className="mochi-field w-full"
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Read Chapter 5"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <label className="mochi-label">
            Category
          </label>
          <select className="mochi-field w-full"
            value={categoryMode === 'custom' ? '__custom__' : (category || '')}
            onChange={(e) => {
              const value = e.target.value
              if (value === '__custom__') {
                setCategoryMode('custom')
                if (!category) setCategory('')
                return
              }
              setCategoryMode('select')
              setCategory(value)
            }}
          >
            <option value="">Select category</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
            <option value="__custom__">Add new category…</option>
          </select>
          {categoryMode === 'custom' && (
            <input className="mochi-field w-full"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="New category"
            />
          )}
        </div>

        <div className="flex flex-col gap-2">
          <label className="mochi-label">
            Deadline
          </label>
          <div className="flex items-center gap-2">
            <input className="mochi-field w-full"
              ref={deadlineRef}
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              style={{ appearance: 'auto', WebkitAppearance: 'auto' }}
            />
            <button
              type="button"
              onClick={() => {
                if (deadlineRef.current?.showPicker) deadlineRef.current.showPicker()
                else deadlineRef.current?.focus()
              }}
              className="p-2 rounded-lg"
              style={{ border: '1.5px solid var(--mochi-border)', color: 'var(--mochi-text-muted)' }}
              title="Pick a date"
            >
              <Calendar size={14} />
            </button>
          </div>
        </div>

        <div className="task-form__effort flex flex-col gap-2">
          <label className="mochi-label">
            Effort{' '}
            <span style={{ textTransform: 'none', fontWeight: 400, fontSize: '10px' }}>
              — {EFFORT_LABELS[effort]}
            </span>
          </label>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setEffort(n)}
                className="flex-1 py-1.5 rounded-full text-xs font-semibold transition"
                style={{
                  border: '1.5px solid',
                  borderColor: effort === n ? 'var(--mochi-mint-mid)' : 'var(--mochi-border)',
                  background: effort === n ? 'var(--mochi-mint)' : 'transparent',
                  color: effort === n ? 'var(--mochi-mint-dark)' : 'var(--mochi-text-muted)',
                }}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="flex justify-between" style={{ fontSize: '9px', color: 'var(--mochi-text-muted)', padding: '0 2px' }}>
            <span>Easy</span>
            <span>Hard</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label className="mochi-label">
          Additional notes
        </label>
        <input className="mochi-field w-full"
          value={additionalNotes}
          onChange={(e) => setAdditionalNotes(e.target.value)}
          placeholder="Optional context or links"
        />
      </div>

      <div className="flex items-center gap-2">
        <button type="submit" className="mochi-btn mochi-btn--primary">
          {isEditing ? <><Check size={16} aria-hidden="true" /> Save changes</> : <><Plus size={16} aria-hidden="true" /> Add task</>}
        </button>
        <button type="button" onClick={handleCancel} className="mochi-btn mochi-btn--ghost">
          Cancel
        </button>
      </div>
    </form>
  )
}
