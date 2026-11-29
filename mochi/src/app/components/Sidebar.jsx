import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Bell, BellOff, BookOpenCheck, CalendarDays, CheckSquare, ChevronLeft, ChevronRight, DatabaseBackup, GraduationCap, House, Moon, NotebookText, Plus, StickyNote, Sun } from 'lucide-react'
import useStore from '../store/useStore'
import mochiLogo from '../../assets/mascots/mochi-logo.png'
import { readLastWorkspacePath } from '../../features/notes/notesPaths'
import BackupModal from './BackupModal'
import useRemindersToggle from './useRemindersToggle'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

const NAV = [
  { to: '/dashboard', label: 'Dashboard', Icon: House },
  { to: '/notes', label: 'Notes', Icon: NotebookText },
  { to: '/review', label: 'Review', Icon: BookOpenCheck },
  { to: '/exams', label: 'Exams', Icon: GraduationCap },
  { to: '/todo', label: 'To-do', Icon: CheckSquare },
  { to: '/schedule', label: 'Schedule', Icon: CalendarDays },
]

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false)
  const [backupOpen, setBackupOpen] = useState(false)
  const theme = useStore((s) => s.theme)
  const toggleTheme = useStore((s) => s.toggleTheme)
  const createStickyNote = useStore((s) => s.createStickyNote)
  const openCapture = useStore((s) => s.openCapture)
  const { remindersOn, toggle: toggleReminders } = useRemindersToggle()
  const { pathname } = useLocation()
  const isSectionActive = (to) => pathname === to || pathname.startsWith(`${to}/`)
  // Notes reopens the notebook you were last in; "Back to notes" clears it.
  const linkTarget = (to) => (to === '/notes' ? readLastWorkspacePath() || to : to)

  const itemStyle = (isActive) => ({
    background: isActive ? 'var(--mochi-cream)' : 'transparent',
    border: isActive ? '2px solid var(--mochi-border)' : '2px solid transparent',
    color: isActive ? 'var(--mochi-pink-dark)' : 'var(--mochi-surface)',
    boxShadow: isActive ? '2px 2px 0 rgba(224, 33, 137, 0.18)' : 'none',
  })

  return (
    <aside
      className="mochi-sidebar flex flex-col h-full flex-shrink-0"
      style={{
        width: collapsed ? '72px' : 'clamp(200px, 19vw, 244px)',
        background: 'var(--mochi-pink-mid)',
        transition: 'width var(--dur-base) var(--ease-spring)',
        overflow: 'visible',
        position: 'relative',
        zIndex: 10,
      }}
    >
      <div className="flex items-center flex-shrink-0" style={{ minHeight: '92px', padding: collapsed ? '14px 0' : '14px 20px', justifyContent: collapsed ? 'center' : 'flex-start' }}>
        <img src={mochiLogo} alt="Mochi mascot" style={{ width: collapsed ? '42px' : '58px', height: collapsed ? '42px' : '58px', objectFit: 'contain', imageRendering: 'pixelated', flexShrink: 0 }} />
        {!collapsed && <span className="sidebar-label" style={{ marginLeft: '12px', color: 'var(--mochi-surface)', fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '28px', lineHeight: 1 }}>MOCHI</span>}
      </div>

      <button
        type="button"
        onClick={() => setCollapsed((value) => !value)}
        className="flex items-center justify-center"
        style={{ position: 'absolute', top: '50%', right: '-18px', width: '36px', height: '72px', transform: 'translateY(-50%)', background: 'var(--mochi-pink-mid)', border: 'none', borderRadius: '0 18px 18px 0', color: 'var(--mochi-surface)', boxShadow: 'none' }}
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? <ChevronRight size={16} strokeWidth={2.5} /> : <ChevronLeft size={16} strokeWidth={2.5} />}
      </button>

      <nav className="flex flex-col gap-1.5 px-3 pt-3 flex-1 overflow-y-auto overflow-x-hidden" aria-label="Main navigation">
        {NAV.map(({ to, label, Icon }) => {
          const isActive = isSectionActive(to)
          return (
            <Link key={to} to={linkTarget(to)} title={collapsed ? label : undefined} aria-current={isActive ? 'page' : undefined}>
              <div className="sidebar-btn flex items-center gap-3 rounded-full text-base font-bold" data-active={isActive || undefined} style={{ padding: collapsed ? '10px 0' : '10px 18px', justifyContent: collapsed ? 'center' : 'flex-start', ...itemStyle(isActive) }}>
                <Icon size={24} strokeWidth={2.3} className="flex-shrink-0" />
                {!collapsed && <span className="sidebar-label truncate">{label}</span>}
              </div>
            </Link>
          )
        })}
      </nav>

      <div className="flex flex-col gap-2 px-3 pb-6 pt-4 flex-shrink-0" style={{ borderTop: '2px solid rgba(255, 255, 255, 0.62)' }}>
        <button onClick={openCapture} title="Quick add (Ctrl K)" className="sidebar-btn flex items-center gap-3 rounded-full text-base font-bold" style={{ padding: collapsed ? '10px 0' : '10px 18px', justifyContent: collapsed ? 'center' : 'flex-start', color: 'var(--mochi-surface)' }}>
          <Plus size={24} strokeWidth={2.3} className="flex-shrink-0" />
          {!collapsed && <span className="sidebar-label flex-1 text-left">Quick add</span>}
          {!collapsed && <kbd className="sidebar-kbd">{isMac ? '⌘' : 'Ctrl'}&nbsp;K</kbd>}
        </button>
        <button onClick={createStickyNote} title="New sticky note" className="sidebar-btn flex items-center gap-3 rounded-full text-base font-bold" style={{ padding: collapsed ? '10px 0' : '10px 18px', justifyContent: collapsed ? 'center' : 'flex-start', color: 'var(--mochi-surface)' }}>
          <StickyNote size={24} strokeWidth={2.3} className="flex-shrink-0" />
          {!collapsed && <span className="sidebar-label">Sticky Note</span>}
        </button>
        <button onClick={() => setBackupOpen(true)} title="Backup & restore" className="sidebar-btn flex items-center gap-3 rounded-full text-base font-bold" style={{ padding: collapsed ? '10px 0' : '10px 18px', justifyContent: collapsed ? 'center' : 'flex-start', color: 'var(--mochi-surface)' }}>
          <DatabaseBackup size={24} strokeWidth={2.3} className="flex-shrink-0" />
          {!collapsed && <span className="sidebar-label">Backup</span>}
        </button>
        <button onClick={toggleReminders} title={remindersOn ? 'Turn reminders off' : 'Remind me about tasks and study sessions'} aria-pressed={remindersOn} className="sidebar-btn flex items-center gap-3 rounded-full text-base font-bold" style={{ padding: collapsed ? '10px 0' : '10px 18px', justifyContent: collapsed ? 'center' : 'flex-start', color: 'var(--mochi-surface)' }}>
          {remindersOn ? <Bell size={24} strokeWidth={2.3} /> : <BellOff size={24} strokeWidth={2.3} />}
          {!collapsed && <span className="sidebar-label">{remindersOn ? 'Reminders on' : 'Reminders off'}</span>}
        </button>
        <button onClick={toggleTheme} title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} className="sidebar-btn flex items-center gap-3 rounded-full text-base font-bold" style={{ padding: collapsed ? '10px 0' : '10px 18px', justifyContent: collapsed ? 'center' : 'flex-start', color: 'var(--mochi-surface)' }}>
          {theme === 'dark' ? <Sun size={24} strokeWidth={2.3} /> : <Moon size={24} strokeWidth={2.3} />}
          {!collapsed && <span className="sidebar-label">Theme</span>}
        </button>
      </div>
      {backupOpen && <BackupModal onClose={() => setBackupOpen(false)} />}
    </aside>
  )
}
