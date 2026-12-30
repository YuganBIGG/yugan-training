import { Bookmark, ChevronDown, ChevronRight, CircleAlert, Dumbbell, ListChecks, Pencil, Plus, RotateCcw, Search, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { fatigueColor, fatigueTextColor } from '../components/AnatomyMap'
import { ExerciseDemo } from '../components/ExerciseDemo'
import { MuscleMap } from '../components/MuscleMap'
import { EmptyState, Field, Modal, PageHeader } from '../components/UI'
import { MUSCLE_GROUPS, muscleGroupLabel, muscleName, muscleShort, musclesOfGroup } from '../data/muscles'
import { getMuscleFatigue } from '../lib/fatigue'
import { EXERCISE_GROUPS, exerciseGroup, formatCompactWait } from '../lib/schedule'
import { exerciseHistory, getExerciseRecord } from '../lib/stats'
import { formatDateCN, uid } from '../lib/utils'
import { EMPTY_EXERCISE_NOTE, useApp } from '../store/AppStore'
import type { Equipment, Exercise, ExerciseNote, MuscleGroup, MuscleId } from '../types'

const equipmentOptions: Equipment[] = ['杠铃', '哑铃', '器械', '绳索', '自重', '壶铃', '弹力带']

function ExerciseDetail({ exercise, onClose }: { exercise: Exercise; onClose: () => void }) {
  const { data, exercises, updateData } = useApp()
  const fatigue = useMemo(() => getMuscleFatigue(data, exercises), [data, exercises])
  const storedNote = data.exerciseNotes[exercise.id]
  const note = storedNote ?? EMPTY_EXERCISE_NOTE
  const favorite = data.favorites.includes(exercise.id)
  const record = getExerciseRecord(data, exercise.id)
  const history = exerciseHistory(data, exercise.id).slice(0, 5)
  const [editing, setEditing] = useState(false)
  const [draftInstructions, setDraftInstructions] = useState('')
  const [draftMistakes, setDraftMistakes] = useState('')
  const [logText, setLogText] = useState('')

  const instructions = note.instructions.length ? note.instructions : exercise.instructions
  const mistakes = note.mistakes.length ? note.mistakes : exercise.mistakes
  const customized = note.instructions.length > 0 || note.mistakes.length > 0

  const saveNote = (patch: Partial<ExerciseNote>) => updateData((current) => {
    const existing = current.exerciseNotes[exercise.id] ?? EMPTY_EXERCISE_NOTE
    return { ...current, exerciseNotes: { ...current.exerciseNotes, [exercise.id]: { ...existing, ...patch } } }
  })
  const beginEdit = () => {
    setDraftInstructions((note.instructions.length ? note.instructions : exercise.instructions).join('\n'))
    setDraftMistakes((note.mistakes.length ? note.mistakes : exercise.mistakes).join('\n'))
    setEditing(true)
  }
  const commitEdit = () => {
    saveNote({
      instructions: draftInstructions.split('\n').map((line) => line.trim()).filter(Boolean),
      mistakes: draftMistakes.split('\n').map((line) => line.trim()).filter(Boolean),
    })
    setEditing(false)
  }
  const addLog = () => {
    const text = logText.trim()
    if (!text) return
    saveNote({ logs: [{ id: uid('log'), sessionId: 'manual', date: new Date().toISOString(), text }, ...note.logs] })
    setLogText('')
  }
  const removeLog = (logId: string) => saveNote({ logs: note.logs.filter((log) => log.id !== logId) })

  return <Modal title={exercise.name} onClose={onClose} wide>
    <ExerciseDemo kind={exercise.animation} name={exercise.name} />
    <div className="detail-tags"><span>{exercise.equipment}</span><span>{exercise.difficulty}</span><span>{muscleGroupLabel(exerciseGroup(exercise))}</span>
      <button className={favorite ? 'favorite active' : 'favorite'} onClick={() => updateData((current) => ({ ...current, favorites: favorite ? current.favorites.filter((id) => id !== exercise.id) : [...current.favorites, exercise.id] }))}><Bookmark size={15} fill={favorite ? 'currentColor' : 'none'} /> {favorite ? '已收藏' : '收藏'}</button>
    </div>
    <div className="target-muscles"><div><small>主要目标肌</small><strong>{exercise.primaryMuscles.map(muscleName).join('、')}</strong></div>{exercise.secondaryMuscles.length > 0 && <div><small>协同参与（训练后也会产生疲劳）</small><strong>{exercise.secondaryMuscles.map(muscleName).join('、')}</strong></div>}</div>
    <div className="exercise-fatigue-row">
      {exercise.primaryMuscles.slice(0, 3).map((muscle) => {
        const info = fatigue[muscle]
        const busy = !info.ready
        return <div key={muscle} className={`exercise-fatigue-pill ${busy ? 'busy' : 'ready'}`} style={busy ? { background: fatigueColor(info.value), color: fatigueTextColor(info.value) } : undefined}>
          <span>{muscleShort(muscle)}</span>
          <strong>{Math.round(info.value)}</strong>
          <small>{busy ? `约 ${formatCompactWait(info.remainingMs)} 后恢复` : '已恢复'}</small>
        </div>
      })}
    </div>

    <section className="detail-section personal-note-section">
      <h3><Pencil size={17} /> 我的训练习惯</h3>
      <textarea
        className="note-textarea"
        rows={3}
        value={note.cues}
        placeholder="例如：上斜凳调到 30°，握距略宽于肩，脚踩实地面……写过的内容会自动保存。"
        onChange={(event) => saveNote({ cues: event.target.value })}
      />
      <small className="autosave-hint">自动保存 · 训练时会在动作下方显示</small>
    </section>

    <section className="detail-section">
      <div className="detail-section-heading">
        <h3><ListChecks size={18} /> 动作要领</h3>
        {!editing && <button className="mini-link" onClick={beginEdit}><Pencil size={13} /> 修改</button>}
      </div>
      {editing ? <div className="note-editor">
        <label>动作要领（每行一条）<textarea rows={5} value={draftInstructions} onChange={(event) => setDraftInstructions(event.target.value)} /></label>
        <label>常见错误（每行一条）<textarea rows={4} value={draftMistakes} onChange={(event) => setDraftMistakes(event.target.value)} /></label>
        <div className="note-editor-actions">
          <button className="primary-button" onClick={commitEdit}>保存要领</button>
          <button className="secondary-button" onClick={() => setEditing(false)}>取消</button>
        </div>
      </div> : <>
        <ol>{instructions.map((item) => <li key={item}>{item}</li>)}</ol>
        {customized && <button className="restore-default" onClick={() => saveNote({ instructions: [], mistakes: [] })}><RotateCcw size={13} /> 恢复默认要领</button>}
        <div className="warning-section inline-mistakes"><h3><CircleAlert size={17} /> 常见错误</h3><ul>{mistakes.map((item) => <li key={item}>{item}</li>)}</ul></div>
      </>}
    </section>

    <section className="record-panel"><div><small>最高重量</small><strong>{record.weight ? `${record.weight}kg` : '—'}</strong></div><div><small>该重量次数</small><strong>{record.repsAtWeight || '—'}</strong></div><div><small>历史最高次数</small><strong>{record.bestReps || '—'}</strong></div></section>

    <section className="detail-section">
      <div className="detail-section-heading"><h3><Sparkles size={18} /> 训练心得</h3><span className="section-count">{note.logs.length ? `${note.logs.length} 条` : '自动同步'}</span></div>
      <div className="log-add"><input value={logText} placeholder="补充一条心得，例如：今天 30° 凳角上胸很有感觉" onChange={(event) => setLogText(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') addLog() }} /><button onClick={addLog} disabled={!logText.trim()}>添加</button></div>
      {note.logs.length ? <div className="note-log-list">{note.logs.map((log) => <div className="note-log" key={log.id}>
        <div><small>{formatDateCN(log.date)} · {log.sessionId === 'manual' ? '手动补充' : '训练记录同步'}</small><p>{log.text}</p></div>
        <button onClick={() => removeLog(log.id)} aria-label="删除这条心得"><Trash2 size={14} /></button>
      </div>)}</div> : <p className="muted-text">训练时在“备注与心得”里写的内容，保存训练后会自动出现在这里。</p>}
      {history.length > 0 && <div className="history-block"><small className="block-label">最近表现</small>{history.map((session) => {
        const item = session.exercises.find((entry) => entry.exerciseId === exercise.id)
        return <div className="history-row" key={session.id}><span>{formatDateCN(session.endedAt)}</span><strong>{item?.sets.filter((set) => set.completed && !set.warmup).map((set) => `${set.weight}×${set.reps}`).join(' / ')}</strong></div>
      })}</div>}
    </section>
  </Modal>
}

function CustomExerciseForm({ onClose }: { onClose: () => void }) {
  const { saveCustomExercise } = useApp()
  const [name, setName] = useState('')
  const [equipment, setEquipment] = useState<Equipment>('哑铃')
  const [muscle, setMuscle] = useState<MuscleId>('chest_mid')
  const [instructions, setInstructions] = useState('')
  const save = () => {
    if (!name.trim()) return
    const lines = instructions.split('\n').map((line) => line.trim()).filter(Boolean)
    saveCustomExercise({
      id: uid('custom'), name: name.trim(), shortName: name.trim(), equipment, primaryMuscles: [muscle], secondaryMuscles: [],
      difficulty: '入门', animation: 'press',
      instructions: lines.length ? lines : ['保持动作稳定，在可控制范围内完成。'],
      mistakes: ['避免使用无法控制且影响动作稳定的重量。'], custom: true,
    })
    onClose()
  }
  return <Modal title="自定义动作" onClose={onClose}><div className="form-stack">
    <Field label="动作名称"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="输入你的常用动作" /></Field>
    <Field label="器械"><select value={equipment} onChange={(e) => setEquipment(e.target.value as Equipment)}>{equipmentOptions.map((item) => <option key={item}>{item}</option>)}</select></Field>
    <Field label="主要目标肌"><select value={muscle} onChange={(e) => setMuscle(e.target.value as MuscleId)}>{MUSCLE_GROUPS.map((group) => <optgroup label={group.label} key={group.id}>{musclesOfGroup(group.id).map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</optgroup>)}</select></Field>
    <Field label="动作要领" hint="每行一条，之后仍可在动作详情里继续修改"><textarea rows={4} value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="写下姿势、轨迹和注意事项" /></Field>
    <button className="primary-button full-width" disabled={!name.trim()} onClick={save}>保存动作</button>
  </div></Modal>
}

export function ExercisesPage() {
  const { exercises, data } = useApp()
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState<MuscleId | null>(null)
  const [groupFilter, setGroupFilter] = useState<MuscleGroup | null>(null)
  const [equipment, setEquipment] = useState<Equipment | null>(null)
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [selected, setSelected] = useState<Exercise | null>(null)
  const [customOpen, setCustomOpen] = useState(false)
  const [mapOpen, setMapOpen] = useState(false)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const hasFilter = !!query.trim() || !!muscle || !!groupFilter || !!equipment || favoritesOnly
  const selectMuscle = (id: MuscleId | null) => { setMuscle(id); if (id) { setGroupFilter(null); setEquipment(null); setFavoritesOnly(false) } }
  const selectGroup = (group: MuscleGroup | null) => { setGroupFilter(group); setMuscle(null) }

  const filtered = useMemo(() => exercises.filter((exercise) => {
    const text = query.trim()
    const textMatch = !text || exercise.name.includes(text) || exercise.shortName.includes(text) || exercise.equipment.includes(text) || exercise.primaryMuscles.some((id) => muscleName(id).includes(text) || muscleShort(id).includes(text))
    const muscleMatch = !muscle || exercise.primaryMuscles.includes(muscle) || exercise.secondaryMuscles.includes(muscle)
    const groupMatch = !groupFilter || exerciseGroup(exercise) === groupFilter
    const equipmentMatch = !equipment || exercise.equipment === equipment
    const favoriteMatch = !favoritesOnly || data.favorites.includes(exercise.id)
    return textMatch && muscleMatch && groupMatch && equipmentMatch && favoriteMatch
  }), [exercises, query, muscle, groupFilter, equipment, favoritesOnly, data.favorites])

  const grouped = useMemo(() => {
    if (muscle) return [{ key: 'result', label: muscleName(muscle) + ' · 相关动作', hint: '', items: filtered }]
    return EXERCISE_GROUPS
      .map((group) => ({
        key: group,
        label: muscleGroupLabel(group),
        hint: MUSCLE_GROUPS.find((item) => item.id === group)?.hint ?? '',
        items: filtered.filter((exercise) => exerciseGroup(exercise) === group),
      }))
      .filter((section) => section.items.length > 0)
  }, [filtered, muscle])

  // 搜索或筛选时自动展开结果；无筛选浏览时保持手动折叠
  useEffect(() => {
    if (!hasFilter) return
    const next: Record<string, boolean> = {}
    grouped.forEach((section) => { next[section.key] = true })
    setExpanded(next)
  }, [query, muscle, groupFilter, equipment, favoritesOnly])

  const allExpanded = grouped.length > 0 && grouped.every((section) => expanded[section.key])
  const toggleAll = () => {
    const next: Record<string, boolean> = {}
    grouped.forEach((section) => { next[section.key] = !allExpanded })
    setExpanded(next)
  }

  return <div className="page exercises-page">
    <PageHeader eyebrow="EXERCISE LIBRARY" title="动作库" action={<button className="round-action" onClick={() => setCustomOpen(true)} aria-label="自定义动作"><Plus size={20} /></button>} />
    <p className="page-intro">共 {exercises.length} 个动作 · 按部位与器械分类，可折叠浏览；点开动作可修改要领并记录你的训练习惯。</p>
    <div className="search-box"><Search size={18} /><input placeholder="搜索动作名称、肌肉或器械" value={query} onChange={(e) => setQuery(e.target.value)} />{query && <button onClick={() => setQuery('')}>清除</button>}</div>
    <button className={`map-toggle ${mapOpen ? 'open' : ''}`} onClick={() => setMapOpen(!mapOpen)} aria-expanded={mapOpen}>
      <span className="map-toggle-icon"><Dumbbell size={17} /></span>
      <span className="map-toggle-text"><strong>人体肌肉图筛选</strong><small>{muscle ? `已选：${muscleName(muscle)}` : '点按全身 58 块肌肉（含深层），找对应动作'}</small></span>
      {muscle && <i className="map-toggle-clear" onClick={(event) => { event.stopPropagation(); selectMuscle(null) }}>清除</i>}
      <ChevronDown size={18} className={mapOpen ? 'rotated' : ''} />
    </button>
    {mapOpen && <div className="map-panel"><MuscleMap selected={muscle} onSelect={selectMuscle} /></div>}
    <div className="filter-row group-filter-row">{EXERCISE_GROUPS.map((group) => <button key={group} className={groupFilter === group ? 'active' : ''} onClick={() => selectGroup(groupFilter === group ? null : group)}>{group}</button>)}</div>
    <div className="filter-row">{equipmentOptions.map((item) => <button key={item} className={equipment === item ? 'active' : ''} onClick={() => setEquipment(equipment === item ? null : item)}>{item}</button>)}<button className={favoritesOnly ? 'active' : ''} onClick={() => setFavoritesOnly(!favoritesOnly)}><Bookmark size={13} /> 收藏</button></div>
    <div className="section-heading compact">
      <div><h2>{muscle ? `${muscleName(muscle)}动作` : groupFilter ? `${muscleGroupLabel(groupFilter)}动作` : '全部动作'}</h2><p>{filtered.length} 个结果{hasFilter ? ' · 已自动展开' : ''}</p></div>
      {grouped.length > 1 && <button className="text-link" onClick={toggleAll}>{allExpanded ? '全部收起' : '全部展开'}</button>}
    </div>
    {grouped.length ? <div className="exercise-groups">{grouped.map((section) => {
      const open = !!expanded[section.key]
      return <div className={`exercise-group ${open ? 'open' : ''}`} key={section.key}>
        <button className="exercise-group-heading" onClick={() => setExpanded((current) => ({ ...current, [section.key]: !open }))} aria-expanded={open}>
          <span className="group-heading-main"><strong>{section.label}</strong>{section.hint && <small>{section.hint}</small>}</span>
          <span className="group-heading-hint">{open ? '点击收起' : '点击展开'}</span>
          <span className="group-heading-count">{section.items.length} 个</span>
          <ChevronDown size={18} className={open ? 'rotated' : ''} />
        </button>
        {open && <div className="exercise-list">{section.items.map((exercise, index) => {
          const exerciseNote = data.exerciseNotes[exercise.id]
          const hasNote = !!exerciseNote && (!!exerciseNote.cues.trim() || exerciseNote.logs.length > 0)
          return <button className="exercise-card" key={exercise.id} onClick={() => setSelected(exercise)}>
            <span className="exercise-number">{String(index + 1).padStart(2, '0')}</span>
            <span className="exercise-card-main"><strong>{exercise.name}{hasNote && <i className="note-dot">笔记</i>}{exercise.custom && <i className="custom-dot">自定义</i>}</strong><small>{exercise.primaryMuscles.map(muscleShort).join(' · ')}{exercise.secondaryMuscles.length > 0 ? ` · 协同 ${exercise.secondaryMuscles.slice(0, 2).map(muscleShort).join('/')}` : ''}</small></span>
            <span className="equipment-pill">{exercise.equipment}</span><ChevronRight size={17} />
          </button>
        })}</div>}
      </div>
    })}</div> : <EmptyState icon={<Dumbbell size={26} />} title="没有匹配的动作" detail="换一个肌肉或器械条件，也可以创建自己的动作。" action={<button className="secondary-button" onClick={() => { setQuery(''); setMuscle(null); setGroupFilter(null); setEquipment(null); setFavoritesOnly(false) }}>清空筛选</button>} />}
    {selected && <ExerciseDetail exercise={selected} onClose={() => setSelected(null)} />}
    {customOpen && <CustomExerciseForm onClose={() => setCustomOpen(false)} />}
  </div>
}
