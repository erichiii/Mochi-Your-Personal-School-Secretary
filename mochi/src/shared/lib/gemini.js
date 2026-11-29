import { GoogleGenerativeAI } from '@google/generative-ai'

const getModel = () => {
  const key = import.meta.env.VITE_GEMINI_KEY
  if (!key) throw new Error('Add VITE_GEMINI_KEY to your .env file')
  return new GoogleGenerativeAI(key).getGenerativeModel({ model: 'gemini-2.5-flash' })
}

const parseJSON = (raw) => {
  const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
  return JSON.parse(cleaned)
}

const guardOnline = () => {
  if (!navigator.onLine) throw new Error('offline')
}

const wrapError = (e) => {
  console.error('[Mochi Gemini error]', e)

  if (e.message === 'offline') throw new Error("You're offline. AI features need internet.")

  const msg = e.message ?? ''
  const status = e.status

  const is429 =
    status === 429 ||
    msg.includes('429') ||
    msg.toLowerCase().includes('quota') ||
    msg.toLowerCase().includes('rate limit') ||
    msg.toLowerCase().includes('resource_exhausted')
  if (is429) throw new Error('Rate limit reached. Wait about a minute, then try again. (Free tier: 15 req/min)')

  const is503 =
    status === 503 ||
    msg.includes('503') ||
    msg.toLowerCase().includes('high demand') ||
    msg.toLowerCase().includes('overloaded') ||
    msg.toLowerCase().includes('service unavailable')
  if (is503) throw new Error('Gemini is under high demand right now. Wait a moment and try again.')

  const isAuthError =
    (msg.includes('API_KEY') || msg.includes('API key')) &&
    !msg.toLowerCase().includes('payload')
  if (isAuthError) throw new Error('Invalid API key. Check VITE_GEMINI_KEY in your .env file.')

  // Surface Gemini's own message — it's usually descriptive enough
  if (msg && msg !== 'Failed to fetch') throw new Error(msg)

  throw new Error('AI generation failed. Check the browser console for details.')
}

// ── Note generation ───────────────────────────────────────────
const NOTE_PROMPTS = {
  short: (text, extra) => `You are Mochi, a warm and helpful student secretary.
Respond in clean Markdown. No preamble. Start directly with content.
${extra}
Create SHORT-FORM STUDY NOTES from the cleaned lesson content.

Style:
- concise, skimmable, and useful for quick review
- H2 headings for major topics and bullets for key ideas
- bold key terms, short definitions, formulas/dates/figures, and only important examples
- finish with a ## Quick Recap section

Rules:
- Keep actual lesson concepts, definitions, formulas, dates, examples, processes, and explanations.
- Do not include learning objectives, module instructions, copyright or publisher text, grading rubrics unrelated to an assessment, table of contents, document navigation, repeated headers/footers, references, bibliography, citations, source lists, or URLs.
- Do not invent facts or add filler.

Cleaned lesson content:
${text}

IMPORTANT: Output clean Markdown only. Start with your first heading - no greeting or preamble.`,

  long: (text, extra) => `You are Mochi, a warm and helpful student secretary.
Respond in clean Markdown. No preamble. Start directly with content.
${extra}
Create LONG-FORM STUDY NOTES from the cleaned lesson content for a student who wants to understand and teach the lesson out loud.

Include:
- clear H2 headings for major topics
- every important key term with a simple definition followed by a deeper explanation
- examples, comparisons between confusing terms, and step-by-step processes where useful
- cause-and-effect relationships, formulas, dates, names, theories, and figures when important
- brief **In simple terms** and **Example** callouts only when they aid understanding

Rules:
- Keep actual lesson concepts, definitions, formulas, dates, examples, processes, and explanations.
- Do not include learning objectives, module instructions, copyright or publisher text, grading rubrics unrelated to an assessment, table of contents, document navigation, repeated headers/footers, references, bibliography, citations, source lists, or URLs.
- Do not invent facts or add fluff.

Cleaned lesson content:
${text}

IMPORTANT: Keep the tone clear, warm, academic, and easy to read aloud. Output clean Markdown only. Start with your first heading - no greeting or preamble.`,

  primer: (text, extra) => `You are Mochi, a warm and helpful student secretary.
Respond in clean Markdown. No preamble. No greeting. No "Here is your primer:". Start directly with the content.
${extra}
Create a comprehensive PRIMER from the cleaned lesson content. Do not include objectives, references, bibliography, URLs, copyright, or administrative content.
A primer is a structured overview containing:
- The main topic and its summary
- Key concepts and important definitions
- Related topics

Document:
${text}

IMPORTANT: Output clean Markdown only. Start with your first heading — no greeting, no preamble. In markdown tables, escape any pipe character used as mathematical notation with a backslash (write d\\|n, not d|n).`,

  reviewer: (text, extra) => `You are Mochi, a warm and helpful student secretary.
Respond in clean Markdown. No preamble. No greeting. Start directly with content.
${extra}
Create a REVIEWER from the cleaned lesson content for exam preparation. Do not include objectives, references, bibliography, URLs, copyright, or administrative content.
Include:
1. **Key Facts & Definitions** — a table with Term | Definition | Notes
2. **Important Formulas / Dates / Figures** — bullet list
3. **Likely Exam Questions** — 5 questions with short answers
4. **Common Mistakes** — a "watch out for" bullet list
5. **Quick Summary** — 3 sentences max

Document:
${text}

IMPORTANT: Output clean Markdown only. Start with your first heading — no greeting, no preamble. In markdown tables, escape any pipe character used as mathematical notation with a backslash (write d\\|n, not d|n).`,

  test: (text, extra) => `You are Mochi, a warm and helpful student secretary.
Respond in clean Markdown. No preamble. No greeting. Start directly with content.
${extra}
Create a practice test from the cleaned lesson content. Do not include objectives, references, bibliography, URLs, copyright, or administrative content.
Include a balanced mix of multiple-choice, short-answer, and application questions.
Place an answer key after a horizontal rule at the end. Keep questions specific and study-ready.

Document:
${text}

IMPORTANT: Output clean Markdown only. Start with your first heading â€” no greeting, no preamble.`,

  general: (text, extra) => `You are Mochi, a warm and helpful student secretary.
Respond in clean Markdown. No preamble. No greeting. Start directly with content.
${extra}
Create well-organized GENERAL NOTES from cleaned lesson content only.
Use clear H2 headings for major sections, bullet points for details,
and bold for key terms. Include all important information.
Do not skip or summarize — capture everything relevant.

Document:
${text}

IMPORTANT: Output clean Markdown only. Start with your first heading — no greeting, no preamble. In markdown tables, escape any pipe character used as mathematical notation with a backslash (write d\\|n, not d|n).`,
}

