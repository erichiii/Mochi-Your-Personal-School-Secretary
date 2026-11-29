import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Bell, BellOff, BookOpenCheck, CalendarDays, CheckSquare, DatabaseBackup, GraduationCap, House, Menu, Moon, NotebookText, Plus, StickyNote, Sun } from 'lucide-react'
import useStore from '../store/useStore'
import { readLastWorkspacePath } from '../../features/notes/notesPaths'
import BackupModal from './BackupModal'
import useRemindersToggle from './useRemindersToggle'

const TABS = [
  { to: '/dashboard', label: 'Today', Icon: House },
  { to: '/review', label: 'Review', Icon: BookOpenCheck },
  { to: '/todo', label: 'To-do', Icon: CheckSquare },
]

const MORE = [
  { to: '/notes', label: 'Notes', Icon: NotebookText },
  { to: '/exams', label: 'Exams', Icon: GraduationCap },
  { to: '/schedule', label: 'Schedule', Icon: CalendarDays },
]

// Phones (≤760px): a bottom tab bar instead of the sidebar. Today, Review and To-do are
// one tap away, + opens quick capture, and More holds everything else.
export default function MobileNav() {
  const { pathname } = useLocation()
  const [moreOpen, setMoreOpen] = useState(false)
  const [backupOpen, setBackupOpen] = useState(false)
  const theme = useStore((s) => s.theme)
  const toggleTheme = useStore((s) => s.toggleTheme)
  const createStickyNote = useStore((s) => s.createStickyNote)
  const openCapture = useStore((s) => s.openCapture)
  const { remindersOn, toggle: toggleReminders } = useRemindersToggle()

  const isActive = (to) => pathname === to || pathname.startsWith(`${to}/`)
  const moreActive = MORE.some((item) => isActive(item.to))

  useEffect(() => {
    if (!moreOpen) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setMoreOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [moreOpen])

  const tab = ({ to, label, Icon }) => (
    <Link key={to} to={to} className="mobile-nav__tab" aria-current={isActive(to) ? 'page' : undefined}>
      <Icon size={22} aria-hidden="true" />
      <span>{label}</span>
    </Link>
  )

  const sheetAction = (onClick, Icon, label) => (
    <button type="button" className="mobile-sheet__item" onClick={() => { setMoreOpen(false); onClick() }}>
      <Icon size={20} aria-hidden="true" /> {label}
    </button>
  )

  return (
    <>
      <nav className="mobile-nav" aria-label="Main navigation">
        {tab(TABS[0])}
        {tab(TABS[1])}
        <button type="button" className="mobile-nav__add" onClick={openCapture} aria-label="Quick add">
          <Plus size={26} aria-hidden="true" />
        </button>
        {tab(TABS[2])}
        <button type="button" className="mobile-nav__tab" aria-expanded={moreOpen} aria-current={moreActive ? 'page' : undefined} onClick={() => setMoreOpen(true)}>
          <Menu size={22} aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>

      {moreOpen && (
        <div className="mobile-sheet-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setMoreOpen(false) }}>
          <div className="mobile-sheet" role="dialog" aria-modal="true" aria-label="More">
            {MORE.map(({ to, label, Icon }) => (
              <Link key={to} to={to === '/notes' ? readLastWorkspacePath() || to : to} className="mobile-sheet__item" aria-current={isActive(to) ? 'page' : undefined} onClick={() => setMoreOpen(false)}>
                <Icon size={20} aria-hidden="true" /> {label}
              </Link>
            ))}
            <hr className="mobile-sheet__divider" />
            {sheetAction(createStickyNote, StickyNote, 'New sticky note')}
            {sheetAction(() => setBackupOpen(true), DatabaseBackup, 'Backup & restore')}
            {sheetAction(toggleReminders, remindersOn ? BellOff : Bell, remindersOn ? 'Turn reminders off' : 'Turn reminders on')}
            {sheetAction(toggleTheme, theme === 'dark' ? Sun : Moon, theme === 'dark' ? 'Light mode' : 'Dark mode')}
          </div>
        </div>
      )}
      {backupOpen && <BackupModal onClose={() => setBackupOpen(false)} />}
    </>
  )
}
