import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Background, Controls, Handle, Position, ReactFlow, ReactFlowProvider, useReactFlow } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { ChevronsDownUp, ChevronsUpDown, HelpCircle, Layers, LayoutGrid, Plus, Trash2, X } from 'lucide-react'
import useStore from '../../../app/store/useStore'
import { LEVELS } from '../../../shared/lib/mastery'
import { pointKey, topicKey } from '../../../shared/lib/studySets'
import { LevelBadge } from '../components/StudyBits'

const TOPIC_X = 340
const POINT_X = 700
const ROW = 64

// ── Node components ───────────────────────────────────────────
function RootNode({ data }) {
  return (
    <div className="max-w-[240px] rounded-2xl px-5 py-3 text-center text-base font-bold" style={{ background: 'var(--mochi-pink-dark)', color: 'var(--mochi-surface)', boxShadow: '0 6px 18px rgba(224,33,137,.25)' }}>
      {data.label}
      <Handle type="source" position={Position.Right} style={{ opacity: 0 }} />
    </div>
  )
}
function TopicNode({ data, selected }) {
  const meta = LEVELS[data.level]
  return (
    <div className="flex w-[240px] items-center gap-2 rounded-2xl px-4 py-2.5"
      style={{ background: 'var(--mochi-surface)', border: `2.5px solid ${data.level === 'untested' ? 'var(--mochi-border)' : meta.color}`, boxShadow: selected ? '0 0 0 4px rgba(224,33,137,.25)' : '0 3px 10px rgba(0,0,0,.06)' }}>
      <Handle type="target" position={Position.Left} style={{ opacity: 0 }} />
      <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ background: meta.color }} />
      <span className="min-w-0 flex-1 text-sm font-bold" style={{ color: 'var(--mochi-text)' }}>{data.label}</span>
      {data.pointCount > 0 && <span className="text-[10px] font-bold" style={{ color: 'var(--mochi-text-muted)' }}>{data.expanded ? '−' : `+${data.pointCount}`}</span>}
      <Handle type="source" position={Position.Right} style={{ opacity: 0 }} />
    </div>
  )
}
function PointNode({ data, selected }) {
  return (
    <div className="w-[260px] rounded-xl px-3 py-2 text-xs font-semibold"
      style={{ background: 'var(--mochi-hover)', border: '1.5px solid var(--mochi-border)', color: 'var(--mochi-text)', boxShadow: selected ? '0 0 0 3px rgba(224,33,137,.25)' : 'none' }}>
      <Handle type="target" position={Position.Left} style={{ opacity: 0 }} />
      {data.label}
    </div>
  )
}
const nodeTypes = { root: RootNode, topic: TopicNode, point: PointNode }

// Tidy left-to-right tree: each topic takes as many rows as its visible points.
// Nodes the student has dragged keep their saved spot.
const layout = (studySet, statsByTopic, expanded) => {
  const saved = studySet.positions ?? {}
  const nodes = []
  const edges = []
  let row = 0
  const topicRows = []
  studySet.topics.forEach((topic, ti) => {
    const open = expanded.has(topic.name)
    const span = open ? Math.max(1, topic.points.length) : 1
    const topicY = (row + (span - 1) / 2) * ROW
    topicRows.push(topicY)
    const tKey = topicKey(topic.name)
    nodes.push({ id: `t${ti}`, type: 'topic', position: saved[tKey] ?? { x: TOPIC_X, y: topicY }, data: { key: tKey, label: topic.name, level: statsByTopic.get(topic.name)?.level ?? 'untested', pointCount: topic.points.length, expanded: open, topic: topic.name } })
    edges.push({ id: `e-root-${ti}`, source: 'root', target: `t${ti}`, type: 'smoothstep', style: { stroke: 'var(--mochi-pink-mid)', strokeWidth: 2 } })
    if (open) {
      topic.points.forEach((point, pi) => {
        const pKey = pointKey(topic.name, pi)
        nodes.push({ id: `t${ti}p${pi}`, type: 'point', position: saved[pKey] ?? { x: POINT_X, y: (row + pi) * ROW + 6 }, data: { key: pKey, label: point.label, topic: topic.name, index: pi } })
        edges.push({ id: `e-${ti}-${pi}`, source: `t${ti}`, target: `t${ti}p${pi}`, type: 'smoothstep', style: { stroke: 'var(--mochi-border)', strokeWidth: 1.5 } })
      })
    }
    row += span
  })
  const mid = topicRows.length ? (topicRows[0] + topicRows[topicRows.length - 1]) / 2 : 0
  nodes.unshift({ id: 'root', type: 'root', position: { x: 0, y: mid - 6 }, data: { label: studySet.title }, draggable: false })
  return { nodes, edges }
}

