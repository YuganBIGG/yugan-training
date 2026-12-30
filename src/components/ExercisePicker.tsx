import { ChevronDown, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { muscleGroupLabel, muscleName, muscleShort } from '../data/muscles'
import { EXERCISE_GROUPS, exerciseGroup } from '../lib/schedule'
import { useApp } from '../store/AppStore'
import type { MuscleGroup } from '../types'
import { Modal } from './UI'

export function ExercisePicker({ onSelect, onClose }: { onSelect: (exerciseId: string) => void; onClose: () => void }) {
  const { exercises } = useApp()
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<MuscleGroup | null>(null)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const filtered = useMemo(() => exercises.filter((exercise) => {
    const text = query.trim()
    const textMatch = !text || exercise.name.includes(text) || exercise.shortName.includes(text) || exercise.equipment.includes(text) || exercise.primaryMuscles.some((id) => muscleName(id).includes(text) || muscleShort(id).includes(text))
    const groupMatch = !group || exerciseGroup(exercise) === group
    return textMatch && groupMatch
  }), [exercises, query, group])

  const sections = useMemo(() => {
    const groups = group ? [group] : EXERCISE_GROUPS
    return groups.map((item) => ({ group: item, items: filtered.filter((exercise) => exerciseGroup(exercise) === item) })).filter((section) => section.items.length > 0)
  }, [filtered, group])

  useEffect(() => {
    if (!query.trim() && !group) return
    const next: Record<string, boolean> = {}
    sections.forEach((section) => { next[section.group] = true })
    setExpanded(next)
  }, [query, group])

  return <Modal title="添加动作" onClose={onClose} wide>
    <div className="search-box"><Search size={18} /><input autoFocus placeholder="搜索动作、肌肉或器械" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
    <div className="filter-row picker-groups">
      {EXERCISE_GROUPS.map((item) => <button key={item} className={group === item ? 'active' : ''} onClick={() => setGroup(group === item ? null : item)}>{item}</button>)}
      <span className="picker-count">{filtered.length} 个</span>
    </div>
    <div className="picker-accordion">{sections.map((section) => {
      const open = !!expanded[section.group]
      return <div className={`picker-section ${open ? 'open' : ''}`} key={section.group}>
        <button className="picker-section-head" onClick={() => setExpanded((current) => ({ ...current, [section.group]: !open }))} aria-expanded={open}>
          <strong>{muscleGroupLabel(section.group)}</strong><small>{section.items.length} 个动作</small><ChevronDown size={17} className={open ? 'rotated' : ''} />
        </button>
        {open && <div className="picker-list">{section.items.map((exercise) => <button key={exercise.id} onClick={() => { onSelect(exercise.id); onClose() }}>
          <div><strong>{exercise.name}</strong><span>{exercise.equipment} · {exercise.primaryMuscles.map(muscleShort).join(' / ')}</span></div><span className="picker-add">添加</span>
        </button>)}</div>}
      </div>
    })}</div>
    {!filtered.length && <p className="muted-text picker-empty">没有找到匹配的动作，换个关键词或部位试试。</p>}
  </Modal>
}
