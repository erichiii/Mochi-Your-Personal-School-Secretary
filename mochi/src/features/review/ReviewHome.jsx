import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpenCheck, ChevronRight, Plus, Settings2, Target } from 'lucide-react'
import useStore from '../../app/store/useStore'
import SubjectsManager from '../../app/components/SubjectsManager'
import LoadingMochi from '../../shared/components/LoadingMochi'
import { summarizeStudySets } from './reviewSummary'
import { MasteryBar } from './components/StudyBits'
import { primaryButton, ghostButton } from './components/styles'

export default function ReviewHome() {
  const { studySets, flashcards, attempts, courses, loadReviewData } = useStore()
  const [loaded, setLoaded] = useState(false)
  const [subjectFilter, setSubjectFilter] = useState('all')
  const [managing, setManaging] = useState(false)

  useEffect(() => {
    let cancelled = false
    loadReviewData().then(() => { if (!cancelled) setLoaded(true) })
    return () => { cancelled = true }
  }, [loadReviewData])

  const { rows, totalDue, weakest } = useMemo(
    () => summarizeStudySets({ studySets, flashcards, attempts, courses }),
    [studySets, attempts, flashcards, courses],
  )

  const usedCourses = courses.filter((c) => rows.some((r) => r.studySet.courseId === c.id))
  const visible = rows.filter((r) => subjectFilter === 'all' || (subjectFilter === 'none' ? r.studySet.courseId == null : r.studySet.courseId === subjectFilter))

  if (!loaded) return <LoadingMochi />

  return (
    <main className="h-full overflow-y-auto px-5 py-6 sm:px-8 sm:py-8" style={{ background: 'var(--mochi-cream)' }}>
      <div className="mx-auto flex max-w-5xl flex-col gap-6">
        <header className="flex flex-wrap items-center gap-3">
          <BookOpenCheck size={34} style={{ color: 'var(--mochi-pink-dark)' }} />
          <h1 className="mochi-page-title m-0 flex-1 text-3xl sm:text-4xl">Review</h1>
          <button type="button" onClick={() => setManaging(true)} className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold" style={ghostButton}>
            <Settings2 size={16} /> Subjects
          </button>
          <Link to="/review/new" className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold" style={{ ...primaryButton, textDecoration: 'none' }}>
            <Plus size={16} /> New study set
          </Link>
        </header>

        {rows.length > 0 && (
          <section className="grid gap-3 sm:grid-cols-2" aria-label="Today">
            <div className="mochi-panel flex items-center gap-3 p-4">
              <BookOpenCheck size={26} style={{ color: 'var(--mochi-pink-dark)', flexShrink: 0 }} />
              <div className="min-w-0 flex-1">
                <p className="m-0 text-base font-bold">{totalDue ? `${totalDue} flashcard${totalDue === 1 ? '' : 's'} to study today` : 'No flashcards due today'}</p>
                <p className="m-0 text-xs" style={{ color: 'var(--mochi-text-soft)' }}>{totalDue ? 'Open a set below to start.' : 'Cards come back the day you need them.'}</p>
              </div>
            </div>
            <div className="mochi-panel flex items-center gap-3 p-4">
              <Target size={26} style={{ color: 'var(--mochi-danger)', flexShrink: 0 }} />
              <div className="min-w-0 flex-1">
                <p className="m-0 truncate text-base font-bold">{weakest ? `Weak spots in ${weakest.studySet.title}` : 'No weak spots found yet'}</p>
                <p className="m-0 truncate text-xs" style={{ color: 'var(--mochi-text-soft)' }}>{weakest ? weakest.weak.slice(0, 3).join(' · ') : 'Take a quiz and Mochi will spot what needs work.'}</p>
              </div>
              {weakest && <Link to={`/review/${weakest.studySet.id}/quiz?focus=weak`} className="whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold" style={{ ...primaryButton, textDecoration: 'none' }}>Practice</Link>}
            </div>
          </section>
        )}

        {usedCourses.length > 0 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by subject">
            {[{ id: 'all', name: 'All' }, ...usedCourses, ...(rows.some((r) => r.studySet.courseId == null) ? [{ id: 'none', name: 'No subject' }] : [])].map((c) => (
              <button key={c.id} type="button" onClick={() => setSubjectFilter(c.id)} aria-pressed={subjectFilter === c.id}
                className="flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold"
                style={subjectFilter === c.id ? { background: 'var(--mochi-pink-dark)', color: 'var(--mochi-surface)', border: '1.5px solid var(--mochi-pink-dark)' } : { background: 'var(--mochi-surface)', color: 'var(--mochi-text-soft)', border: '1.5px solid var(--mochi-border)' }}>
                {c.color && <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />}{c.name}
              </button>
            ))}
          </div>
        )}

        {rows.length === 0 ? (
          <div className="mochi-panel flex flex-col items-center gap-3 px-6 py-14 text-center">
            <BookOpenCheck size={40} style={{ color: 'var(--mochi-pink-dark)' }} />
            <p className="m-0 text-xl font-bold">Turn your notes into practice</p>
            <p className="m-0 max-w-md text-sm" style={{ color: 'var(--mochi-text-soft)' }}>
              Pick a notebook or upload a PDF. Mochi makes flashcards, a quiz and a mind map from it, then tracks which topics you need to work on.
            </p>
            <Link to="/review/new" className="mt-2 flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-bold" style={{ ...primaryButton, textDecoration: 'none' }}><Plus size={16} /> Create your first study set</Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {visible.map(({ studySet, course, stats, mastery, weak, due }) => (
              <Link key={studySet.id} to={`/review/${studySet.id}`} className="group flex flex-col gap-3 rounded-2xl p-5"
                style={{ background: 'var(--mochi-surface)', border: '2px solid var(--mochi-border)', color: 'inherit', textDecoration: 'none' }}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="m-0 truncate text-lg font-bold">{studySet.title}</p>
                    <p className="m-0 flex items-center gap-1.5 text-xs" style={{ color: 'var(--mochi-text-soft)' }}>
                      <span aria-hidden="true" className="inline-block h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ background: course?.color ?? 'var(--mochi-text-muted)' }} />
                      {course?.name ?? 'No subject'}, {studySet.topics.length} topic{studySet.topics.length === 1 ? '' : 's'}
                    </p>
                  </div>
                  <ChevronRight size={20} className="transition-transform group-hover:translate-x-1" style={{ color: 'var(--mochi-pink-dark)', flexShrink: 0 }} />
                </div>
                <MasteryBar stats={stats} />
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span style={{ color: 'var(--mochi-text-soft)' }}>{mastery.tested ? `${mastery.percent}% mastered` : 'Not tested yet'}</span>
                  <span className="flex-1" />
                  {weak.length > 0 && <span className="rounded-full px-2 py-0.5" style={{ background: 'color-mix(in srgb, var(--mochi-danger) 9%, transparent)', color: 'var(--mochi-danger)' }}>{weak.length} weak spot{weak.length === 1 ? '' : 's'}</span>}
                  {due > 0 && <span className="rounded-full px-2 py-0.5" style={{ background: 'var(--mochi-pink-dark)', color: 'var(--mochi-surface)' }}>{due} card{due === 1 ? '' : 's'} due</span>}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
      {managing && <SubjectsManager onClose={() => setManaging(false)} />}
    </main>
  )
}
