import { useEffect } from 'react'
import { X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import useStore from '../store/useStore'

const VISIBLE_MS = 6000

// Bottom-of-screen message: "Deleted 'Lab report'" with Undo, or a plain confirmation.
export default function Toast() {
  const toast = useStore((s) => s.toast)
  const dismissToast = useStore((s) => s.dismissToast)

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(dismissToast, VISIBLE_MS)
    return () => window.clearTimeout(timer)
  }, [toast, dismissToast])

  const undo = async () => {
    dismissToast()
    await toast.undo()
  }

  return (
    <div className="mochi-toast-region" role="status" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            className="mochi-toast"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="min-w-0 flex-1 truncate">{toast.message}</span>
            {toast.undo && <button type="button" onClick={undo} className="mochi-btn mochi-btn--secondary mochi-btn--sm">Undo</button>}
            <button type="button" onClick={dismissToast} className="mochi-toast__close" aria-label="Dismiss">
              <X size={16} aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
