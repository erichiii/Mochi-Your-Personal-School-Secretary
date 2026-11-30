import { useEffect, useMemo, useState } from 'react'
import { Navigate, NavLink, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Archive, ArrowUpDown, CalendarDays, ChevronDown, GraduationCap, Inbox, ListTodo, MoreHorizontal, Plus, Star, Sun } from 'lucide-react'
import useStore from '../../app/store/useStore'
import ConfirmModal from '../../shared/components/ConfirmModal'
import LoadingMochi from '../../shared/components/LoadingMochi'
import { arrangeTasks, sortByDueDate } from '../../shared/utils/priority'
import { startOfDay } from '../../shared/lib/studyPlanner'
import TaskRow from './TaskRow'
import TaskDetails from './TaskDetails'
import { activeTasks, courseIdFromKey, newTaskDefaults, openCount, plannedGroups, SMART_LISTS, subjectKey, tasksInList } from './taskLists'

const SMART = {
  myday: { name: 'My Day', Icon: Sun },
  important: { name: 'Important', Icon: Star },
  planned: { name: 'Planned', Icon: CalendarDays },
  exams: { name: 'Exams', Icon: GraduationCap },
  inbox: { name: 'Tasks', Icon: Inbox },
}

const ARRANGE_KEY = 'mochi_arrange'
const readArrange = () => { try { return localStorage.getItem(ARRANGE_KEY) === 'on' } catch { return false } }

