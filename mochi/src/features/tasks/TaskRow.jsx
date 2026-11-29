import { Check, GraduationCap, Star, StickyNote, Sun } from 'lucide-react'
import { dayKey } from '../../shared/lib/studyPlanner'
import { dueLabel, stepsLabel } from './taskLists'

// One task in a list: tick it off, open its details, or star it.
export default function TaskRow({ task, listName, today, selected, onToggleDone, onToggleImportant, onOpen }) {
  const due = dueLabel(task.deadline, today)
  const steps = stepsLabel(task.steps)
  const meta = [
    listName && <span key="list">{listName}</span>,
    task.isExam && <span key="exam" className="task-row__tag"><GraduationCap size={13} aria-hidden="true" /> Exam</span>,
    task.myDay === dayKey(today) && <span key="myday" className="task-row__tag"><Sun size={13} aria-hidden="true" /> My Day</span>,
    steps && <span key="steps">{steps}</span>,
    due && <span key="due" data-tone={due.overdue ? 'overdue' : due.soon ? 'soon' : undefined}>{due.text}</span>,
    task.additionalNotes && <StickyNote key="note" size={13} aria-label="Has a note" />,
  ].filter(Boolean)

  return (
    <li className="task-row" data-done={task.isDone || undefined} data-selected={selected || undefined}>
      <button type="button" className="task-row__check" onClick={() => onToggleDone(task)} aria-label={task.isDone ? `Mark "${task.title}" not done` : `Complete "${task.title}"`} aria-pressed={Boolean(task.isDone)}>
        <Check size={14} aria-hidden="true" />
      </button>
      <button type="button" className="task-row__main" onClick={() => onOpen(task)}>
        <span className="task-row__title">{task.title || 'Untitled task'}</span>
        {meta.length > 0 && <span className="task-row__meta">{meta.reduce((acc, item, i) => (i ? [...acc, <span key={`dot${i}`} aria-hidden="true">·</span>, item] : [item]), [])}</span>}
      </button>
      <button type="button" className="task-row__star" onClick={() => onToggleImportant(task)} aria-pressed={Boolean(task.important)} aria-label={task.important ? 'Remove importance' : 'Mark as important'} title={task.important ? 'Important' : 'Mark as important'}>
        <Star size={18} aria-hidden="true" fill={task.important ? 'currentColor' : 'none'} />
      </button>
    </li>
  )
}
