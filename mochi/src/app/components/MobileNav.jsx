import { Link, useLocation } from 'react-router-dom'
import { BookOpenCheck, CheckSquare, House, NotebookText, Plus } from 'lucide-react'
import useStore from '../store/useStore'
import { readLastWorkspacePath } from '../../features/notes/notesPaths'

// Phones (≤760px): the same four pages as the sidebar, with Add in the middle.
// Settings is the gear on Today.
export default function MobileNav() {
  const { pathname } = useLocation()
  const openCapture = useStore((s) => s.openCapture)
  const isActive = (to) => pathname === to || pathname.startsWith(`${to}/`)

  const tab = (to, label, Icon, target = to) => (
    <Link to={target} className="mobile-nav__tab" aria-current={isActive(to) ? 'page' : undefined}>
      <Icon size={22} aria-hidden="true" />
      <span>{label}</span>
    </Link>
  )

  return (
    <nav className="mobile-nav" aria-label="Main navigation">
      {tab('/today', 'Today', House)}
      {tab('/notes', 'Notes', NotebookText, readLastWorkspacePath() || '/notes')}
      <button type="button" className="mobile-nav__add" onClick={openCapture} aria-label="Add">
        <Plus size={26} aria-hidden="true" />
      </button>
      {tab('/study', 'Study', BookOpenCheck)}
      {tab('/tasks', 'Tasks', CheckSquare)}
    </nav>
  )
}
