import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Plus, X } from 'lucide-react'
import useStore from '../../app/store/useStore'
import { startOfDay } from '../../shared/lib/studyPlanner'
import { arrangeTasks, sortByDueDate } from '../../shared/utils/priority'
import { activeTasks, newTaskDefaults, subjectKey, tasksInList } from '../tasks/taskLists'

const LIST_KEY = 'mochi_study_todo_list'
const read = (key) => { try { return localStorage.getItem(key) } catch { return null } }
const write = (key, value) => { try { localStorage.setItem(key, value) } catch { /* only a preference */ } }

// Your to-do next to the cards or quiz, so you can tick off steps as you review.
export default function StudyTodoPanel({ courseId, onClose }) {
  const { tasks, courses, createTask, updateTask } = useStore()
  const [now] = useState(() => Date.now())
  const today = startOfDay(now)
  const subjects = courses.filter((c) => !c.archived)
  const live = activeTasks(tasks, courses)
  const deckList = courseId != null && subjects.some((c) => c.id === courseId) ? subjectKey(courseId) : null

  // Start on the list you used last, else this deck's subject (if it has tasks), else My Day.
  const [list, setList] = useState(() => {
    const saved = read(LIST_KEY)
    if (saved) return saved
    if (deckList && tasksInList(live, deckList, today).some((t) => !t.isDone)) return deckList
    return 'myday'
  })
  const [draft, setDraft] = useState('')
  const arranged = read('mochi_arrange') === 'on'

  const choose = (value) => { setList(value); write(LIST_KEY, value) }
  const open = (arranged ? arrangeTasks : sortByDueDate)(tasksInList(live, list, today).filter((t) => !t.isDone))
  const doneToday = tasksInList(live, list, today).filter((t) => t.isDone && (t.doneAt ?? 0) >= today).length

  const toggleStep = (task, stepId) => updateTask(task.id, {
    steps: task.steps.map((s) => (s.id === stepId ? { ...s, done: !s.done } : s)),
  })

  const addTask = async (e) => {
    e.preventDefault()
    if (!draft.trim()) return
    await createTask({ title: draft.trim(), ...newTaskDefaults(list, subjects, today) })
    setDraft('')
  }

  return (
    <aside className="study-todo" aria-label="To-do">
      <header className="study-todo__header">
        <select className="study-todo__list" value={list} onChange={(e) => choose(e.target.value)} aria-label="Which list">
          <option value="myday">My Day</option>
          <option value="important">Important</option>
          <option value="planned">Planned</option>
          <option value="exams">Exams</option>
          <option value="inbox">Tasks</option>
          {subjects.map((c) => <option key={c.id} value={subjectKey(c.id)}>{c.name}</option>)}
        </select>
        <button type="button" className="quiz-icon-btn" onClick={onClose} aria-label="Hide to-do"><X size={18} aria-hidden="true" /></button>
      </header>

      {open.length === 0 ? (
        <p className="study-todo__empty">{doneToday ? `All done here today: ${doneToday} finished.` : 'Nothing to do in this list. Add a task below.'}</p>
      ) : (
        <ul className="study-todo__tasks">
          {open.map((task) => (
            <li key={task.id}>
              <div className="study-todo__task">
                <button type="button" className="task-row__check" onClick={() => updateTask(task.id, { isDone: true })} aria-label={`Complete "${task.title}"`}>
                  <Check size={14} aria-hidden="true" />
                </button>
                <span className="min-w-0 flex-1">{task.title || 'Untitled task'}</span>
              </div>
              {task.steps?.length > 0 && (
                <ul className="study-todo__steps">
                  {task.steps.map((step) => (
                    <li key={step.id} data-done={step.done || undefined}>
                      <button type="button" className="task-row__check task-row__check--sm" data-checked={step.done || undefined} aria-pressed={step.done} onClick={() => toggleStep(task, step.id)} aria-label={step.done ? `Mark "${step.title}" not done` : `Complete "${step.title}"`}>
                        <Check size={11} aria-hidden="true" />
                      </button>
                      <span>{step.title}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={addTask} className="tasks-add study-todo__add">
        <Plus size={18} aria-hidden="true" />
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a task" aria-label="Add a task" autoComplete="off" />
      </form>
      <Link to={`/tasks/${list}`} className="study-link study-todo__more">Open in Tasks</Link>
    </aside>
  )
}
