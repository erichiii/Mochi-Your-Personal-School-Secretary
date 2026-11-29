import mochiLoading from '../../assets/mascots/mochi-loading.png'

// Shown while a page or its data loads. It fades in after a short delay (see .mochi-loading),
// so fast loads never flash it.
export default function LoadingMochi({ label = 'Loading…' }) {
  return (
    <div className="mochi-loading" role="status" aria-live="polite">
      <img src={mochiLoading} alt="" width="96" height="96" />
      <span>{label}</span>
    </div>
  )
}
