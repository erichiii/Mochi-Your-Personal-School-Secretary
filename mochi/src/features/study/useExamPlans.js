import { useEffect, useMemo, useState } from 'react'
import useStore from '../../app/store/useStore'
import { topicStats } from '../../shared/lib/mastery'
import { dayKey, planExam, startOfDay } from '../../shared/lib/studyPlanner'

// Upcoming exams (tasks marked as exams) with their study plans, soonest first.
// Each plan: { exam, studySet, sessions: [{ …session, done }], sessionsLeft }
export default function useExamPlans() {
  const {
    tasks, studySets, attempts, scheduleItems, scheduleSections,
    loadTasks, loadReviewData, loadSchedule, loadScheduleSections,
  } = useStore()
  const [loaded, setLoaded] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let cancelled = false
    Promise.all([loadTasks(), loadReviewData(), loadSchedule(), loadScheduleSections()])
      .then(() => { if (!cancelled) setLoaded(true) })
    // Roll the plan over at midnight if the page stays open.
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => { cancelled = true; window.clearInterval(timer) }
  }, [loadTasks, loadReviewData, loadSchedule, loadScheduleSections])

  const today = startOfDay(now)

  const plans = useMemo(() => {
    const activeTerm = scheduleSections.find((s) => s.isActive)
    const classesByDay = {}
    for (const item of scheduleItems) {
      if (activeTerm && item.sectionId !== activeTerm.id) continue
      ;(classesByDay[item.day] ??= []).push(item)
    }

    return tasks
      .filter((t) => t.isExam && !t.isDone && Number.isFinite(t.deadline) && startOfDay(t.deadline) >= today)
      .sort((a, b) => a.deadline - b.deadline)
      .map((exam) => {
        const studySet = studySets.find((s) => s.id === exam.setId) ?? null
        const stats = studySet
          ? topicStats(studySet.topics.map((t) => t.name), attempts.filter((a) => a.setId === studySet.id))
          : []
        const done = new Set(exam.studyDone ?? [])
        const sessions = planExam({ exam, topicStats: stats, classesByDay, today })
          .map((s) => ({ ...s, done: done.has(s.key) }))
        return { exam, studySet, sessions, sessionsLeft: sessions.filter((s) => !s.done).length }
      })
  }, [tasks, studySets, attempts, scheduleItems, scheduleSections, today])

  const todaySessions = useMemo(() => {
    const todayKey = dayKey(today)
    return plans.flatMap((plan) => plan.sessions
      .filter((s) => s.key === todayKey)
      .map((session) => ({ ...plan, session })))
  }, [plans, today])

  return { loaded, plans, todaySessions, today }
}
