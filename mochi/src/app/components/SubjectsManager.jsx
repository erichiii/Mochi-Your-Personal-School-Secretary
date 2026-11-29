import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { GitMerge, Pencil, Plus, Shapes, Trash2, X } from 'lucide-react'
import useStore from '../store/useStore'
import ConfirmModal from '../../shared/components/ConfirmModal'
import { COURSE_COLORS } from '../../shared/lib/courses'

const fieldStyle = { background: 'var(--mochi-surface)', border: '1.5px solid var(--mochi-border)', color: 'var(--mochi-text)', borderRadius: '10px', padding: '6px 10px', fontSize: '13px', outline: 'none' }

// Subjects are created automatically from classes and task categories; this dialog is for tidying them up.
export default function SubjectsManager({ onClose }) {
  const { courses, subjects, loadCourses, loadSubjects, createCourse, updateCourse, mergeCourses, deleteCourse, setNotebookCourse } = useStore()
  const [newName, setNewName] = useState('')
  const [editing, setEditing] = useState(null) // { id, name }
  const [merging, setMerging] = useState(null) // { from, intoId }
  const [confirm, setConfirm] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => { loadCourses(); loadSubjects() }, [loadCourses, loadSubjects])
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !confirm) onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [confirm, onClose])

  const notebooks = useMemo(() => {
    const folderIds = new Set(subjects.filter((s) => s.parentId == null).map((s) => s.id))
    return subjects.filter((s) => folderIds.has(s.parentId)).sort((a, b) => a.name.localeCompare(b.name))
  }, [subjects])
  const unlinked = notebooks.filter((nb) => nb.courseId == null)

  const run = async (action) => { setError(''); try { await action() } catch (e) { setError(e.message) } }

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center fade-in" style={{ background: 'rgba(0,0,0,0.45)' }} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-labelledby="subjects-title" className="mochi-panel flex max-h-[85vh] flex-col gap-4 p-6" style={{ width: 'min(560px, calc(100vw - 32px))' }}>
        <div className="flex items-start gap-3">
          <Shapes size={24} style={{ color: 'var(--mochi-pink-dark)', flexShrink: 0 }} />
          <div className="min-w-0 flex-1">
            <h2 id="subjects-title" className="mochi-page-title m-0 text-xl">Subjects</h2>
            <p className="m-0 mt-1 text-xs" style={{ color: 'var(--mochi-text-soft)' }}>Made automatically from your classes and task categories. Link notebooks so study sets pick the right subject.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" style={{ color: 'var(--mochi-text-soft)' }}><X size={18} /></button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); run(async () => { await createCourse(newName); setNewName('') }) }} className="flex gap-2">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Add a subject" aria-label="New subject name" style={{ ...fieldStyle, flex: 1 }} />
          <button type="submit" disabled={!newName.trim()} className="flex items-center gap-1 rounded-xl px-3 text-sm font-bold" style={{ background: 'var(--mochi-pink-dark)', color: 'var(--mochi-surface)', opacity: newName.trim() ? 1 : 0.5 }}><Plus size={15} />Add</button>
        </form>
        {error && <p role="alert" className="m-0 text-xs font-semibold" style={{ color: 'var(--mochi-danger)' }}>{error}</p>}

        <ul className="m-0 flex list-none flex-col gap-2 overflow-y-auto p-0">
          {courses.length === 0 && <li className="text-sm" style={{ color: 'var(--mochi-text-muted)' }}>No subjects yet.</li>}
          {courses.map((course) => {
            const linked = notebooks.filter((nb) => nb.courseId === course.id)
            return (
              <li key={course.id} className="flex flex-col gap-2 rounded-xl p-3" style={{ background: 'var(--mochi-hover)', borderLeft: `6px solid ${course.color}` }}>
                {editing?.id === course.id ? (
                  <form onSubmit={(e) => { e.preventDefault(); run(async () => { await updateCourse(course.id, { name: editing.name }); setEditing(null) }) }} className="flex flex-col gap-2">
                    <input autoFocus value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} aria-label="Subject name" style={fieldStyle} />
                    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Subject color">
                      {COURSE_COLORS.map((color) => (
                        <button key={color} type="button" onClick={() => run(() => updateCourse(course.id, { color }))} aria-label={`Color ${color}`} aria-pressed={course.color === color}
                          className="h-5 w-5 rounded-full" style={{ background: color, outline: course.color === color ? '2px solid var(--mochi-text)' : 'none', outlineOffset: 2 }} />
                      ))}
                      <span className="flex-1" />
                      <button type="button" onClick={() => setEditing(null)} className="px-2 text-xs font-semibold" style={{ color: 'var(--mochi-text-soft)' }}>Cancel</button>
                      <button type="submit" className="rounded-lg px-3 py-1 text-xs font-bold" style={{ background: 'var(--mochi-pink-dark)', color: 'var(--mochi-surface)' }}>Save</button>
                    </div>
                  </form>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm font-bold">{course.name}</span>
                    <button type="button" onClick={() => setEditing({ id: course.id, name: course.name })} aria-label={`Rename ${course.name}`} title="Rename / color" className="p-1" style={{ color: 'var(--mochi-text-muted)' }}><Pencil size={14} /></button>
                    {courses.length > 1 && <button type="button" onClick={() => setMerging({ from: course, intoId: courses.find((c) => c.id !== course.id).id })} aria-label={`Merge ${course.name}`} title="Merge into another subject" className="p-1" style={{ color: 'var(--mochi-text-muted)' }}><GitMerge size={14} /></button>}
                    <button type="button" aria-label={`Delete ${course.name}`} title="Delete" className="p-1" style={{ color: 'var(--mochi-text-muted)' }}
                      onClick={() => setConfirm({ title: `Delete "${course.name}"?`, message: 'Nothing else is deleted. Tasks lose this subject; notebooks, classes and study sets are just unlinked.', onConfirm: () => { setConfirm(null); run(() => deleteCourse(course.id)) } })}><Trash2 size={14} /></button>
                  </div>
                )}

                {merging?.from.id === course.id && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold">Merge into</span>
                    <select value={merging.intoId} onChange={(e) => setMerging({ ...merging, intoId: Number(e.target.value) })} style={fieldStyle} aria-label="Merge into subject">
                      {courses.filter((c) => c.id !== course.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <button type="button" onClick={() => setMerging(null)} className="px-1 font-semibold" style={{ color: 'var(--mochi-text-soft)' }}>Cancel</button>
                    <button type="button" className="rounded-lg px-2 py-1 font-bold" style={{ background: 'var(--mochi-pink-dark)', color: 'var(--mochi-surface)' }}
                      onClick={() => {
                        const into = courses.find((c) => c.id === merging.intoId)
                        setConfirm({ title: `Merge "${course.name}" into "${into.name}"?`, message: `Everything linked to "${course.name}" moves to "${into.name}", and its tasks and classes are renamed to match.`, confirmLabel: 'Merge',
                          onConfirm: () => { setConfirm(null); setMerging(null); run(() => mergeCourses(course.id, into.id)) } })
                      }}>Merge…</button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  {linked.map((nb) => (
                    <span key={nb.id} className="flex items-center gap-1 rounded-full py-0.5 pl-2.5 pr-1 text-xs font-semibold" style={{ background: 'var(--mochi-surface)', border: '1px solid var(--mochi-border)' }}>
                      {nb.name}
                      <button type="button" onClick={() => run(() => setNotebookCourse(nb.id, null))} aria-label={`Unlink ${nb.name}`} style={{ color: 'var(--mochi-text-muted)' }}><X size={12} /></button>
                    </span>
                  ))}
                  {unlinked.length > 0 && (
                    <select value="" onChange={(e) => e.target.value && run(() => setNotebookCourse(Number(e.target.value), course.id))} aria-label={`Link a notebook to ${course.name}`}
                      className="rounded-full px-2 py-0.5 text-xs" style={{ background: 'transparent', border: '1px dashed var(--mochi-border)', color: 'var(--mochi-text-soft)' }}>
                      <option value="">+ notebook</option>
                      {unlinked.map((nb) => <option key={nb.id} value={nb.id}>{nb.name}</option>)}
                    </select>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </div>
      {confirm && <ConfirmModal {...confirm} onCancel={() => setConfirm(null)} />}
    </div>,
    document.body,
  )
}