const normaliseStudyExtraction = (value) => ({
  studyContent: typeof value?.studyContent === 'string' ? value.studyContent.trim() : '',
  resources: Array.isArray(value?.resources) ? value.resources
    .filter((resource) => resource && typeof resource === 'object')
    .map((resource) => ({
      title: String(resource.title ?? '').trim(),
      author: String(resource.author ?? '').trim(),
      year: String(resource.year ?? '').trim(),
      url: String(resource.url ?? '').trim(),
      type: String(resource.type ?? 'other').trim() || 'other',
      rawText: String(resource.rawText ?? '').trim(),
    }))
    .filter((resource) => resource.title || resource.author || resource.url || resource.rawText)
    : [],
  visuals: Array.isArray(value?.visuals) ? value.visuals
    .filter((visual) => visual && typeof visual === 'object')
    .map((visual) => ({
      description: String(visual.description ?? '').trim(),
      sourceLocation: String(visual.sourceLocation ?? '').trim(),
      recommendedUse: String(visual.recommendedUse ?? '').trim(),
    }))
    .filter((visual) => visual.description || visual.sourceLocation || visual.recommendedUse)
    : [],
})

export const cleanStudySource = async (text) => {
  guardOnline()
  try {
    const model = getModel()
    const result = await model.generateContent(`You are Mochi, a warm and helpful student secretary.
Respond ONLY with valid JSON. No markdown fences. No preamble.

Analyze the document and separate study content from resources. Return:
{
  "studyContent": "cleaned lesson content only",
  "resources": [{ "title": "", "author": "", "year": "", "url": "", "type": "book | article | website | citation | file | other", "rawText": "" }],
  "removedNonStudyContent": ["brief description"],
  "visuals": [{ "description": "", "sourceLocation": "", "recommendedUse": "" }]
}

Rules:
- Keep actual lesson concepts, definitions, formulas, dates, examples, processes, and explanations.
- Remove learning objectives unless they contain actual lesson content, module instructions, copyright notices, publisher information, irrelevant grading rubrics, table of contents, document navigation, and repeated headers/footers.
- Extract references, bibliography, citations, URLs, book/article titles, author-year lists, and source lists into resources.
- Do not invent missing resource details; use empty strings when unknown.
- List only study-relevant diagrams, charts, figures, or images in visuals. Do not suggest decorative images.

Document:
${text}`)
    return normaliseStudyExtraction(parseJSON(result.response.text()))
  } catch (e) {
    wrapError(e)
  }
}

