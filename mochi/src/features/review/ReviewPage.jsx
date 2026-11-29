import { Navigate, useParams } from 'react-router-dom'
import ReviewHome from './ReviewHome'
import NewStudySet from './NewStudySet'
import StudySetPage from './StudySetPage'

// /review                      → all study sets, today's cards, weak spots
// /review/new                  → make a study set from notes or a PDF
// /review/:setId/:tab?         → one set: overview | cards | quiz | map
export default function ReviewPage() {
  const { setId, tab = 'overview' } = useParams()
  if (setId == null) return <ReviewHome />
  if (setId === 'new') return <NewStudySet />
  const id = Number(setId)
  if (!Number.isInteger(id) || id <= 0) return <Navigate to="/review" replace />
  return <StudySetPage key={id} setId={id} tab={tab} />
}
