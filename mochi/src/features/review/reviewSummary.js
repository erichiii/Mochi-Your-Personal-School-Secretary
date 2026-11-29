import { setMastery, topicStats, weakTopics } from '../../shared/lib/mastery'
import { isDue } from '../../shared/lib/srs'

// Per-set progress plus the totals shown on Review home and the dashboard.
export function summarizeStudySets({ studySets, flashcards, attempts, courses, quizQuestions = [] }) {
  const rows = studySets.map((studySet) => {
    const stats = topicStats(studySet.topics.map((t) => t.name), attempts.filter((a) => a.setId === studySet.id))
    return {
      studySet,
      course: courses.find((c) => c.id === studySet.courseId) ?? null,
      stats,
      mastery: setMastery(stats),
      weak: weakTopics(stats),
      due: flashcards.filter((c) => c.setId === studySet.id && isDue(c)).length,
      cardCount: flashcards.filter((c) => c.setId === studySet.id).length,
      questionCount: quizQuestions.filter((q) => q.setId === studySet.id).length,
    }
  })
  return {
    rows,
    totalDue: rows.reduce((sum, r) => sum + r.due, 0),
    weakest: rows.filter((r) => r.weak.length).sort((a, b) => b.weak.length - a.weak.length)[0] ?? null,
  }
}