export default function TasksPage() {
  const { list = 'myday' } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { tasks, courses, studySets, loadTasks, loadCourses, loadStudySets, createTask, updateTask, createCourse, updateCourse, deleteCourse, showToast } = useStore()
  const [loaded, setLoaded] = useState(false)
  const [now] = useState(() => Date.now())
  const today = startOfDay(now)
  const [arranged, setArranged] = useState(readArrange)
  const [showDone, setShowDone] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const [draft, setDraft] = useState('')
  const [newList, setNewList] = useState(null) // null | string being typed
  const [listMenu, setListMenu] = useState(false)
  const [renaming, setRenaming] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.all([loadTasks(), loadCourses(), loadStudySets()]).then(() => { if (!cancelled) setLoaded(true) })
    return () => { cancelled = true }
  }, [loadTasks, loadCourses, loadStudySets])

  const subjects = useMemo(() => courses.filter((c) => !c.archived), [courses])
  const archivedLists = useMemo(() => courses.filter((c) => c.archived), [courses])
  const course = courses.find((c) => c.id === courseIdFromKey(list)) ?? null
  // Tasks in archived lists stay out of My Day, Planned and the counts.
  const liveTasks = useMemo(() => activeTasks(tasks, courses), [tasks, courses])
  const isKnownList = SMART[list] || course
  const listName = SMART[list]?.name ?? course?.name ?? ''
  const ListIcon = SMART[list]?.Icon ?? ListTodo

  const selectedId = Number(searchParams.get('task')) || null
  const selected = tasks.find((t) => t.id === selectedId) ?? null
  const openTask = (task) => setSearchParams({ task: String(task.id) }, { replace: true })
  const closeTask = () => setSearchParams({}, { replace: true })

  const inList = tasksInList(course ? tasks : liveTasks, list, today)
  const open = (arranged ? arrangeTasks : sortByDueDate)(inList.filter((t) => !t.isDone))
  const done = inList.filter((t) => t.isDone).sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
  const showListName = SMART_LISTS.includes(list)
  const subjectName = (task) => (showListName ? (task.category || null) : null)

  const toggleArrange = () => {
    const next = !arranged
    setArranged(next)
    try { localStorage.setItem(ARRANGE_KEY, next ? 'on' : 'off') } catch { /* only a preference */ }
  }

  const addTask = async (e) => {
    e.preventDefault()
    const title = draft.trim()
    if (!title) return
    await createTask({ title, ...newTaskDefaults(list, subjects, today) })
    setDraft('')
  }

  const addList = async (e) => {
    e.preventDefault()
    setError('')
    try {
      const id = await createCourse(newList)
      setNewList(null)
      navigate(`/tasks/${subjectKey(id)}`)
    } catch (err) {
      setError(err.message)
    }
  }

  // Archiving hides a list (e.g. last term's subject) without deleting anything.
  const archiveList = async (archived) => {
    await updateCourse(course.id, { archived })
    showToast(archived ? `Archived "${course.name}"` : `Restored "${course.name}"`, archived ? () => updateCourse(course.id, { archived: false }) : null)
    if (archived) navigate('/tasks/inbox', { replace: true })
  }

  const saveRename = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await updateCourse(course.id, { name: renaming })
      setRenaming(null)
    } catch (err) {
      setError(err.message)
    }
  }

  if (!loaded) return <LoadingMochi />
  if (!isKnownList) return <Navigate to="/tasks" replace />

  const rowProps = {
    today,
    onToggleDone: (task) => updateTask(task.id, { isDone: !task.isDone }),
    onToggleImportant: (task) => updateTask(task.id, { important: !task.important }),
    onOpen: openTask,
  }
  const renderRows = (list) => list.map((task) => (
    <TaskRow key={task.id} task={task} listName={subjectName(task)} selected={task.id === selectedId} {...rowProps} />
  ))

  const railItem = (key, name, Icon) => {
    const count = openCount(liveTasks, key, today)
    return (
      <NavLink key={key} to={`/tasks/${key}`} className="tasks-rail__item">
        <Icon size={18} aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{name}</span>
        {count > 0 && <span className="tasks-rail__count">{count}</span>}
      </NavLink>
    )
  }

  return (
    <div className="tasks-page" data-details={selected ? true : undefined}>
      <nav className="tasks-rail" aria-label="Task lists">
        {[...SMART_LISTS, 'inbox'].map((key) => railItem(key, SMART[key].name, SMART[key].Icon))}
        <hr className="tasks-rail__divider" />
        {subjects.map((c) => railItem(subjectKey(c.id), c.name, ListTodo))}
        {newList === null ? (
          <button type="button" className="tasks-rail__item tasks-rail__new" onClick={() => setNewList('')}><Plus size={18} aria-hidden="true" /> New list</button>
        ) : (
          <form onSubmit={addList} className="tasks-rail__item">
            <Plus size={18} aria-hidden="true" />
            <input autoFocus className="tasks-rail__input" value={newList} onChange={(e) => setNewList(e.target.value)} onBlur={() => !newList.trim() && setNewList(null)} onKeyDown={(e) => e.key === 'Escape' && setNewList(null)} placeholder="List name" aria-label="New list name" />
          </form>
        )}
        {archivedLists.length > 0 && (
          <>
            <button type="button" className="tasks-rail__item tasks-rail__archived" onClick={() => setShowArchived((v) => !v)} aria-expanded={showArchived}>
              <Archive size={18} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-left">Archived</span>
              <span className="tasks-rail__count">{archivedLists.length}</span>
            </button>
            {showArchived && archivedLists.map((c) => (
              <NavLink key={c.id} to={`/tasks/${subjectKey(c.id)}`} className="tasks-rail__item tasks-rail__item--archived">
                <ListTodo size={18} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{c.name}</span>
              </NavLink>
            ))}
          </>
        )}
      </nav>

      <main className="tasks-main">
        <header className="tasks-main__header">
          {renaming !== null ? (
            <form onSubmit={saveRename} className="min-w-0 flex-1">
              <input autoFocus className="tasks-main__title tasks-main__title--input" value={renaming} onChange={(e) => setRenaming(e.target.value)} onBlur={saveRename} onKeyDown={(e) => e.key === 'Escape' && setRenaming(null)} aria-label="List name" />
            </form>
          ) : (
            <h1 className="tasks-main__title"><ListIcon size={26} aria-hidden="true" /> {listName}</h1>
          )}
          <button type="button" className="mochi-chip" aria-pressed={arranged} onClick={toggleArrange} title="Mochi orders tasks by how urgent they are, what kind of work they are and how much effort they need.">
            <ArrowUpDown size={14} aria-hidden="true" /> {arranged ? 'Mochi’s order' : 'Let Mochi arrange'}
          </button>
          {course && (
            <div className="relative">
              <button type="button" className="quiz-icon-btn" onClick={() => setListMenu((v) => !v)} aria-expanded={listMenu} aria-label="List options"><MoreHorizontal size={20} aria-hidden="true" /></button>
              {listMenu && (
                <div className="menu" role="menu" onMouseLeave={() => setListMenu(false)}>
                  <button type="button" role="menuitem" onClick={() => { setListMenu(false); setRenaming(course.name) }}>Rename list</button>
                  <button type="button" role="menuitem" onClick={() => { setListMenu(false); archiveList(!course.archived) }}>{course.archived ? 'Restore list' : 'Archive list'}</button>
                  <button type="button" role="menuitem" onClick={() => { setListMenu(false); setConfirmDelete(true) }}>Delete list</button>
                </div>
              )}
            </div>
          )}
        </header>
        {course?.archived && (
          <p className="tasks-archived-note">
            This list is archived, so its tasks are hidden from My Day and Planned.
            <button type="button" className="study-link" onClick={() => archiveList(false)}>Restore it</button>
          </p>
        )}
        {list === 'myday' && <p className="tasks-main__date">{new Date(now).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>}
        {error && <p role="alert" className="m-0 text-sm font-semibold" style={{ color: 'var(--mochi-danger)' }}>{error}</p>}

        <div className="tasks-main__scroll">
          {open.length === 0 && done.length === 0 && (
            <div className="tasks-empty">
              <ListIcon size={34} aria-hidden="true" />
              <p className="m-0 font-bold">{list === 'myday' ? 'Focus on your day' : list === 'exams' ? 'No exams yet' : 'No tasks here yet'}</p>
              <p className="m-0 text-sm">{list === 'myday' ? 'Tasks due today show up here. Add anything else you want to get done today.' : list === 'exams' ? 'Add an exam and Mochi will plan study sessions before it.' : 'Add a task below.'}</p>
            </div>
          )}

          {list === 'planned'
            ? plannedGroups(open, today).map((group) => (
              <section key={group.key} aria-label={group.label}>
                <h2 className="tasks-group">{group.label}</h2>
                <ul className="task-list">{renderRows(group.tasks)}</ul>
              </section>
            ))
            : <ul className="task-list">{renderRows(open)}</ul>}

          {done.length > 0 && (
            <>
              <button type="button" className="tasks-completed" onClick={() => setShowDone((v) => !v)} aria-expanded={showDone}>
                <ChevronDown size={16} aria-hidden="true" style={{ transform: showDone ? 'none' : 'rotate(-90deg)' }} /> Completed <span>{done.length}</span>
              </button>
              {showDone && <ul className="task-list">{renderRows(done)}</ul>}
            </>
          )}
        </div>

        <form onSubmit={addTask} className="tasks-add">
          <Plus size={20} aria-hidden="true" />
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={list === 'exams' ? 'Add an exam' : 'Add a task'} aria-label={list === 'exams' ? 'Add an exam' : 'Add a task'} autoComplete="off" />
        </form>
      </main>

      {selected && (
        <TaskDetails key={selected.id} task={selected} courses={subjects} studySets={studySets} today={today} onClose={closeTask} />
      )}

      {confirmDelete && course && (
        <ConfirmModal
          title={`Delete "${course.name}"?`}
          message="Its tasks move to Tasks. Notebooks, classes and study decks keep their content but lose this subject."
          confirmLabel="Delete list"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => { setConfirmDelete(false); await deleteCourse(course.id); navigate('/tasks/inbox', { replace: true }) }}
        />
      )}
    </div>
  )
}