export default function MindMapTab(props) {
  return <ReactFlowProvider><MindMap {...props} /></ReactFlowProvider>
}

function MindMap({ setId, data }) {
  const navigate = useNavigate()
  const theme = useStore((s) => s.theme)
  const { updateStudySet, renameTopic, saveMindMapPositions } = useStore()
  const { fitView } = useReactFlow()
  const { studySet, statsByTopic, cards, questions } = data
  const [expanded, setExpanded] = useState(() => new Set(studySet.topics.map((t) => t.name)))
  const [selected, setSelected] = useState(null) // { topic, index? }
  // React Flow reports drags and measured sizes as changes; keep them per node id while the map is open.
  // A finished drag is also saved on the study set (see onNodeDragStop).
  const [nodeState, setNodeState] = useState({})
  const [error, setError] = useState('')

  const base = useMemo(() => layout(studySet, statsByTopic, expanded), [studySet, statsByTopic, expanded])
  const nodes = base.nodes.map((n) => ({ ...n, ...nodeState[n.id], selected: selected && n.data.topic === selected.topic && (n.type === 'topic' ? selected.index == null : n.data.index === selected.index) }))

  const onNodesChange = (changes) => setNodeState((prev) => {
    let next = prev
    for (const c of changes) {
      if (c.type === 'position' && c.position) next = { ...next, [c.id]: { ...next[c.id], position: c.position } }
      else if (c.type === 'dimensions' && c.dimensions) next = { ...next, [c.id]: { ...next[c.id], measured: c.dimensions } }
    }
    return next
  })

  const onNodeClick = (_, node) => {
    if (node.type === 'topic') {
      // First click opens the topic (and its branch); clicking the open topic again folds/unfolds it.
      const alreadyOpen = selected?.topic === node.data.topic && selected.index == null
      const willExpand = !alreadyOpen || !expanded.has(node.data.topic)
      setSelected({ topic: node.data.topic })
      setExpanded((prev) => { const next = new Set(prev); if (willExpand) next.add(node.data.topic); else next.delete(node.data.topic); return next })
      // Glide to the branch once its points have rendered.
      const branch = [node.id, ...Array.from({ length: node.data.pointCount }, (_, i) => `${node.id}p${i}`)]
      setTimeout(() => fitView({ nodes: (willExpand ? branch : [node.id]).map((id) => ({ id })), padding: 0.35, maxZoom: 1.2, duration: 400 }), 60)
    } else if (node.type === 'point') {
      setSelected({ topic: node.data.topic, index: node.data.index })
    } else {
      setSelected(null)
    }
  }

  const onNodeDragStop = (_, node) => {
    if (!node.data.key) return
    saveMindMapPositions(setId, { ...studySet.positions, [node.data.key]: node.position }).catch((e) => setError(e.message))
  }

  const hasSavedLayout = Object.keys(studySet.positions ?? {}).length > 0
  const resetLayout = () => {
    // Forget dragged spots but keep measured sizes, which React Flow needs to draw the nodes.
    setNodeState((prev) => Object.fromEntries(Object.entries(prev).map(([id, s]) => [id, { measured: s.measured }])))
    saveMindMapPositions(setId, {}).catch((e) => setError(e.message))
    setTimeout(() => fitView({ padding: 0.2, duration: 400 }), 60)
  }

  const saveTopics = (topics) => updateStudySet(setId, { topics }).catch((e) => setError(e.message))
  const editTopic = (name, patch) => saveTopics(studySet.topics.map((t) => (t.name === name ? { ...t, ...patch } : t)))

  const addTopic = () => {
    let name = 'New topic', n = 2
    while (studySet.topics.some((t) => t.name === name)) name = `New topic ${n++}`
    saveTopics([...studySet.topics, { name, summary: '', points: [] }])
    setExpanded((prev) => new Set(prev).add(name))
    setSelected({ topic: name })
  }

  const topic = selected ? studySet.topics.find((t) => t.name === selected.topic) : null

  return (
    <div className="flex h-full">
      <div className="relative min-w-0 flex-1" style={{ background: 'var(--mochi-cream)' }}>
        <ReactFlow
          nodes={nodes}
          edges={base.edges}
          nodeTypes={nodeTypes}
          onNodeClick={onNodeClick}
          onPaneClick={() => setSelected(null)}
          onNodesChange={onNodesChange}
          onNodeDragStop={onNodeDragStop}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          minZoom={0.2}
          maxZoom={2}
          colorMode={theme === 'dark' ? 'dark' : 'light'}
          nodesConnectable={false}
        >
          <Background gap={24} color="var(--mochi-pink-mid)" style={{ opacity: 0.35 }} />
          <Controls showInteractive={false} />
        </ReactFlow>

        <div className="absolute left-3 top-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => setExpanded(new Set(studySet.topics.map((t) => t.name)))} className="mochi-btn mochi-btn--secondary mochi-btn--sm"><ChevronsUpDown size={13} /> Expand all</button>
          <button type="button" onClick={() => setExpanded(new Set())} className="mochi-btn mochi-btn--secondary mochi-btn--sm"><ChevronsDownUp size={13} /> Collapse all</button>
          {hasSavedLayout && (
            <button type="button" onClick={resetLayout} className="mochi-btn mochi-btn--secondary mochi-btn--sm"><LayoutGrid size={13} aria-hidden="true" /> Tidy up</button>
          )}
          <button type="button" onClick={addTopic} className="mochi-btn mochi-btn--primary mochi-btn--sm"><Plus size={13} /> Topic</button>
        </div>
        <div className="absolute bottom-3 right-3 flex flex-wrap gap-2 rounded-xl px-3 py-1.5 text-[11px] font-bold" style={{ background: 'var(--mochi-surface)', border: '1.5px solid var(--mochi-border)' }} aria-label="Legend">
          {['strong', 'shaky', 'weak', 'untested'].map((lvl) => (
            <span key={lvl} className="flex items-center gap-1" style={{ color: 'var(--mochi-text-soft)' }}><span className="inline-block h-2 w-2 rounded-full" style={{ background: LEVELS[lvl].color }} />{LEVELS[lvl].label}</span>
          ))}
        </div>
        {!selected && <p className="pointer-events-none absolute bottom-3 left-3 m-0 text-[11px] font-semibold" style={{ color: 'var(--mochi-text-muted)' }}>Click a topic to open it · drag to rearrange · scroll to zoom</p>}
      </div>

      {topic && (
        <TopicPanel key={`${topic.name}:${selected.index ?? ''}`} topic={topic} pointIndex={selected.index} stat={statsByTopic.get(topic.name)}
          nCards={cards.filter((c) => c.topic === topic.name).length} nQuestions={questions.filter((q) => q.topic === topic.name).length}
          canDelete={studySet.topics.length > 1} error={error}
          onClose={() => setSelected(null)}
          onRename={async (to) => { setError(''); try { await renameTopic(setId, topic.name, to); setExpanded((p) => new Set([...p].map((n) => (n === topic.name ? to.trim() : n)))); setSelected({ topic: to.trim() }) } catch (e) { setError(e.message) } }}
          onEdit={(patch) => editTopic(topic.name, patch)}
          onDelete={() => { saveTopics(studySet.topics.filter((t) => t.name !== topic.name)); setSelected(null) }}
          onSelectPoint={(index) => setSelected({ topic: topic.name, index })}
          onQuiz={() => navigate(`/review/${setId}/quiz?topic=${encodeURIComponent(topic.name)}`)}
          onCards={() => navigate(`/review/${setId}/cards?topic=${encodeURIComponent(topic.name)}`)}
        />
      )}
    </div>
  )
}

