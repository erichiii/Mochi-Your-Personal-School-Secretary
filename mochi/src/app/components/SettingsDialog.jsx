import { useEffect, useId, useState } from 'react'
import { Bell, DatabaseBackup, Moon, Tags, User, X } from 'lucide-react'
import useStore from '../store/useStore'
import BackupModal from './BackupModal'
import SubjectsManager from './SubjectsManager'
import useRemindersToggle from './useRemindersToggle'

// One place for everything that isn't schoolwork: your name, theme, reminders, backup, subjects.
function Settings({ onClose }) {
  const titleId = useId()
  const { userName, setUserName, theme, toggleTheme } = useStore()
  const { remindersOn, toggle: toggleReminders } = useRemindersToggle()
  const [name, setName] = useState(userName)
  const [panel, setPanel] = useState(null) // 'backup' | 'subjects'

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !panel) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, panel])

  if (panel === 'backup') return <BackupModal onClose={() => setPanel(null)} />
  if (panel === 'subjects') return <SubjectsManager onClose={() => setPanel(null)} />

  return (
    <div className="capture-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="settings">
        <header className="settings__header">
          <h2 id={titleId} className="mochi-page-title m-0 text-2xl">Settings</h2>
          <button type="button" className="quiz-icon-btn" onClick={onClose} aria-label="Close settings"><X size={18} aria-hidden="true" /></button>
        </header>

        <label className="settings__row">
          <User size={18} aria-hidden="true" />
          <span className="flex-1">Your name</span>
          <input
            className="mochi-field settings__input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name.trim() !== userName && setUserName(name)}
            placeholder="So Mochi can greet you"
            autoComplete="nickname"
            maxLength={40}
          />
        </label>
        <button type="button" className="settings__row" onClick={toggleTheme} role="switch" aria-checked={theme === 'dark'}>
          <Moon size={18} aria-hidden="true" />
          <span className="flex-1 text-left">Dark mode</span>
          <span className="settings__switch" aria-hidden="true" />
        </button>
        <button type="button" className="settings__row" onClick={toggleReminders} role="switch" aria-checked={remindersOn}>
          <Bell size={18} aria-hidden="true" />
          <span className="flex-1 text-left">Reminders<span className="settings__hint">While Mochi is open</span></span>
          <span className="settings__switch" aria-hidden="true" />
        </button>
        <button type="button" className="settings__row" onClick={() => setPanel('subjects')}>
          <Tags size={18} aria-hidden="true" />
          <span className="flex-1 text-left">Subjects<span className="settings__hint">Rename, merge or remove</span></span>
        </button>
        <button type="button" className="settings__row" onClick={() => setPanel('backup')}>
          <DatabaseBackup size={18} aria-hidden="true" />
          <span className="flex-1 text-left">Backup &amp; restore<span className="settings__hint">Your data stays on this device</span></span>
        </button>
      </div>
    </div>
  )
}

export default function SettingsDialog() {
  const settingsOpen = useStore((s) => s.settingsOpen)
  const closeSettings = useStore((s) => s.closeSettings)
  return settingsOpen ? <Settings onClose={closeSettings} /> : null
}
