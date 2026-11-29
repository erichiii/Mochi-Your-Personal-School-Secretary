import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { BookOpenCheck, CheckSquare, ChevronLeft, ChevronRight, House, NotebookText, Plus, Settings } from 'lucide-react'
import useStore from '../store/useStore'
import mochiLogo from '../../assets/mascots/mochi-logo.png'
import { readLastWorkspacePath } from '../../features/notes/notesPaths'

const NAV = [
  { to: '/today', label: 'Today', Icon: House },
  { to: '/notes', label: 'Notes', Icon: NotebookText },
  { to: '/study', label: 'Study', Icon: BookOpenCheck },
  { to: '/tasks', label: 'Tasks', Icon: CheckSquare },
]

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false)
  const openCapture = useStore((s) => s.openCapture)
  const openSettings = useStore((s) => s.openSettings)
  const { pathname } = useLocation()
  const isSectionActive = (to) => pathname === to || pathname.startsWith(`${to}/`)
  // Notes reopens the notebook you were last in; "Back to notes" clears it.
  const linkTarget = (to) => (to === '/notes' ? readLastWorkspacePath() || to : to)
  const pad = collapsed ? '10px 0' : '10px 18px'
  const justify = collapsed ? 'center' : 'flex-start'

  return (
    <aside className="mochi-sidebar" data-collapsed={collapsed || undefined}>
      <div className="mochi-sidebar__brand">
        <img src={mochiLogo} alt="" width="58" height="58" />
        {!collapsed && <span>MOCHI</span>}
      </div>

      <button
        type="button"
        onClick={() => setCollapsed((value) => !value)}
        className="mochi-sidebar__collapse"
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? <ChevronRight size={16} strokeWidth={2.5} /> : <ChevronLeft size={16} strokeWidth={2.5} />}
      </button>

      <nav className="mochi-sidebar__nav" aria-label="Main navigation">
        {NAV.map(({ to, label, Icon }) => (
          <Link key={to} to={linkTarget(to)} title={collapsed ? label : undefined} aria-current={isSectionActive(to) ? 'page' : undefined} className="sidebar-btn" style={{ padding: pad, justifyContent: justify }}>
            <Icon size={24} strokeWidth={2.3} aria-hidden="true" />
            {!collapsed && <span className="truncate">{label}</span>}
          </Link>
        ))}
      </nav>

      <div className="mochi-sidebar__footer">
        <button type="button" onClick={openCapture} title={`Add (${isMac ? '⌘' : 'Ctrl'} K)`} className="sidebar-btn" style={{ padding: pad, justifyContent: justify }}>
          <Plus size={24} strokeWidth={2.3} aria-hidden="true" />
          {!collapsed && <span className="flex-1 text-left">Add</span>}
          {!collapsed && <kbd className="sidebar-kbd">{isMac ? '⌘' : 'Ctrl'}&nbsp;K</kbd>}
        </button>
        <button type="button" onClick={openSettings} title="Settings" className="sidebar-btn" style={{ padding: pad, justifyContent: justify }}>
          <Settings size={24} strokeWidth={2.3} aria-hidden="true" />
          {!collapsed && <span>Settings</span>}
        </button>
      </div>
    </aside>
  )
}
