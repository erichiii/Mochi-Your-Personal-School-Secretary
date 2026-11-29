import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import useStore from '../../app/store/useStore'
import LoadingMochi from '../../shared/components/LoadingMochi'
import StudyHome from './StudyHome'
import NewStudySet from './NewStudySet'
import DeckPage from './DeckPage'
import FlashcardsView from './FlashcardsView'
import QuizView from './QuizView'
import useStudySet from './useStudySet'

// /study                  → upcoming exams and your decks
// /study/new              → make a deck from notes or a PDF
// /study/:setId           → one deck: Flashcards, Quiz, topics
// /study/:setId/cards     → study the flashcards
// /study/:setId/quiz      → take the quiz
export default function StudyPage() {
  const { setId, mode } = useParams()
  if (setId == null) return <StudyHome />
  if (setId === 'new') return <NewStudySet />
  const id = Number(setId)
  if (!Number.isInteger(id) || id <= 0) return <Navigate to="/study" replace />
  if (mode && mode !== 'cards' && mode !== 'quiz') return <Navigate to={`/study/${id}`} replace />
  return <Deck key={id} setId={id} mode={mode} />
}

function Deck({ setId, mode }) {
  const loadReviewData = useStore((s) => s.loadReviewData)
  const [loaded, setLoaded] = useState(false)
  const data = useStudySet(setId)

  useEffect(() => {
    let cancelled = false
    loadReviewData().then(() => { if (!cancelled) setLoaded(true) })
    return () => { cancelled = true }
  }, [loadReviewData])

  if (!loaded) return <LoadingMochi />
  if (!data.studySet) return <Navigate to="/study" replace />
  if (!mode) return <DeckPage setId={setId} data={data} />

  return (
    <main className="mochi-page">
      <div className="mochi-page__inner study-inner">
        <Link to={`/study/${setId}`} className="study-back"><ChevronLeft size={18} aria-hidden="true" /> {data.studySet.title}</Link>
        {mode === 'cards' ? <FlashcardsView setId={setId} data={data} /> : <QuizView setId={setId} data={data} />}
      </div>
    </main>
  )
}
