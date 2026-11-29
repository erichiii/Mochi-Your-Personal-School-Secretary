import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { DatabaseBackup, Download, TriangleAlert, Upload, X } from 'lucide-react'
import { downloadBackup, readBackupFile, restoreBackup, summarizeBackup } from '../../shared/lib/backup'

const buttonStyle = {
  border: '2px solid var(--mochi-border)',
  background: 'var(--mochi-cream)',
  color: 'var(--mochi-text)',
}

export default function BackupModal({ onClose }) {
  const [status, setStatus] = useState(null) // { tone: 'ok' | 'error', text }
  const [busy, setBusy] = useState(false)
  const [pendingBackup, setPendingBackup] = useState(null) // { backup, fileName }
  const fileRef = useRef(null)

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape' && !busy) onClose() }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [busy, onClose])

  const handleExport = async () => {
    setBusy(true); setStatus(null)
    try {
      await downloadBackup()
      setStatus({ tone: 'ok', text: 'Backup downloaded. Keep it somewhere safe, like a cloud drive.' })
    } catch (e) {
      setStatus({ tone: 'error', text: `Couldn't create the backup: ${e.message}` })
    } finally {
      setBusy(false)
    }
  }

  const handleFile = async (file) => {
    if (!file) return
    setStatus(null)
    try {
      setPendingBackup({ backup: await readBackupFile(file), fileName: file.name })
    } catch (e) {
      setStatus({ tone: 'error', text: e.message })
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  const handleRestore = async () => {
    setBusy(true)
    try {
      await restoreBackup(pendingBackup.backup)
      // Reload so every page reads the restored data fresh.
      window.location.assign('/dashboard')
    } catch (e) {
      setBusy(false)
      setPendingBackup(null)
      setStatus({ tone: 'error', text: `Restore failed, and nothing was changed: ${e.message}` })
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center fade-in"
      style={{ background: 'rgba(0,0,0,0.45)' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose() }}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="backup-title" className="mochi-panel flex flex-col gap-4 p-6" style={{ width: 'min(420px, calc(100vw - 32px))' }}>
        <div className="flex items-start gap-3">
          <DatabaseBackup size={26} style={{ color: 'var(--mochi-pink-dark)', flexShrink: 0 }} />
          <div className="min-w-0 flex-1">
            <h2 id="backup-title" className="mochi-page-title m-0 text-xl">Backup &amp; restore</h2>
            <p className="mt-1 mb-0 text-xs" style={{ color: 'var(--mochi-text-soft)' }}>
              Mochi saves everything in this browser only. If you clear your browser data or switch computers, it's gone, so download a backup now and then.
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" style={{ color: 'var(--mochi-text-soft)' }}><X size={18} /></button>
        </div>

        {pendingBackup ? (
          <div className="flex flex-col gap-3 rounded-2xl p-4" style={{ background: 'color-mix(in srgb, var(--mochi-danger) 7%, transparent)', border: '2px solid color-mix(in srgb, var(--mochi-danger) 27%, transparent)' }}>
            <div className="flex items-start gap-2">
              <TriangleAlert size={18} style={{ color: 'var(--mochi-danger)', flexShrink: 0, marginTop: 2 }} />
              <p className="m-0 text-xs" style={{ color: 'var(--mochi-text)' }}>
                <strong>Restoring replaces everything currently in Mochi</strong> with <em>{pendingBackup.fileName}</em> ({summarizeBackup(pendingBackup.backup)}). Download a backup of your current data first if you might want it.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPendingBackup(null)} disabled={busy} className="rounded-xl px-3 py-1.5 text-xs font-semibold" style={buttonStyle}>Cancel</button>
              <button type="button" onClick={handleRestore} disabled={busy} className="rounded-xl px-3 py-1.5 text-xs font-semibold" style={{ background: 'color-mix(in srgb, var(--mochi-danger) 9%, transparent)', color: 'var(--mochi-danger)', border: '1.5px solid color-mix(in srgb, var(--mochi-danger) 27%, transparent)' }}>
                {busy ? 'Restoring…' : 'Replace my data'}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={handleExport} disabled={busy} className="flex items-center justify-center gap-2 rounded-2xl px-3 py-3 text-sm font-bold" style={buttonStyle}>
              <Download size={18} /> {busy ? 'Saving…' : 'Download backup'}
            </button>
            <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="flex items-center justify-center gap-2 rounded-2xl px-3 py-3 text-sm font-bold" style={buttonStyle}>
              <Upload size={18} /> Restore…
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => handleFile(e.target.files?.[0])} />
          </div>
        )}

        {status && (
          <p role="status" className="m-0 text-xs font-semibold" style={{ color: status.tone === 'error' ? 'var(--mochi-danger)' : 'var(--mochi-mint-dark)' }}>{status.text}</p>
        )}
      </div>
    </div>,
    document.body,
  )
}