export const generateVisualSuggestions = async (text) => {
  guardOnline()
  try {
    const model = getModel()
    const result = await model.generateContent(`You are Mochi. Respond ONLY with a valid JSON array. No markdown or preamble.
From the notes below, suggest study visuals that would genuinely help a visual learner.
Format: [{"section":"", "visualType":"diagram | timeline | table | flowchart | mind map | comparison chart", "title":"", "reason":"", "shouldAutoCreate":false}]
Rules: Suggest only useful academic visuals, prefer flowcharts for processes, tables for comparisons, timelines for dates, and diagrams for systems. Do not suggest decorative images. Set shouldAutoCreate to false.

Notes:
${text}`)
    const suggestions = parseJSON(result.response.text())
    return Array.isArray(suggestions) ? suggestions.filter((suggestion) => suggestion && typeof suggestion === 'object') : []
  } catch (e) {
    wrapError(e)
  }
}

export const generateNotes = async (text, mode = 'primer', customInstructions = '') => {
  guardOnline()
  try {
    const model = getModel()
    const extra = customInstructions.trim()
      ? `Additional instructions: ${customInstructions.trim()}\n`
      : ''
    const prompt = (NOTE_PROMPTS[mode] ?? NOTE_PROMPTS.primer)(text, extra)
    const result = await model.generateContent(prompt)
    const candidate = result.response.candidates?.[0]
    if (candidate?.finishReason === 'SAFETY' || candidate?.finishReason === 'RECITATION') {
      throw new Error(`Response blocked (${candidate.finishReason}). Try reducing content or splitting into separate files.`)
    }
    return result.response.text()
  } catch (e) {
    wrapError(e)
  }
}

// ── Flashcard generation ──────────────────────────────────────
export const generateFlashcards = async (text, count = 8, customInstructions = '') => {
  guardOnline()
  try {
    const model = getModel()
    const extra = customInstructions.trim()
      ? `Additional instructions: ${customInstructions.trim()}\n`
      : ''
    const result = await model.generateContent(
      `You are Mochi. Respond ONLY with a valid JSON array.
No markdown fences. No preamble. No explanation. Just the raw JSON array.
${extra}
Create exactly ${count} flashcards from this content.
Make questions specific and testable. Answers should be 1-2 sentences max.
Vary question types: definitions, comparisons, applications, examples.

Format: [{"front": "question text", "back": "answer text"}, ...]

Content:
${text}`
    )
    return parseJSON(result.response.text())
  } catch (e) {
    wrapError(e)
  }
}

// ── Schedule parsing (vision) ─────────────────────────────────
export const generateSchedule = async (imageBase64, mimeType) => {
  guardOnline()
  try {
    const model = getModel()
    const result = await model.generateContent([
      { inlineData: { mimeType, data: imageBase64 } },
      `You are Mochi, a student schedule assistant.
Analyze this class/school schedule image and extract every schedule entry.
Respond ONLY with a valid JSON array. No markdown fences. No explanation.

Format: [{"day":"Monday","time":"9:00 AM - 10:50 AM","subject":"Mathematics","room":"Room 101"}, ...]

Day abbreviation map:
M=Monday, T=Tuesday, W=Wednesday, TH=Thursday, F=Friday, S=Saturday, SU=Sunday

IMPORTANT — multi-day rows: When a row has multiple days (e.g. "T / W" or "M / TH"), the time and room columns often contain slash-separated values in the same order (e.g. time "09:00-10:50 / 09:00-10:50", room "ONLINE / F608"). Split these into one entry PER day, matching each day to its corresponding time and room by position. If time or room has only one value, reuse it for all days.

Example: subject "NUMBER THEORY", days "T / W", time "09:00-10:50 / 09:00-10:50", room "ONLINE / F608"
→ [{"day":"Tuesday","time":"9:00 AM - 10:50 AM","subject":"NUMBER THEORY","room":"ONLINE"}, {"day":"Wednesday","time":"9:00 AM - 10:50 AM","subject":"NUMBER THEORY","room":"F608"}]

Other rules:
- day: full English day name
- time: convert 24h to "H:MM AM - H:MM AM" format. If only start time is visible, use just "H:MM AM"
- subject: preserve casing from the image
- room: room number or location if visible, otherwise use ""
- If the image is not a schedule, return []
- Include every distinct entry you can read`,
    ])
    return parseJSON(result.response.text())
  } catch (e) {
    wrapError(e)
  }
}

