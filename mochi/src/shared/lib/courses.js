// "Courses" are what the app calls Subjects: one record per school subject (e.g. Biology)
// that notebooks, tasks, schedule classes, decks and study plans can point to via `courseId`.
// (The table isn't called `subjects` because that name already holds Notes folders/notebooks.)

export const COURSE_COLORS = [
  '#FF8FAB', '#C9B8F5', '#A8E6CF', '#FFD580', '#86B5FF',
  '#FFB085', '#D8B4FE', '#7EC8E3', '#F7A8A8', '#8CC8A0',
]

export const courseKey = (name) => (name ?? '').trim().toLocaleLowerCase()

export const nextCourseColor = (existingCount) => COURSE_COLORS[existingCount % COURSE_COLORS.length]

// Creates subjects from schedule class names and task categories, then links every
// unlinked schedule row, task, notebook and deck whose name matches a subject.
// Works on Dexie tables (inside db.version().upgrade or a db.transaction), so the same
// logic runs for the v8 upgrade and for restoring an older backup.
export const linkCoursesByName = async ({ courses, schedule, tasks, subjects, decks, deckGroups }) => {
  const existing = await courses.toArray()
  const byKey = new Map(existing.map((course) => [courseKey(course.name), course.id]))
  let count = existing.length

  const ensure = async (rawName) => {
    const name = (rawName ?? '').trim()
    const key = courseKey(name)
    if (!key || byKey.has(key)) return
    const id = await courses.add({ name, color: nextCourseColor(count++), archived: false, createdAt: Date.now() })
    byKey.set(key, id)
  }

  // Schedule names first, so a class's spelling wins over a task category's.
  for (const row of await schedule.toArray()) await ensure(row.subject)
  for (const task of await tasks.toArray()) await ensure(task.category)

  const idFor = (name) => byKey.get(courseKey(name)) ?? null
  const nameById = new Map((await courses.toArray()).map((course) => [course.id, course.name]))

  // Linked classes and tasks take the subject's exact spelling ("biology " → "Biology").
  await schedule.toCollection().modify((row) => {
    if (row.courseId != null) return
    row.courseId = idFor(row.subject)
    if (row.courseId != null) row.subject = nameById.get(row.courseId)
  })
  await tasks.toCollection().modify((task) => {
    if (task.courseId != null) return
    task.courseId = idFor(task.category)
    if (task.courseId != null) task.category = nameById.get(task.courseId)
  })

  // Notebooks are the subjects sitting directly inside a top-level folder.
  const allSubjects = await subjects.toArray()
  const folderIds = new Set(allSubjects.filter((s) => s.parentId == null).map((s) => s.id))
  await subjects.toCollection().modify((subject) => {
    if (subject.courseId == null) subject.courseId = folderIds.has(subject.parentId) ? idFor(subject.name) : null
  })

  const groupNames = new Map((await deckGroups.toArray()).map((group) => [group.id, group.name]))
  await decks.toCollection().modify((deck) => {
    if (deck.courseId == null) deck.courseId = idFor(groupNames.get(deck.groupId)) ?? idFor(deck.name)
  })
}
