import { useMemo } from 'react'
import useStore from '../../app/store/useStore'
import { setMastery, topicStats, weakTopics } from '../../shared/lib/mastery'
import { isDue } from '../../shared/lib/srs'

// Everything one study set's screens need, derived from the store.
export default function useStudySet(setId) {
  const { studySets, flashcards, quizQuestions, attempts, courses } = useStore()
  return useMemo(() => {
    const studySet = studySets.find((s) => s.id === setId) ?? null
    if (!studySet) return { studySet: null }
    const cards = flashcards.filter((c) => c.setId === setId)
    const questions = quizQuestions.filter((q) => q.setId === setId)
    const setAttempts = attempts.filter((a) => a.setId === setId)
    const topicNames = studySet.topics.map((t) => t.name)
    const stats = topicStats(topicNames, setAttempts)
    return {
      studySet,
      course: courses.find((c) => c.id === studySet.courseId) ?? null,
      cards,
      questions,
      attempts: setAttempts,
      topicNames,
      stats,
      statsByTopic: new Map(stats.map((s) => [s.topic, s])),
      weak: weakTopics(stats),
      mastery: setMastery(stats),
      dueCards: cards.filter((c) => isDue(c)),
    }
  }, [studySets, flashcards, quizQuestions, attempts, courses, setId])
}