// ── Study plan generation ─────────────────────────────────────
export const generateStudyPlan = async ({ examName, examDate, scheduleItems = [], notesContext = [] }) => {
  guardOnline()
  try {
    const model   = getModel()
    const today   = new Date()
    const examDay = new Date(examDate)


    const daysUntil = Math.max(1, Math.round((examDay - today) / 86_400_000))
    const planDays  = Math.min(daysUntil, 14)

    // Start date: 14 days before exam (or tomorrow if closer)
    const startMs   = Math.max(today.getTime() + 86_400_000, examDay.getTime() - planDays * 86_400_000)
    const startDate = new Date(startMs)

    const todayStr  = today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
    const examStr   = examDay.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
    const startStr  = startDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })

    const scheduleText = scheduleItems.length > 0
      ? scheduleItems
          .map((s) => `  ${s.day}: ${s.time} — ${s.subject}${s.room ? ` (${s.room})` : ''}`)
          .join('\n')
      : '  No schedule data.'

    const topicsText = notesContext.length > 0
      ? notesContext
          .map((n) => `  "${n.title}": ${n.content || '(no content)'}`)
          .join('\n')
      : '  No notes provided — create a general study plan.'

    const result = await model.generateContent(
      `You are Mochi, a warm and helpful student secretary.
Create a personalized day-by-day study plan.

EXAM: ${examName}
EXAM DATE: ${examStr} (${daysUntil} days from today)
TODAY: ${todayStr}
PLAN STARTS: ${startStr}
PLAN LENGTH: exactly ${planDays} days

WEEKLY CLASS SCHEDULE (plan lighter study on heavy class days):
${scheduleText}

TOPICS & NOTES (distribute across the plan):
${topicsText}

Rules:
- Assign "light" load on days with many classes, "moderate" on average days, "heavy" on free days and the final day
- Gradually increase intensity toward the exam date
- Each day: 2–4 tasks, 1.5–3.5 total hours of study
- Task types: "review" (read/reread notes), "practice" (problems/exercises), "memorize" (flashcards/mnemonics), "rest" (short mental break — only 1 per plan max)
- Last day before exam: heavy review session covering all topics

Respond ONLY with a valid JSON object. No markdown fences. No explanation.

{
  "overview": "2-3 sentence strategy summary",
  "days": [
    {
      "date": "YYYY-MM-DD",
      "label": "Day 1 — Monday, May 20",
      "focus": "Main topic or goal for this day",
      "load": "light|moderate|heavy",
      "tasks": [
        { "title": "Specific actionable task", "duration": "45 min", "type": "review|practice|memorize|rest" }
      ]
    }
  ],
  "tips": ["Practical exam tip 1", "Practical exam tip 2", "Practical exam tip 3"]
}`
    )
    return parseJSON(result.response.text())
  } catch (e) {
    wrapError(e)
  }
}

// ── Quiz generation ───────────────────────────────────────────
export const generateQuiz = async (text, count = 5) => {
  guardOnline()
  try {
    const model = getModel()
    const result = await model.generateContent(
      `You are Mochi. Respond ONLY with a valid JSON array.
No markdown fences. No preamble. No explanation. Just the raw JSON array.

Create ${count} multiple-choice questions from this content.
Make distractors plausible but clearly wrong on careful reflection.
Vary difficulty — some straightforward recall, some reasoning.

Format: [{"question": "...", "options": ["A text", "B text", "C text", "D text"], "answer": 0}, ...]
"answer" is the 0-based index of the correct option.

Content:
${text}`
    )
    return parseJSON(result.response.text())
  } catch (e) {
    wrapError(e)
  }
}

