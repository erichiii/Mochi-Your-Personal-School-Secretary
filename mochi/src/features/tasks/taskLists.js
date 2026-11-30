// The lists in Tasks, Microsoft To Do-style.
//
// Smart lists (My Day, Important, Planned, Exams) gather tasks from everywhere. Below them,
// each subject is a list, and "Tasks" holds tasks with no subject. A list key is a string:
// 'myday' | 'important' | 'planned' | 'exams' | 'inbox' | 'subject-<courseId>'.

import { dayKey, startOfDay } from '../../shared/lib/studyPlanner'

export const SMART_LISTS = ['myday', 'important', 'planned', 'exams']

export const isInMyDay = (task, today) => {
  if (task.myDay === dayKey(today)) return true
  // Anything due today or overdue shows up in My Day without being added.
  return Number.isFinite(task.deadline) && startOfDay(task.deadline) <= startOfDay(today)
}

export const subjectKey = (courseId) => `subject-${courseId}`
export const courseIdFromKey = (key) => (key?.startsWith('subject-') ? Number(key.slice('subject-'.length)) : null)

/** Which tasks belong in a list (done ones included; the page splits them off). */
export function tasksInList(tasks, key, today = Date.now()) {
  switch (key) {
    case 'myday': return tasks.filter((t) => isInMyDay(t, today) && (!t.isDone || t.myDay === dayKey(today)))
    case 'important': return tasks.filter((t) => t.important)
    case 'planned': return tasks.filter((t) => Number.isFinite(t.deadline))
    case 'exams': return tasks.filter((t) => t.isExam)
    case 'inbox': return tasks.filter((t) => t.courseId == null)
    default: {
      const courseId = courseIdFromKey(key)
      return courseId == null ? [] : tasks.filter((t) => t.courseId === courseId)
    }
  }
}

/** Unfinished tasks per list, for the counts in the list rail. */
export const openCount = (tasks, key, today) => tasksInList(tasks, key, today).filter((t) => !t.isDone).length

/** What a new task typed into this list's "Add a task" bar starts with. */
export function newTaskDefaults(key, courses, today = Date.now()) {
  switch (key) {
    case 'myday': return { myDay: dayKey(today) }
    case 'important': return { important: true }
    case 'planned': return { deadline: startOfDay(today) }
    case 'exams': return { isExam: true }
    case 'inbox': return {}
    default: {
      const course = courses.find((c) => c.id === courseIdFromKey(key))
      return course ? { category: course.name } : {}
    }
  }
}

/** Planned groups tasks by when they're due, like Microsoft To Do. */
export function plannedGroups(tasks, today = Date.now()) {
  const t0 = startOfDay(today)
  const day = 86_400_000
  const groups = [
    { key: 'earlier', label: 'Earlier', test: (d) => d < t0 },
    { key: 'today', label: 'Today', test: (d) => d === t0 },
    { key: 'tomorrow', label: 'Tomorrow', test: (d) => d === t0 + day },
    { key: 'week', label: 'This week', test: (d) => d > t0 + day && d <= t0 + 7 * day },
    { key: 'later', label: 'Later', test: (d) => d > t0 + 7 * day },
  ]
  return groups
    .map((g) => ({ ...g, tasks: tasks.filter((t) => g.test(startOfDay(t.deadline))) }))
    .filter((g) => g.tasks.length)
}

/** "Due today", "Tomorrow", "Fri, Dec 4", or "Overdue": the short date shown under a task. */
export function dueLabel(deadline, today = Date.now()) {
  if (!Number.isFinite(deadline)) return null
  const days = Math.round((startOfDay(deadline) - startOfDay(today)) / 86_400_000)
  if (days < 0) return { text: `Overdue, ${new Date(deadline).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`, overdue: true }
  if (days === 0) return { text: 'Due today', soon: true }
  if (days === 1) return { text: 'Due tomorrow', soon: true }
  const sameYear = new Date(deadline).getFullYear() === new Date(today).getFullYear()
  return { text: `Due ${new Date(deadline).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) })}` }
}

/** "2 of 5" for a task's steps, or null when it has none. */
export const stepsLabel = (steps = []) => (steps.length ? `${steps.filter((s) => s.done).length} of ${steps.length}` : null)

/**
 * Tasks outside archived lists. Smart lists, counts, Today and the study to-do panel use
 * these; an archived list still shows its own tasks when you open it.
 */
export function activeTasks(tasks, courses) {
  const archived = new Set(courses.filter((c) => c.archived).map((c) => c.id))
  return archived.size ? tasks.filter((t) => !archived.has(t.courseId)) : tasks
}
