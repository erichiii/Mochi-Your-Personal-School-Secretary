import { useMemo, useState } from 'react'
import { ListChecks, Loader2, Plus, Sparkles } from 'lucide-react'
import useStore from '../../../app/store/useStore'
import { aiAvailable, generateStudyOutline, generateTopicCards, generateTopicQuiz } from '../../../shared/lib/gemini'
import FlashcardsView from '../FlashcardsView'
import QuizView from '../QuizView'
import StudyTodoPanel from '../StudyTodoPanel'
import useStudySet from '../useStudySet'
import { findSession } from '../../../shared/lib/reviewPlan'

const TODO_KEY = 'mochi_study_todo'
const readTodoOpen = () => { try { return localStorage.getItem(TODO_KEY) !== 'off' } catch { return true } }

const MIN_SOURCE = 80

// The Flashcards or Quiz tab of a module. Both use the module's study set, made on first use.
// `source` is the module's notes and resources as plain text, so new cards and questions always
// come from what the module holds now.
export default function ModuleStudyTab({ note, kind, source }) {
  const data = useStudySet(note.setId ?? null)
  const [todoOpen, setTodoOpen] = useState(readTodoOpen)
  const [writing, setWriting] = useState(false)
  const showTodo = (open) => {
    setTodoOpen(open)
    try { localStorage.setItem(TODO_KEY, open ? 'on' : 'off') } catch { /* only a preference */ }
  }

  // Generators read studySet.sourceText; point it at the module's current material.
  const liveData = useMemo(() => {
    if (!data.studySet) return data
    const sourceText = source.length >= MIN_SOURCE ? source : data.studySet.sourceText
    return { ...data, studySet: { ...data.studySet, sourceText } }
  }, [data, source])

  return (
    <div className="module-study" data-todo={todoOpen || undefined}>
      <div className="module-study__main">
        {!todoOpen && (
          <button type="button" className="module-study__todo-toggle mochi-btn mochi-btn--ghost mochi-btn--sm" onClick={() => showTodo(true)}>
            <ListChecks size={16} aria-hidden="true" /> To-do
          </button>
        )}
        {liveData.studySet ? (
          kind === 'cards'
            ? <FlashcardsView key={`${note.setId}-cards`} setId={note.setId} data={liveData} startEditing={writing} />
            : <QuizView key={`${note.setId}-quiz`} setId={note.setId} data={liveData} startEditing={writing} />
        ) : (
          <StartModuleSet note={note} kind={kind} source={source} onWrite={() => setWriting(true)} />
        )}
      </div>
      {todoOpen && <StudyTodoPanel courseId={liveData.studySet?.courseId ?? null} onClose={() => showTodo(false)} />}
    </div>
  )
}

// A module with no cards or quiz yet: Mochi finds the topics and writes the first batch.
function StartModuleSet({ note, kind, source, onWrite }) {
  const { ensureModuleSet, addCardsToSet, addQuestionsToSet, subjects } = useStore()
  // A review session's quiz is written in the style of what the student is reviewing for.
  const goal = findSession(subjects, note.id)?.plan.goal ?? ''
  const [count, setCount] = useState(kind === 'cards' ? 12 : 10)
  const [state, setState] = useState({ loading: false, error: '' })
  const canGenerate = aiAvailable && source.length >= MIN_SOURCE
  const isCards = kind === 'cards'

  const generate = async () => {
    setState({ loading: true, error: '' })
    try {
      const outline = await generateStudyOutline(source)
      const topicNames = outline.topics.map((t) => t.name)
      const made = isCards
        ? await generateTopicCards(source, topicNames, count)
        : await generateTopicQuiz(source, topicNames, count, [], goal)
      const setId = await ensureModuleSet(note.id, { topics: outline.topics, sourceText: source })
      if (isCards) await addCardsToSet(setId, made)
      else await addQuestionsToSet(setId, made)
    } catch (e) {
      setState({ loading: false, error: e.message })
    }
  }

  const writeMyOwn = async () => {
    onWrite()
    await ensureModuleSet(note.id, { sourceText: source })
  }

  const hint = !aiAvailable
    ? (isCards ? 'Add terms and definitions, or import them from Anki or Quizlet.' : 'Write multiple-choice questions to test yourself.')
    : canGenerate
      ? (isCards ? 'Mochi can turn this module’s notes and resources into flashcards.' : 'Mochi can write practice questions from this module’s notes and resources.')
      : 'Write some notes or add a resource first, and Mochi can make these for you.'

  return (
    <div className="module-empty">
      <p className="module-empty__title">{isCards ? 'No flashcards yet' : 'No quiz yet'}</p>
      <p className="module-empty__text">{hint}</p>
      <div className="module-empty__actions">
        {canGenerate && (
          <>
            <select className="mochi-field" value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label={isCards ? 'How many cards' : 'How many questions'} disabled={state.loading}>
              {(isCards ? [8, 12, 20, 30] : [5, 10, 15, 20]).map((n) => <option key={n} value={n}>{n} {isCards ? 'cards' : 'questions'}</option>)}
            </select>
            <button type="button" onClick={generate} disabled={state.loading} className="mochi-btn mochi-btn--primary">
              {state.loading
                ? <><Loader2 size={16} className="animate-spin" aria-hidden="true" /> {isCards ? 'Making cards…' : 'Writing questions…'}</>
                : <><Sparkles size={16} aria-hidden="true" /> {isCards ? 'Make flashcards' : 'Make a quiz'}</>}
            </button>
          </>
        )}
        <button type="button" onClick={writeMyOwn} disabled={state.loading} className={`mochi-btn ${canGenerate ? 'mochi-btn--ghost' : 'mochi-btn--primary'}`}>
          <Plus size={16} aria-hidden="true" /> {isCards ? 'Add cards myself' : 'Write questions myself'}
        </button>
      </div>
      {state.error && <p role="alert" className="module-empty__error">{state.error}</p>}
    </div>
  )
}
