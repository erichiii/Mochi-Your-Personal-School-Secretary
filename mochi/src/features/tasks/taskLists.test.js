import { describe, expect, it } from 'vitest'
import { activeTasks, courseIdFromKey, dueLabel, isInMyDay, newTaskDefaults, openCount, plannedGroups, stepsLabel, subjectKey, tasksInList } from './taskLists'
import { arrangeTasks, sortByDueDate } from '../../shared/utils/priority'

const at = (d) => new Date(2026, 11, d).getTime() // December 2026
const today = new Date(2026, 11, 2, 10).getTime()

const tasks = [
  { id: 1, title: 'Lab report', deadline: at(2), courseId: 5 },
  { id: 2, title: 'Read ch. 5', myDay: '2026-12-02', important: true },
  { id: 3, title: 'Old essay', deadline: at(1), isDone: true },
  { id: 4, title: 'Midterm', deadline: at(10), isExam: true, courseId: 5 },
  { id: 5, title: 'Buy notebook', myDay: '2026-12-01' },
]

describe('My Day', () => {
  it('holds tasks added today and anything due today or overdue', () => {
    expect(tasksInList(tasks, 'myday', today).map((t) => t.id)).toEqual([1, 2])
  })

  it('forgets yesterday’s My Day picks', () => {
    expect(isInMyDay(tasks[4], today)).toBe(false)
  })
})

describe('tasksInList', () => {
  it.each([
    ['important', [2]],
    ['planned', [1, 3, 4]],
    ['exams', [4]],
    ['inbox', [2, 3, 5]],
    [subjectKey(5), [1, 4]],
  ])('%s', (key, ids) => expect(tasksInList(tasks, key, today).map((t) => t.id)).toEqual(ids))

  it('counts only unfinished tasks', () => expect(openCount(tasks, 'planned', today)).toBe(2))
  it('reads subject keys', () => expect(courseIdFromKey('subject-12')).toBe(12))
})

describe('newTaskDefaults', () => {
  const courses = [{ id: 5, name: 'Biology' }]
  it.each([
    ['myday', { myDay: '2026-12-02' }],
    ['important', { important: true }],
    ['planned', { deadline: at(2) }],
    ['exams', { isExam: true }],
    ['subject-5', { category: 'Biology' }],
    ['inbox', {}],
  ])('%s', (key, expected) => expect(newTaskDefaults(key, courses, today)).toEqual(expected))
})

describe('plannedGroups', () => {
  it('groups by when tasks are due', () => {
    const groups = plannedGroups([{ deadline: at(1) }, { deadline: at(2) }, { deadline: at(3) }, { deadline: at(6) }, { deadline: at(20) }], today)
    expect(groups.map((g) => [g.label, g.tasks.length])).toEqual([['Earlier', 1], ['Today', 1], ['Tomorrow', 1], ['This week', 1], ['Later', 1]])
  })
})

describe('labels', () => {
  it('describes due dates', () => {
    expect(dueLabel(at(2), today)).toEqual({ text: 'Due today', soon: true })
    expect(dueLabel(at(3), today)).toEqual({ text: 'Due tomorrow', soon: true })
    expect(dueLabel(at(1), today).overdue).toBe(true)
    expect(dueLabel(null, today)).toBeNull()
  })

  it('counts steps', () => {
    expect(stepsLabel([{ done: true }, { done: false }])).toBe('1 of 2')
    expect(stepsLabel([])).toBeNull()
  })
})

describe('sorting', () => {
  it('sorts by due date with undated tasks last', () => {
    expect(sortByDueDate([{ id: 'a' }, { id: 'b', deadline: at(9) }, { id: 'c', deadline: at(3) }]).map((t) => t.id)).toEqual(['c', 'b', 'a'])
  })

  it('Let Mochi arrange puts an overdue task above a far-off one', () => {
    const arranged = arrangeTasks([{ id: 'later', title: 'Poster', deadline: Date.now() + 20 * 86_400_000 }, { id: 'late', title: 'Worksheet', deadline: Date.now() - 86_400_000 }])
    expect(arranged[0].id).toBe('late')
  })
})

describe('activeTasks', () => {
  it('leaves out tasks in archived lists', () => {
    const courses = [{ id: 5, archived: true }, { id: 6 }]
    expect(activeTasks([{ id: 1, courseId: 5 }, { id: 2, courseId: 6 }, { id: 3 }], courses).map((t) => t.id)).toEqual([2, 3])
  })
})