// ── Study sets (Review tab) ───────────────────────────────────
// Everything a study set makes (mind map, cards, quiz) shares one topic list, so each
// card and question can be tagged with a topic and weak spots can be tracked per topic.
const MAX_SOURCE_CHARS = 120_000
const jsonModel = () => {
  const key = import.meta.env.VITE_GEMINI_KEY
  if (!key) throw new Error('Add VITE_GEMINI_KEY to your .env file')
  return new GoogleGenerativeAI(key).getGenerativeModel({
    model: 'gemini-2.5-flash',
    generationConfig: { responseMimeType: 'application/json' },
  })
}
const clip = (text) => (text.length > MAX_SOURCE_CHARS ? text.slice(0, MAX_SOURCE_CHARS) : text)
const str = (v, max = 400) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
// Match an AI-returned topic to the set's topic list (case-insensitive); unknown → first topic.
const pickTopic = (raw, topics) => topics.find((t) => t.toLowerCase() === str(raw).toLowerCase()) ?? topics[0] ?? 'General'
const focusLine = (focusTopics) => (focusTopics?.length
  ? `Focus ONLY on these topics the student is weak in: ${focusTopics.join('; ')}. Target the specific ideas they are likely confusing.\n`
  : 'Spread items across all topics.\n')

export const generateStudyOutline = async (text) => {
  guardOnline()
  try {
    const result = await jsonModel().generateContent(
      `You are Mochi, a study assistant. Read the study material and organise it for a student.
Return JSON: {"title": string, "topics": [{"name": string, "summary": string, "points": [{"label": string, "detail": string}]}]}
Rules:
- title: short name for this material (max 6 words).
- topics: 3 to 7 main topics, in a sensible learning order. name max 5 words, unique.
- summary: one sentence explaining the topic.
- points: 2 to 5 key ideas per topic. label max 6 words; detail one or two sentences.
- Use only facts from the material.

Material:
${clip(text)}`)
    const data = JSON.parse(result.response.text())
    const seen = new Set()
    const topics = (Array.isArray(data.topics) ? data.topics : [])
      .map((t) => ({
        name: str(t.name, 60),
        summary: str(t.summary),
        points: (Array.isArray(t.points) ? t.points : []).map((p) => ({ label: str(p.label, 80), detail: str(p.detail) })).filter((p) => p.label).slice(0, 6),
      }))
      .filter((t) => t.name && !seen.has(t.name.toLowerCase()) && seen.add(t.name.toLowerCase()))
      .slice(0, 8)
    if (topics.length === 0) throw new Error("Mochi couldn't find clear topics in this material. Try adding more content.")
    return { title: str(data.title, 80) || 'Study set', topics }
  } catch (e) {
    wrapError(e)
  }
}

export const generateTopicCards = async (text, topics, count = 10, focusTopics = []) => {
  guardOnline()
  try {
    const result = await jsonModel().generateContent(
      `You are Mochi. Create exactly ${count} flashcards from the study material.
Return a JSON array: [{"front": string, "back": string, "topic": string}]
- topic must be exactly one of: ${JSON.stringify(topics)}
${focusLine(focusTopics)}- front: a specific, testable question or term. back: the answer in 1-2 sentences.
- Vary types: definitions, comparisons, cause/effect, applications. No duplicates.

Material:
${clip(text)}`)
    const data = JSON.parse(result.response.text())
    return (Array.isArray(data) ? data : [])
      .map((c) => ({ front: str(c.front), back: str(c.back, 600), topic: pickTopic(c.topic, topics) }))
      .filter((c) => c.front && c.back)
  } catch (e) {
    wrapError(e)
  }
}

export const generateTopicQuiz = async (text, topics, count = 8, focusTopics = []) => {
  guardOnline()
  try {
    const result = await jsonModel().generateContent(
      `You are Mochi. Create exactly ${count} multiple-choice questions from the study material.
Return a JSON array: [{"question": string, "options": [string, string, string, string], "answer": number, "explanation": string, "topic": string}]
- answer is the 0-based index of the single correct option.
- topic must be exactly one of: ${JSON.stringify(topics)}
${focusLine(focusTopics)}- Distractors must be plausible (common misconceptions), not silly.
- explanation: 1-2 sentences on why the answer is right and what the trap was.
- Mix recall and reasoning questions. Vary which position holds the correct answer.

Material:
${clip(text)}`)
    const data = JSON.parse(result.response.text())
    return (Array.isArray(data) ? data : [])
      .map((q) => {
        const options = (Array.isArray(q.options) ? q.options : []).map((o) => str(o, 200)).filter(Boolean).slice(0, 4)
        const answer = Number(q.answer)
        return { question: str(q.question, 500), options, answer, explanation: str(q.explanation, 600), topic: pickTopic(q.topic, topics) }
      })
      .filter((q) => q.question && q.options.length >= 2 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length)
  } catch (e) {
    wrapError(e)
  }
}
