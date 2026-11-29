import { useEffect, useId } from 'react'
import { Trash2 } from 'lucide-react'

// Asks before something is deleted. Escape or clicking outside cancels; Cancel has focus first
// so a stray Enter never deletes anything.
export default function ConfirmModal({ title, message, confirmLabel = 'Delete', onConfirm, onCancel }) {
  const titleId = useId()
  const messageId = useId()

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onCancel() }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [onCancel])

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 fade-in"
      style={{ background: 'rgba(0,0,0,0.45)', overscrollBehavior: 'contain' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel() }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={message ? messageId : undefined}
        className="flex w-full max-w-xs flex-col gap-4 rounded-2xl px-6 py-5"
        style={{ background: 'var(--mochi-surface)', border: '2px solid var(--mochi-border)', boxShadow: 'var(--shadow-soft)' }}
      >
        <div className="flex items-center gap-3">
          <div
            className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl"
            style={{ background: 'color-mix(in srgb, var(--mochi-danger) 13%, transparent)' }}
          >
            <Trash2 size={14} aria-hidden="true" style={{ color: 'var(--mochi-danger)' }} />
          </div>
          <div className="min-w-0">
            <p id={titleId} className="m-0 text-sm font-bold" style={{ color: 'var(--mochi-text)' }}>{title}</p>
            {message && (
              <p id={messageId} className="m-0 mt-0.5 text-xs" style={{ color: 'var(--mochi-text-soft)' }}>{message}</p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2">
          <button type="button" autoFocus onClick={onCancel} className="mochi-btn mochi-btn--secondary mochi-btn--sm">
            Cancel
          </button>
          <button type="button" onClick={onConfirm} className="mochi-btn mochi-btn--danger mochi-btn--sm">
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
