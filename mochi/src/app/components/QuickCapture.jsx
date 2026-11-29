import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, BookOpenCheck, CalendarDays, CheckSquare, FilePlus2, House, Layers, ListPlus, NotebookText, Plus, StickyNote, Sun } from 'lucide-react'
import useStore from '../store/useStore'
import { notebookFromPath, parseQuickCard } from '../../shared/lib/capture'
import { dayKey } from '../../shared/lib/studyPlanner'
import { readLastWorkspacePath, findNotebookId, notesPath } from '../../features/notes/notesPaths'

const PLACES = [
  { label: 'Today', to: '/today', Icon: House },
  { label: 'Week', to: '/today/week', Icon: CalendarDays },
  { label: 'Notes', to: '/notes', Icon: NotebookText },
  { label: 'Study', to: '/study', Icon: BookOpenCheck },
  { label: 'New deck', to: '/study/new', Icon: Plus },
  { label: 'Tasks', to: '/tasks', Icon: CheckSquare },
]

// Ctrl/⌘ K (or the + button on phones): type once, then add it as a task, a note, a sticky
// note or a flashcard, or jump to a page.
function CaptureDialog({ onClose }) {
  const navigate = useNavigate()
  const listId = useId()
  const inputRef = useRef(null)
  const { notes, subjects, studySets, loadNotes, loadSubjects, loadStudySets, createTask, discardTask, createNote, createStickyNote, addCardsToSet, showToast } = useStore()
  const [text, setText] = useState('')
  const [active, setActive] = useState(0)

  useEffect(() => { loadNotes(); loadSubjects(); loadStudySets() }, [loadNotes, loadSubjects, loadStudySets])
  useEffect(() => { inputRef.current?.focus() }, [])

  const trimmed = text.trim()
  const card = parseQuickCard(trimmed)
  const latestSet = studySets[0] ?? null // sorted by last update
  const notebookId = notebookFromPath(readLastWorkspacePath()) ?? (notes[0] ? findNotebookId(subjects, notes[0].subjectId) : null)

  const actions = useMemo(() => {
    const list = []
    if (trimmed) {
      if (card && latestSet) {
        list.push({ id: 'card', Icon: Layers, label: `Add flashcard to ${latestSet.title}`, hint: `${card.front} → ${card.back}`, run: async () => {
          await addCardsToSet(latestSet.id, [{ ...card, topic: latestSet.topics[0]?.name ?? 'General' }])
          showToast(`Added a card to ${latestSet.title}`)
        } })
      }
      list.push({ id: 'myday', Icon: Sun, label: 'Add to My Day', hint: trimmed, run: async () => {
        const id = await createTask({ title: trimmed, myDay: dayKey(Date.now()) })
        showToast(`Added "${trimmed}" to My Day`, () => discardTask(id))
      } })
      list.push({ id: 'task', Icon: ListPlus, label: 'Add to Tasks', hint: trimmed, run: async () => {
        const id = await createTask({ title: trimmed })
        showToast(`Added "${trimmed}" to Tasks`, () => discardTask(id))
      } })
      if (notebookId != null) {
        list.push({ id: 'note', Icon: FilePlus2, label: 'New note', hint: trimmed, run: async () => {
          const id = await createNote({ title: trimmed, subjectId: notebookId })
          navigate(notesPath(notebookId, id))
        } })
      }
    }
    if (trimmed) {
      list.push({ id: 'sticky', Icon: StickyNote, label: 'Sticky note', hint: trimmed, run: () => createStickyNote(trimmed) })
    }
    const query = trimmed.toLowerCase()
    for (const place of PLACES) {
      if (!query || place.label.toLowerCase().includes(query)) {
        list.push({ id: place.to, Icon: place.Icon, label: `Go to ${place.label}`, run: () => navigate(place.to) })
      }
    }
    return list
  }, [trimmed, card, latestSet, notebookId, addCardsToSet, createTask, discardTask, createNote, createStickyNote, navigate, showToast])

  const selected = Math.min(active, actions.length - 1)

  const run = async (action) => {
    onClose()
    await action.run()
  }

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); setActive((selected + 1) % actions.length) }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActive((selected - 1 + actions.length) % actions.length) }
    else if (event.key === 'Enter' && actions[selected]) { event.preventDefault(); run(actions[selected]) }
    else if (event.key === 'Escape') { event.preventDefault(); onClose() }
  }

  return (
    <div className="capture-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Quick capture"
        className="capture"
        initial={{ opacity: 0, y: -8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
      >
        <input
          ref={inputRef}
          className="capture__input"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={actions[selected] ? `${listId}-${selected}` : undefined}
          autoComplete="off"
          placeholder="Add a task, a note, or a card as “front :: back”…"
          value={text}
          onChange={(e) => { setText(e.target.value); setActive(0) }}
          onKeyDown={onKeyDown}
        />
        <ul id={listId} role="listbox" className="capture__list">
          {actions.map((action, i) => (
            <li
              key={action.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === selected}
              className="capture__option"
              onMouseMove={() => setActive(i)}
              onClick={() => run(action)}
            >
              <action.Icon size={18} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{action.label}</span>
                {action.hint && <span className="block truncate text-sm" style={{ color: 'var(--mochi-text-soft)' }}>{action.hint}</span>}
              </span>
              {i === selected && <ArrowRight size={16} aria-hidden="true" />}
            </li>
          ))}
        </ul>
        <p className="capture__footer">↑ ↓ to choose, Enter to do it, Esc to close</p>
      </motion.div>
    </div>
  )
}

export default function QuickCapture() {
  const captureOpen = useStore((s) => s.captureOpen)
  const openCapture = useStore((s) => s.openCapture)
  const closeCapture = useStore((s) => s.closeCapture)

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        openCapture()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openCapture])

  return captureOpen ? <CaptureDialog onClose={closeCapture} /> : null
}
