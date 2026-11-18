import { marked } from 'marked'
import katex from 'katex'

marked.use({ gfm: true, breaks: false })

// Private-use characters mark where rendered math goes back in after marked runs.
const SLOT_OPEN = ''
const SLOT_CLOSE = ''
const SLOT_PATTERN = new RegExp(`${SLOT_OPEN}MATH(\\d+)${SLOT_CLOSE}`, 'g')

// Escape bare | inside table cells so markdown doesn't split them as column separators.
// Targets | that appear within $...$ math or **...** bold spans on table rows.
const fixTablePipes = (markdown) =>
  markdown.split('\n').map((line) => {
    // Only process lines that look like table data rows (start/end with |, not separator lines)
    if (!line.trim().startsWith('|') || /^\|[\s|:-]+\|$/.test(line.trim())) return line
    return line.replace(/(\$[^$\n]*?\$|\*\*[^*\n]*?\*\*)/g, (match) =>
      match.replace(/(?<!\\)\|/g, '\\|')
    )
  }).join('\n')

export const parseMarkdownWithMath = (markdown) => {
  const slots = []
  const reserve = (tex, display) => {
    const idx = slots.length
    try {
      slots.push(katex.renderToString(tex.trim(), { displayMode: display, throwOnError: false }))
    } catch {
      slots.push(display ? `$$${tex}$$` : `$${tex}$`)
    }
    return `${SLOT_OPEN}MATH${idx}${SLOT_CLOSE}`
  }

  const result = fixTablePipes(markdown)
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => reserve(tex, true))
    .replace(/\$([^$\n]+?)\$/g, (_, tex) => reserve(tex, false))

  const html = marked.parse(result)
  return html.replace(SLOT_PATTERN, (_, i) => slots[+i])
}
