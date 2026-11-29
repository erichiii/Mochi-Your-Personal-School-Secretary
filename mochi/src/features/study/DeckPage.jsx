import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronLeft, Layers, ListChecks, MoreHorizontal } from 'lucide-react'
import useStore from '../../app/store/useStore'
import ConfirmModal from '../../shared/components/ConfirmModal'
import { exportCards } from '../../shared/lib/cardTransfer'

const download = (name, text) => {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  URL.revokeObjectURL(url)
}

// One deck: its title, the two ways to study it, and its topics. Nothing else.
export default function DeckPage({ setId, data }) {
  const navigate = useNavigate()
  const { courses, updateStudySet, deleteStudySet } = useStore()
  const [menu, setMenu] = useState(false)
  const [renaming, setRenaming] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const { studySet, cards, questions, dueCards, weak } = data

  const saveRename = async (e) => {
    e?.preventDefault()
    if (renaming?.trim()) await updateStudySet(setId, { title: renaming.trim() })
    setRenaming(null)
  }

  const cardsLine = !cards.length ? 'No cards yet' : dueCards.length ? `${dueCards.length} to review` : 'All caught up'
  const quizLine = questions.length ? `${questions.length} question${questions.length === 1 ? '' : 's'}` : 'No quiz yet'

  return (
    <main className="mochi-page">
      <div className="mochi-page__inner study-inner">
        <Link to="/study" className="study-back"><ChevronLeft size={18} aria-hidden="true" /> Study</Link>

        <header className="deck-header">
          {renaming !== null ? (
            <form onSubmit={saveRename} className="min-w-0 flex-1">
              <input autoFocus className="deck-header__input" value={renaming} onChange={(e) => setRenaming(e.target.value)} onBlur={saveRename} onKeyDown={(e) => e.key === 'Escape' && setRenaming(null)} aria-label="Deck name" />
            </form>
          ) : (
            <h1 className="mochi-page-title deck-header__title">{studySet.title}</h1>
          )}
          <div className="relative">
            <button type="button" className="quiz-icon-btn" onClick={() => setMenu((v) => !v)} aria-expanded={menu} aria-label="Deck options"><MoreHorizontal size={20} aria-hidden="true" /></button>
            {menu && (
              <div className="menu" role="menu" onMouseLeave={() => setMenu(false)}>
                <button type="button" role="menuitem" onClick={() => { setMenu(false); setRenaming(studySet.title) }}>Rename</button>
                {cards.length > 0 && <button type="button" role="menuitem" onClick={() => { setMenu(false); download(`${studySet.title}.txt`, exportCards(cards)) }}>Export cards for Anki or Quizlet</button>}
                <button type="button" role="menuitem" onClick={() => { setMenu(false); setConfirmDelete(true) }}>Delete deck</button>
              </div>
            )}
          </div>
        </header>
        <label className="deck-subject">
          <span className="sr-only">Subject</span>
          <select value={studySet.courseId ?? ''} onChange={(e) => updateStudySet(setId, { courseId: e.target.value ? Number(e.target.value) : null })}>
            <option value="">No subject</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>

        <div className="deck-actions">
          <Link to={`/study/${setId}/cards`} className="deck-action">
            <Layers size={24} aria-hidden="true" />
            <span className="deck-action__title">Flashcards</span>
            <span className="deck-action__meta">{cardsLine}</span>
          </Link>
          <Link to={`/study/${setId}/quiz`} className="deck-action">
            <ListChecks size={24} aria-hidden="true" />
            <span className="deck-action__title">Quiz</span>
            <span className="deck-action__meta">{quizLine}</span>
          </Link>
        </div>

        {studySet.topics.length > 0 && (
          <section aria-labelledby="topics-title">
            <h2 id="topics-title" className="study-section-title">Topics</h2>
            <ul className="study-list">
              {studySet.topics.map((topic) => (
                <li key={topic.name} className="topic-row">
                  <span className="min-w-0 flex-1">
                    <span className="study-row__title">{topic.name}</span>
                    {topic.summary && <span className="study-row__meta">{topic.summary}</span>}
                  </span>
                  {weak.includes(topic.name) && <span className="topic-row__flag">Needs practice</span>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {confirmDelete && (
        <ConfirmModal
          title={`Delete "${studySet.title}"?`}
          message={`Its ${cards.length} cards, ${questions.length} questions and your progress will be deleted. Your notes aren’t touched.`}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => { setConfirmDelete(false); await deleteStudySet(setId); navigate('/study', { replace: true }) }}
        />
      )}
    </main>
  )
}
