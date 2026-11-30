// Plain text of a module (its detailed notes and resources), for prompts.
export const textFromHtml = (html = '') => html
  .replace(/<\/(p|h[1-6]|li|tr)>/g, '\n')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&amp;/g, '&')
  .replace(/[ \t]+/g, ' ')
  .replace(/\n\s*/g, '\n')
  .trim()

export const moduleText = (note) => [
  textFromHtml(note.noteVariants?.long ?? note.content ?? ''),
  ...(note.resources ?? []).map((r) => r.text || ''),
].filter(Boolean).join('\n\n').trim()

export const materialFallback = '(No material was given. Use standard, widely taught knowledge of the goal’s subject.)'

// Removes anything that could run code from HTML that Gemini wrote, before it is shown.
export function safeHtml(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.querySelectorAll('script, style, iframe, object, embed, form, link, meta, base').forEach((el) => el.remove())
  doc.body.querySelectorAll('*').forEach((el) => {
    for (const { name, value } of [...el.attributes]) {
      const lower = name.toLowerCase()
      if (lower.startsWith('on') || ((lower === 'href' || lower === 'src') && /^\s*(javascript|data|vbscript):/i.test(value))) el.removeAttribute(name)
    }
  })
  doc.body.querySelectorAll('a').forEach((a) => { a.target = '_blank'; a.rel = 'noreferrer' })
  return doc.body.innerHTML
}
