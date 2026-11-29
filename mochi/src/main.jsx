import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import 'katex/dist/katex.min.css'
import App from './app/App.jsx'

// Offline support and reminders. Only in production builds: in development the service worker
// would cache Vite's live-reloading files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    await navigator.serviceWorker.register('/sw.js')
    // After an update, make sure this build's files are all cached for offline use.
    const registration = await navigator.serviceWorker.ready
    registration.active?.postMessage('refresh-cache')
  })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
