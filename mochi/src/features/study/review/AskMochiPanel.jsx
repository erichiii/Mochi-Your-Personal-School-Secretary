import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Loader2, Trash2, X } from 'lucide-react'
import useStore from '../../../app/store/useStore'
import { aiAvailable, askMochi } from '../../../shared/lib/gemini'
import { parseMarkdownWithMath } from '../../../shared/lib/markdown'
import { findSession } from '../../../shared/lib/reviewPlan'
import { moduleText, safeHtml } from './reviewText'

const STARTERS = [
  'Explain this more simply',
  'Give me a real-life example',
  'Quiz me, one question at a time',
  'What should I focus on?',
]

const systemPrompt = (note, found) => {
  const material = found?.plan.sourceText?.slice(0, 40_000) ?? ''
  return `You are Mochi, a friendly tutor inside a student's study app. The student is studying the module "${note.title || 'Untitled'}"${found ? `, session ${found.index + 1} of their review for: ${found.plan.goal}` : ''}.
How to answer:
- Explain simply, as if to a smart beginner. Define technical terms when you use them. Give a short example when it helps.
- Keep answers short: a few sentences or bullets. Use Markdown.
- If asked to quiz them, ask one question at a time, wait for their answer, then say whether it's right and why.
- Base answers on the module below. If it doesn't cover the question, say so briefly and answer from general knowledge.

Module:
${moduleText(note).slice(0, 60_000)}
${material ? `\nReview material:\n${material}` : ''}`
}

// A chat beside the open module. Each module keeps its own conversation.
export default function AskMochiPanel({ note, onClose }) {
  const { subjects, saveChat } = useStore()
  const chat = note.chat ?? []
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(null)
  const [error, setError] = useState('')
  const listRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [chat.length, pending])

  const send = async (text) => {
    const message = text.trim()
    if (!message || pending) return
    setDraft('')
    setError('')
    setPending(message)
    try {
      const reply = await askMochi({ system: systemPrompt(note, findSession(subjects, note.id)), history: chat.slice(-30), message })
      await saveChat(note.id, [...chat, { role: 'user', text: message }, { role: 'model', text: reply }])
    } catch (e) {
      setError(e.message || 'Mochi couldn’t answer. Please try again.')
      setDraft(message)
    } finally {
      setPending(null)
      inputRef.current?.focus()
    }
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      send(draft)
    }
  }

  return (
    <aside className="ask-mochi" aria-label="Ask Mochi">
      <header className="ask-mochi__header">
        <h2>Ask Mochi</h2>
        {chat.length > 0 && !pending && (
          <button type="button" className="quiz-icon-btn" onClick={() => saveChat(note.id, [])} aria-label="Clear this chat" title="Clear this chat"><Trash2 size={16} aria-hidden="true" /></button>
        )}
        <button type="button" className="quiz-icon-btn" onClick={onClose} aria-label="Close Ask Mochi"><X size={18} aria-hidden="true" /></button>
      </header>

      <div ref={listRef} className="ask-mochi__messages" aria-live="polite">
        {chat.length === 0 && !pending && (
          <div className="ask-mochi__empty">
            <p>Stuck on something in <strong>{note.title || 'this module'}</strong>? Ask anything.</p>
            {aiAvailable && (
              <div className="ask-mochi__starters">
                {STARTERS.map((s) => <button key={s} type="button" className="mochi-chip" onClick={() => send(s)}>{s}</button>)}
              </div>
            )}
          </div>
        )}
        {chat.map((m, i) => (m.role === 'user'
          ? <p key={i} className="ask-mochi__msg ask-mochi__msg--user">{m.text}</p>
          // Gemini's Markdown, cleaned by safeHtml before it is shown.
          : <div key={i} className="ask-mochi__msg ask-mochi__msg--mochi" dangerouslySetInnerHTML={{ __html: safeHtml(parseMarkdownWithMath(m.text)) }} />))}
        {pending && (
          <>
            <p className="ask-mochi__msg ask-mochi__msg--user">{pending}</p>
            <p className="ask-mochi__thinking"><Loader2 size={14} className="animate-spin" aria-hidden="true" /> Mochi is thinking…</p>
          </>
        )}
      </div>

      {error && <p role="alert" className="ask-mochi__error">{error}</p>}
      <form className="ask-mochi__form" onSubmit={(e) => { e.preventDefault(); send(draft) }}>
        <textarea
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          rows={2}
          placeholder={aiAvailable ? 'Ask about this module' : 'Add a Gemini key to chat with Mochi'}
          aria-label="Ask Mochi a question"
          disabled={!aiAvailable}
        />
        <button type="submit" className="ask-mochi__send" disabled={!draft.trim() || Boolean(pending) || !aiAvailable} aria-label="Send">
          <ArrowUp size={18} aria-hidden="true" />
        </button>
      </form>
    </aside>
  )
}
