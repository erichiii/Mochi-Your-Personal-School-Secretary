import { db, mergeNotesAndStudy } from './db'
import { linkCoursesByName } from './courses'
import { migrateDecksToSets } from './studySets'

// A backup is one JSON file: every IndexedDB table plus Mochi's localStorage settings
// (your name, sticky notes, theme, Pomodoro, last open notebook).
const BACKUP_FORMAT = 'mochi-backup'
const BACKUP_FORMAT_VERSION = 1
const isMochiStorageKey = (key) => key.startsWith('mochi_') || key.startsWith('mochi.')

const readMochiStorage = () => {
  const values = {}
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i)
      if (key && isMochiStorageKey(key)) values[key] = window.localStorage.getItem(key)
    }
  } catch {
    // Storage unavailable: the backup still has all IndexedDB data.
  }
  return values
}

export const createBackup = async () => {
  const tables = {}
  await db.transaction('r', db.tables, async () => {
    for (const table of db.tables) tables[table.name] = await table.toArray()
  })
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    dbVersion: db.verno,
    exportedAt: new Date().toISOString(),
    tables,
    localStorage: readMochiStorage(),
  }
}

const todayStamp = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const downloadBackup = async () => {
  const backup = await createBackup()
  const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `mochi-backup-${todayStamp()}.json`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  const counts = Object.fromEntries(Object.entries(backup.tables).map(([name, rows]) => [name, rows.length]))
  return counts
}

// Reads and checks a backup file without changing anything. Throws a readable error if it isn't one.
export const readBackupFile = async (file) => {
  let backup
  try {
    backup = JSON.parse(await file.text())
  } catch {
    throw new Error('That file isn\'t a Mochi backup (it isn\'t valid JSON).')
  }
  if (backup?.format !== BACKUP_FORMAT || typeof backup.tables !== 'object' || backup.tables === null) {
    throw new Error('That file isn\'t a Mochi backup.')
  }
  if (backup.formatVersion > BACKUP_FORMAT_VERSION || backup.dbVersion > db.verno) {
    throw new Error('This backup comes from a newer version of Mochi. Update the app, then try again.')
  }
  const known = new Set(db.tables.map((t) => t.name))
  const unknown = Object.keys(backup.tables).filter((name) => !known.has(name))
  if (unknown.length) throw new Error(`This backup has data Mochi doesn't recognise (${unknown.join(', ')}).`)
  for (const [name, rows] of Object.entries(backup.tables)) {
    if (!Array.isArray(rows)) throw new Error(`The "${name}" data in this backup is damaged.`)
  }
  return backup
}

// Replaces ALL current data with the backup. All-or-nothing: if any table fails, nothing changes.
export const restoreBackup = async (backup) => {
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) {
      await table.clear()
      const rows = backup.tables[table.name]
      if (rows?.length) await table.bulkAdd(rows)
    }
    // Backups from before Subjects existed get the same linking the v8 upgrade does.
    if ((backup.dbVersion ?? 0) < 8) {
      await linkCoursesByName({
        courses: db.courses, schedule: db.schedule, tasks: db.tasks,
        subjects: db.subjects, decks: db.decks, deckGroups: db.deckGroups,
      })
    }
    // Backups from before the Review tab: decks become study sets.
    if ((backup.dbVersion ?? 0) < 10) {
      await migrateDecksToSets({ decks: db.decks, flashcards: db.flashcards, studySets: db.studySets })
    }
    // Backups from before Notes and Study merged: every study set gets its module.
    if ((backup.dbVersion ?? 0) < 12) {
      await mergeNotesAndStudy({ notes: db.notes, studySets: db.studySets, subjects: db.subjects })
    }
  })
  try {
    Object.keys(readMochiStorage()).forEach((key) => window.localStorage.removeItem(key))
    Object.entries(backup.localStorage ?? {}).forEach(([key, value]) => {
      if (isMochiStorageKey(key) && typeof value === 'string') window.localStorage.setItem(key, value)
    })
  } catch {
    // Settings couldn't be restored; the main data already is.
  }
}

export const summarizeBackup = (backup) => {
  const count = (name) => backup.tables[name]?.length ?? 0
  return `${count('courses')} subjects, ${count('studySets')} study sets, ${count('notes')} notes, ${count('tasks')} tasks, ${count('flashcards')} flashcards, ${count('schedule')} classes`
}
