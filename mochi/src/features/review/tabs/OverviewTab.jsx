import { Link } from 'react-router-dom'
import { BookOpenCheck, HelpCircle, Layers, Network, Target } from 'lucide-react'
import { LevelBadge, MasteryBar } from '../components/StudyBits'
import { primaryButton, ghostButton } from '../components/styles'

export default function OverviewTab({ setId, data }) {
  const { studySet, stats, weak, mastery, cards, questions, dueCards } = data
  const untested = stats.filter((s) => s.level === 'untested').length
  const base = `/review/${setId}`
  const q = (topic) => encodeURIComponent(topic)

  let next
  if (weak.length) {
    next = { icon: Target, color: 'var(--mochi-danger)', title: `${weak.length} weak spot${weak.length === 1 ? '' : 's'} to work on`, text: weak.slice(0, 3).join(' · '), to: `${base}/quiz?focus=weak`, cta: 'Practice weak spots' }
  } else if (questions.length && untested) {
    next = { icon: HelpCircle, color: 'var(--mochi-pink-dark)', title: 'Find your weak spots', text: `${untested} topic${untested === 1 ? ' hasn\'t' : 's haven\'t'} been tested yet. A quick quiz will show what needs work.`, to: `${base}/quiz`, cta: 'Take a quiz' }
  } else if (dueCards.length) {
    next = { icon: Layers, color: 'var(--mochi-pink-dark)', title: `${dueCards.length} flashcard${dueCards.length === 1 ? '' : 's'} to study`, text: 'Keep what you know fresh.', to: `${base}/cards`, cta: 'Study cards' }
  } else if (!cards.length && !questions.length) {
    next = { icon: Layers, color: 'var(--mochi-pink-dark)', title: 'This set is empty', text: 'Add flashcards or quiz questions to start practising.', to: `${base}/cards`, cta: 'Add cards' }
  } else {
    next = { icon: BookOpenCheck, color: 'var(--mochi-success)', title: 'You\'re on top of this set', text: 'Nothing weak and nothing due. Explore the mind map or quiz yourself again later.', to: `${base}/map`, cta: 'Open mind map' }
  }
  const NextIcon = next.icon

  return (
    <div className="h-full overflow-y-auto px-5 py-6 sm:px-8">
      <div className="mx-auto flex max-w-4xl flex-col gap-5">
        <section className="grid gap-4 md:grid-cols-[1fr_1.4fr]">
          <div className="mochi-panel flex flex-col gap-3 p-5">
            <p className="m-0 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--mochi-text-muted)' }}>Mastery</p>
            <p className="mochi-page-title m-0 text-4xl">{mastery.tested ? `${mastery.percent}%` : '—'}</p>
            <MasteryBar stats={stats} height={10} />
            <p className="m-0 text-xs" style={{ color: 'var(--mochi-text-soft)' }}>{mastery.tested} of {mastery.total} topics tested · {cards.length} cards · {questions.length} questions</p>
          </div>
          <div className="mochi-panel flex flex-col justify-between gap-3 p-5">
            <div className="flex items-start gap-3">
              <NextIcon size={28} style={{ color: next.color, flexShrink: 0 }} />
              <div className="min-w-0">
                <p className="m-0 text-lg font-bold">{next.title}</p>
                <p className="m-0 mt-1 text-sm" style={{ color: 'var(--mochi-text-soft)' }}>{next.text}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to={next.to} className="rounded-xl px-4 py-2 text-sm font-bold" style={{ ...primaryButton, textDecoration: 'none' }}>{next.cta}</Link>
              <Link to={`${base}/map`} className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold" style={{ ...ghostButton, textDecoration: 'none' }}><Network size={15} /> Mind map</Link>
            </div>
          </div>
        </section>

        <section aria-labelledby="topics-title">
          <h2 id="topics-title" className="m-0 mb-3 text-lg font-bold">Topics</h2>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {studySet.topics.map((topic) => {
              const s = data.statsByTopic.get(topic.name)
              const nCards = cards.filter((c) => c.topic === topic.name).length
              const nQs = questions.filter((x) => x.topic === topic.name).length
              return (
                <li key={topic.name} className="flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3" style={{ background: 'var(--mochi-surface)', border: '2px solid var(--mochi-border)' }}>
                  <div className="min-w-0 flex-1" style={{ flexBasis: '220px' }}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold">{topic.name}</span>
                      <LevelBadge level={s.level} accuracy={s.accuracy} />
                    </div>
                    {topic.summary && <p className="m-0 mt-0.5 text-xs" style={{ color: 'var(--mochi-text-soft)' }}>{topic.summary}</p>}
                  </div>
                  <span className="text-xs" style={{ color: 'var(--mochi-text-muted)' }}>{nCards} cards · {nQs} questions</span>
                  <div className="flex gap-1.5">
                    {nQs > 0 && <Link to={`${base}/quiz?topic=${q(topic.name)}`} className="rounded-lg px-2.5 py-1 text-xs font-bold" style={{ ...ghostButton, textDecoration: 'none' }}>Quiz</Link>}
                    {nCards > 0 && <Link to={`${base}/cards?topic=${q(topic.name)}`} className="rounded-lg px-2.5 py-1 text-xs font-bold" style={{ ...ghostButton, textDecoration: 'none' }}>Cards</Link>}
                  </div>
                </li>
              )
            })}
          </ul>
          <p className="m-0 mt-3 text-xs" style={{ color: 'var(--mochi-text-muted)' }}>Based on your last 8 answers per topic. Weak = under 60% right, Shaky = under 85%.</p>
        </section>
      </div>
    </div>
  )
}
