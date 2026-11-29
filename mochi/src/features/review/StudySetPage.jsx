import { useEffect, useState } from 'react'
import { Link, Navigate, NavLink, useNavigate } from 'react-router-dom'
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react'
import useStore from '../../app/store/useStore'
import ConfirmModal from '../../shared/components/ConfirmModal'
import LoadingMochi from '../../shared/components/LoadingMochi'
import useStudySet from './useStudySet'
import OverviewTab from './tabs/OverviewTab'
import CardsTab from './tabs/CardsTab'
import QuizTab from './tabs/QuizTab'
import MindMapTab from './tabs/MindMapTab'

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'cards', label: 'Flashcards' },
  { key: 'quiz', label: 'Quiz' },
  { key: 'map', label: 'Mind map' },
]

export default function StudySetPage({ setId, tab }) {
  const navigate = useNavigate()
  const { courses, loadReviewData, updateStudySet, deleteStudySet } = useStore()
  const [loaded, setLoaded] = useState(false)
  const [renaming, setRenaming] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const data = useStudySet(setId)

  useEffect(() => {
    let cancelled = false
    loadReviewData().then(() => { if (!cancelled) setLoaded(true) })
    return () => { cancelled = true }
  }, [loadReviewData])

  if (!loaded) return <LoadingMochi />
  if (!data.studySet) return <Navigate to="/review" replace />
  if (!TABS.some((t) => t.key === tab)) return <Navigate to={`/review/${setId}`} replace />

  const { studySet, course } = data
  const saveRename = async (e) => {
    e?.preventDefault()
    if (renaming?.trim()) await updateStudySet(setId, { title: renaming.trim() })
    setRenaming(null)
  }

  return (
    <div className="flex h-full flex-col overflow-hidden" style={{ background: 'var(--mochi-cream)' }}>
      <header className="flex flex-col gap-3 px-5 pt-5 sm:px-8" style={{ borderBottom: '2px solid var(--mochi-pink-mid)' }}>
        <Link to="/review" className="flex w-fit items-center gap-1.5 text-sm font-bold" style={{ color: 'var(--mochi-pink-dark)', textDecoration: 'none' }}><ArrowLeft size={16} /> Review</Link>
        <div className="flex flex-wrap items-center gap-3">
          {renaming !== null ? (
            <form onSubmit={saveRename} className="min-w-0 flex-1">
              <input autoFocus value={renaming} onChange={(e) => setRenaming(e.target.value)} onBlur={saveRename} onKeyDown={(e) => { if (e.key === 'Escape') setRenaming(null) }}
                aria-label="Study set name" className="w-full rounded-xl px-3 py-1 text-2xl font-bold outline-none" style={{ background: 'var(--mochi-surface)', border: '2px solid var(--mochi-border)', color: 'var(--mochi-text)' }} />
            </form>
          ) : (
            <h1 className="mochi-page-title m-0 min-w-0 flex-1 truncate text-2xl sm:text-3xl">{studySet.title}</h1>
          )}
          <select value={studySet.courseId ?? ''} onChange={(e) => updateStudySet(setId, { courseId: e.target.value ? Number(e.target.value) : null })} aria-label="Subject"
            className="rounded-lg px-2 py-1 text-sm font-semibold" style={{ background: 'var(--mochi-surface)', border: '1.5px solid var(--mochi-border)', color: 'var(--mochi-text)', borderLeft: course ? `6px solid ${course.color}` : undefined }}>
            <option value="">No subject</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button type="button" onClick={() => setRenaming(studySet.title)} aria-label="Rename study set" title="Rename" className="p-1.5" style={{ color: 'var(--mochi-text-muted)' }}><Pencil size={16} /></button>
          <button type="button" onClick={() => setConfirmDelete(true)} aria-label="Delete study set" title="Delete" className="p-1.5" style={{ color: 'var(--mochi-text-muted)' }}><Trash2 size={16} /></button>
        </div>
        <nav className="-mb-0.5 flex gap-1 overflow-x-auto" aria-label="Study tools">
          {TABS.map((t) => (
            <NavLink key={t.key} to={t.key === 'overview' ? `/review/${setId}` : `/review/${setId}/${t.key}`} end
              className="whitespace-nowrap rounded-t-xl px-4 py-2 text-sm font-bold"
              style={({ isActive }) => (isActive
                ? { background: 'var(--mochi-surface)', color: 'var(--mochi-pink-dark)', border: '2px solid var(--mochi-pink-mid)', borderBottomColor: 'var(--mochi-surface)', textDecoration: 'none' }
                : { color: 'var(--mochi-text-soft)', border: '2px solid transparent', textDecoration: 'none' })}>
              {t.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <div className="min-h-0 flex-1 overflow-hidden">
        {tab === 'overview' && <OverviewTab setId={setId} data={data} />}
        {tab === 'cards' && <CardsTab key={setId} setId={setId} data={data} />}
        {tab === 'quiz' && <QuizTab key={setId} setId={setId} data={data} />}
        {tab === 'map' && <MindMapTab key={setId} setId={setId} data={data} />}
      </div>

      {confirmDelete && (
        <ConfirmModal
          title={`Delete "${studySet.title}"?`}
          message={`Its ${data.cards.length} flashcards, ${data.questions.length} quiz questions and your progress will be permanently deleted. Your notes aren't touched.`}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => { setConfirmDelete(false); await deleteStudySet(setId); navigate('/review', { replace: true }) }}
        />
      )}
    </div>
  )
}
