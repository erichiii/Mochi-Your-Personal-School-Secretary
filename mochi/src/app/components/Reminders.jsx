import { useEffect, useState } from 'react'
import useStore from '../store/useStore'
import useExamPlans from '../../features/study/useExamPlans'
import { upcomingReminders } from '../../shared/lib/reminders'
import { isDue } from '../../shared/lib/srs'

const SENT_KEY = 'mochi-notified' // not "mochi_…", so it isn't copied into backups
const REPLAN_MS = 30 * 60_000
const KEEP_MS = 3 * 24 * 60 * 60_000

const readSent = () => {
  try { return JSON.parse(localStorage.getItem(SENT_KEY) || '{}') } catch { return {} }
}

const markSent = (key) => {
  const now = Date.now()
  const kept = Object.fromEntries(Object.entries(readSent()).filter(([, at]) => now - at < KEEP_MS))
  localStorage.setItem(SENT_KEY, JSON.stringify({ ...kept, [key]: now }))
}

const send = async ({ key, title, body, url }) => {
  if (readSent()[key] || Notification.permission !== 'granted') return
  markSent(key)
  const options = { body, tag: key, icon: '/icons/icon-192.png', badge: '/icons/favicon-64.png', data: { url } }
  // Phones only allow notifications from the service worker; desktop browsers allow either.
  const registration = await navigator.serviceWorker?.getRegistration()
  if (registration) registration.showNotification(title, options)
  else new Notification(title, options)
}

// Schedules task, study-session and morning-summary notifications while Mochi is open.
function ReminderScheduler() {
  const tasks = useStore((s) => s.tasks)
  const flashcards = useStore((s) => s.flashcards)
  const { todaySessions } = useExamPlans()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), REPLAN_MS)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const dueCards = flashcards.filter((c) => isDue(c)).length
    const timers = upcomingReminders({ tasks, todaySessions, dueCards, now })
      .filter((r) => !readSent()[r.key])
      .map((r) => window.setTimeout(() => send(r), Math.max(0, r.at - Date.now())))
    return () => timers.forEach(window.clearTimeout)
  }, [tasks, flashcards, todaySessions, now])

  return null
}

export default function Reminders() {
  const remindersOn = useStore((s) => s.remindersOn)
  return remindersOn && typeof Notification !== 'undefined' ? <ReminderScheduler /> : null
}