function TopicPanel({ topic, pointIndex, stat, nCards, nQuestions, canDelete, error, onClose, onRename, onEdit, onDelete, onSelectPoint, onQuiz, onCards }) {
  const [name, setName] = useState(topic.name)
  const [summary, setSummary] = useState(topic.summary)
  const [newPoint, setNewPoint] = useState('')
  const point = pointIndex != null ? topic.points[pointIndex] : null
  const [pointLabel, setPointLabel] = useState(point?.label ?? '')
  const [pointDetail, setPointDetail] = useState(point?.detail ?? '')
  const hasItems = nCards + nQuestions > 0

  const updatePoint = (patch) => onEdit({ points: topic.points.map((p, i) => (i === pointIndex ? { ...p, ...patch } : p)) })

  return (
    <aside className="flex w-[320px] flex-shrink-0 flex-col gap-4 overflow-y-auto p-5" style={{ background: 'var(--mochi-surface)', borderLeft: '2px solid var(--mochi-pink-mid)' }} aria-label={`Topic ${topic.name}`}>
      <div className="flex items-start gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== topic.name && onRename(name)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
          aria-label="Topic name" className="min-w-0 flex-1 rounded-lg px-2 py-1 text-lg font-bold outline-none" style={{ background: 'transparent', border: '1.5px solid transparent', color: 'var(--mochi-text)' }}
          onFocus={(e) => (e.currentTarget.style.borderColor = 'var(--mochi-border)')} />
        <button type="button" onClick={onClose} aria-label="Close panel" style={{ color: 'var(--mochi-text-muted)' }}><X size={18} /></button>
      </div>
      {error && <p role="alert" className="m-0 text-xs font-semibold" style={{ color: 'var(--mochi-danger)' }}>{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <LevelBadge level={stat?.level ?? 'untested'} accuracy={stat?.accuracy} />
        <span className="text-xs" style={{ color: 'var(--mochi-text-muted)' }}>{nCards} cards · {nQuestions} questions</span>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onQuiz} disabled={!nQuestions} className="mochi-btn mochi-btn--primary flex-1"><HelpCircle size={15} /> Quiz me</button>
        <button type="button" onClick={onCards} disabled={!nCards} className="mochi-btn mochi-btn--secondary flex-1"><Layers size={15} /> Cards</button>
      </div>

      <label className="flex flex-col gap-1 mochi-label">Summary
        <textarea className="mochi-field" value={summary} onChange={(e) => setSummary(e.target.value)} onBlur={() => summary !== topic.summary && onEdit({ summary })} rows={3} placeholder="What is this topic about?" style={{ fontSize: '13px', textTransform: 'none', letterSpacing: 0, fontWeight: 400 }} />
      </label>

      {point ? (
        <div className="flex flex-col gap-2 rounded-xl p-3" style={{ background: 'var(--mochi-hover)' }}>
          <p className="m-0 mochi-label">Key point</p>
          <input className="mochi-field" value={pointLabel} onChange={(e) => setPointLabel(e.target.value)} onBlur={() => pointLabel.trim() && pointLabel !== point.label && updatePoint({ label: pointLabel.trim() })} aria-label="Point" style={{ fontSize: '13px', fontWeight: 700 }} />
          <textarea className="mochi-field" value={pointDetail} onChange={(e) => setPointDetail(e.target.value)} onBlur={() => pointDetail !== point.detail && updatePoint({ detail: pointDetail })} rows={4} aria-label="Detail" placeholder="Explain this point" style={{ fontSize: '13px' }} />
          <button type="button" onClick={() => { onEdit({ points: topic.points.filter((_, i) => i !== pointIndex) }); onSelectPoint(null) }} className="flex items-center gap-1 self-start text-xs font-semibold" style={{ color: 'var(--mochi-danger)' }}><Trash2 size={12} /> Remove point</button>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <p className="m-0 mochi-label">Key points</p>
          {topic.points.map((p, i) => (
            <button key={i} type="button" onClick={() => onSelectPoint(i)} className="rounded-lg px-3 py-2 text-left text-sm" style={{ background: 'var(--mochi-hover)' }}>
              <span className="block font-bold">{p.label}</span>
              {p.detail && <span className="block text-xs" style={{ color: 'var(--mochi-text-soft)' }}>{p.detail}</span>}
            </button>
          ))}
          <form onSubmit={(e) => { e.preventDefault(); if (newPoint.trim()) { onEdit({ points: [...topic.points, { label: newPoint.trim(), detail: '' }] }); setNewPoint('') } }} className="flex gap-1.5">
            <input className="mochi-field" value={newPoint} onChange={(e) => setNewPoint(e.target.value)} placeholder="Add a key point" aria-label="New key point" style={{ flex: 1, fontSize: '13px', padding: '6px 10px' }} />
            <button type="submit" disabled={!newPoint.trim()} aria-label="Add point" className="mochi-btn mochi-btn--primary mochi-btn--sm"><Plus size={14} /></button>
          </form>
        </div>
      )}

      {canDelete && (
        <div className="mt-auto pt-2">
          {hasItems
            ? <p className="m-0 text-[11px]" style={{ color: 'var(--mochi-text-muted)' }}>To remove this topic, first move or delete its {nCards + nQuestions} cards and questions.</p>
            : <button type="button" onClick={onDelete} className="flex items-center gap-1 text-xs font-semibold" style={{ color: 'var(--mochi-danger)' }}><Trash2 size={12} /> Remove topic</button>}
        </div>
      )}
    </aside>
  )
}
