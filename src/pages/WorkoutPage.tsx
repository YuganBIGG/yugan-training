import { Activity, Check, CheckCheck, ChevronDown, ChevronUp, Clock3, Dumbbell, Minus, MoreHorizontal, Pencil, Plus, TimerReset, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { fatigueColor, fatigueTextColor } from '../components/AnatomyMap'
import { ExercisePicker } from '../components/ExercisePicker'
import { ConfirmDialog, Modal } from '../components/UI'
import { muscleShort } from '../data/muscles'
import { FATIGUE, getMuscleFatigue, getWorkoutMuscleLoads } from '../lib/fatigue'
import { formatCompactWait } from '../lib/schedule'
import { formatTimer, formatVolume, uid } from '../lib/utils'
import { useApp } from '../store/AppStore'
import type { WorkoutDraft, WorkoutExercise, WorkoutSet } from '../types'

interface RestState { endsAt: number; duration: number; name: string }

export function WorkoutPage({ onClose, onFinished }: { onClose: () => void; onFinished: () => void }) {
  const { data, exercises, updateData, finishWorkout } = useApp()
  const draft = data.draft
  const [picker, setPicker] = useState(false)
  const [finishOpen, setFinishOpen] = useState(false)
  const [closeOpen, setCloseOpen] = useState(false)
  const [abandonConfirm, setAbandonConfirm] = useState(false)
  const [removeTarget, setRemoveTarget] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [rest, setRest] = useState<RestState | null>(null)
  const [remaining, setRemaining] = useState(0)
  const [toast, setToast] = useState('')
  const wakeLock = useRef<{ release: () => Promise<void> } | null>(null)

  useEffect(() => {
    const update = () => setElapsed(draft ? Math.max(0, Math.round((Date.now() - new Date(draft.startedAt).getTime()) / 1000)) : 0)
    update(); const timer = window.setInterval(update, 1000)
    return () => window.clearInterval(timer)
  }, [draft?.startedAt])

  useEffect(() => {
    if (!rest) return
    const tick = () => {
      const value = Math.max(0, Math.ceil((rest.endsAt - Date.now()) / 1000))
      setRemaining(value)
      if (value <= 0) {
        navigator.vibrate?.([180, 80, 180])
        setRest(null); setToast('休息结束，开始下一组吧')
      }
    }
    tick(); const timer = window.setInterval(tick, 250)
    return () => window.clearInterval(timer)
  }, [rest])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 2400)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    const nav = navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> } }
    if (data.settings.keepScreenOn && nav.wakeLock) nav.wakeLock.request('screen').then((lock) => { wakeLock.current = lock }).catch(() => undefined)
    return () => { wakeLock.current?.release().catch(() => undefined); wakeLock.current = null }
  }, [data.settings.keepScreenOn])

  const completedCount = useMemo(() => draft?.exercises.reduce((sum, item) => sum + item.sets.filter((set) => set.completed).length, 0) ?? 0, [draft])
  const completedVolume = useMemo(() => draft?.exercises.reduce((total, item) => total + item.sets.reduce((sum, set) => sum + (set.completed && !set.warmup ? set.weight * set.reps : 0), 0), 0) ?? 0, [draft])
  const sessionLoads = useMemo(() => draft ? getWorkoutMuscleLoads(draft, exercises) : [], [draft, exercises])
  const fatigueMap = useMemo(() => getMuscleFatigue(data, exercises, Date.now()), [data, exercises])
  const baselineMap = useMemo(() => getMuscleFatigue({ ...data, draft: null }, exercises, Date.now()), [data, exercises])
  if (!draft) return null
  const primaryCount = sessionLoads.filter((item) => item.role === 'primary').length
  const showSessionFatigue = sessionLoads.length > 0

  const updateDraft = (updater: (current: WorkoutDraft) => WorkoutDraft) => updateData((current) => current.draft ? { ...current, draft: updater(current.draft) } : current)
  const updateExercise = (id: string, updater: (item: WorkoutExercise) => WorkoutExercise) => updateDraft((current) => ({ ...current, exercises: current.exercises.map((item) => item.id === id ? updater(item) : item) }))
  const updateSet = (exerciseId: string, setId: string, patch: Partial<WorkoutSet>) => updateExercise(exerciseId, (item) => ({ ...item, sets: item.sets.map((set) => set.id === setId ? { ...set, ...patch } : set) }))
  const startRest = (exerciseId: string) => {
    if (!data.settings.restTimerEnabled) return
    const exercise = exercises.find((item) => item.id === draft.exercises.find((entry) => entry.exerciseId === exerciseId)?.exerciseId)
    const plan = data.templates.find((template) => template.id === draft.templateId)?.exercises.find((item) => item.exerciseId === exercise?.id)
    const duration = plan?.restSeconds ?? 90
    if (duration > 0) setRest({ endsAt: Date.now() + duration * 1000, duration, name: exercise?.shortName ?? '组间休息' })
  }
  const toggleSet = (exerciseId: string, set: WorkoutSet) => {
    const completed = !set.completed
    updateSet(exerciseId, set.id, { completed })
    if (completed && !set.warmup) startRest(draft.exercises.find((item) => item.id === exerciseId)?.exerciseId ?? '')
  }
  const moveExercise = (index: number, direction: -1 | 1) => updateDraft((current) => {
    const next = [...current.exercises]; const target = index + direction
    if (target < 0 || target >= next.length) return current
    ;[next[index], next[target]] = [next[target], next[index]]
    return { ...current, exercises: next }
  })
  const closeLeaveModal = () => { setCloseOpen(false); setAbandonConfirm(false) }
  const abandonWorkout = () => {
    updateData((current) => ({ ...current, draft: null }))
    closeLeaveModal()
    onClose()
  }

  return <div className="workout-page">
    <header className="workout-header">
      <button className="icon-button dark-icon" onClick={() => setCloseOpen(true)}><X size={21} /></button>
      <div><strong>{draft.name}</strong><span><span className="live-dot" /> 训练中 · {formatTimer(elapsed)}</span></div>
      <button className="finish-button" disabled={!completedCount} onClick={() => setFinishOpen(true)}>完成</button>
    </header>
    <div className="workout-progress"><span style={{ width: `${Math.min(100, completedCount / Math.max(1, draft.exercises.reduce((sum, item) => sum + item.sets.length, 0)) * 100)}%` }} /></div>
    <main className="workout-content">
      <div className="workout-overview"><span><CheckCheck size={15} /> 已完成 {completedCount} 组</span><span><Dumbbell size={15} /> {formatVolume(completedVolume)} kg</span></div>
      {showSessionFatigue && <div className="session-fatigue">
        <div className="session-fatigue-head">
          <strong><Activity size={15} /> 本次训练累及的肌肉</strong>
          <span>{sessionLoads.length} 块 · 主练 {primaryCount} 块 · 协同 {sessionLoads.length - primaryCount} 块</span>
        </div>
        <div className="session-fatigue-chips">
          {sessionLoads.slice(0, 14).map((load) => {
            const info = fatigueMap[load.muscle]
            return <span key={load.muscle} className={`session-muscle-chip ${load.role}`} style={{ background: fatigueColor(info.value), color: fatigueTextColor(info.value) }}>
              <i>{load.role === 'primary' ? '主' : '协'}</i>{muscleShort(load.muscle)} {Math.round(info.value)}
            </span>
          })}
        </div>
        <p>每完成一个正式组，主练肌与协同肌都会按 RIR 强度累加疲劳；颜色越深表示当前疲劳越高，保存后进入恢复计时。</p>
      </div>}
      {draft.exercises.map((item, index) => {
        const exercise = exercises.find((entry) => entry.id === item.exerciseId)
        const isExpanded = expanded === item.id
        const cues = data.exerciseNotes[item.exerciseId]?.cues.trim()
        const primary = exercise?.primaryMuscles[0]
        const stale = primary ? baselineMap[primary] : null
        return <section className="workout-exercise" key={item.id}>
          <div className="workout-exercise-heading">
            <div className="exercise-order">{String(index + 1).padStart(2, '0')}</div>
            <div><h2>{exercise?.name ?? '未知动作'}</h2><p>{exercise?.equipment} · 目标 {data.templates.find((template) => template.id === draft.templateId)?.exercises.find((plan) => plan.exerciseId === item.exerciseId)?.repMin ?? '—'}–{data.templates.find((template) => template.id === draft.templateId)?.exercises.find((plan) => plan.exerciseId === item.exerciseId)?.repMax ?? '—'} 次</p>{stale && stale.value >= FATIGUE.mildThreshold && <span className="exercise-fatigue-inline" style={{ color: stale.value >= FATIGUE.moderateThreshold ? '#b4532a' : '#8a7a2c' }}><Activity size={12} /> {muscleShort(stale.muscle)} 练前仍疲劳 {Math.round(stale.value)}，建议先热身或降重量</span>}</div>
            <div className="exercise-order-actions"><button disabled={index === 0} onClick={() => moveExercise(index, -1)}><ChevronUp size={16} /></button><button disabled={index === draft.exercises.length - 1} onClick={() => moveExercise(index, 1)}><ChevronDown size={16} /></button></div>
          </div>
          <div className="set-table-header"><span>组</span><span>总重 kg</span><span>次数</span><span className="optional-column">RIR</span><span>完成</span></div>
          <div className="set-list">{item.sets.map((set, setIndex) => <div className={`set-row ${set.completed ? 'completed' : ''} ${set.warmup ? 'warmup' : ''}`} key={set.id}>
            <button className="set-index" onClick={() => updateSet(item.id, set.id, { warmup: !set.warmup })} title="切换热身组">{set.warmup ? '热身' : setIndex + 1}</button>
            <input aria-label="总重量" type="number" inputMode="decimal" min="0" step="0.5" value={set.weight} onFocus={(e) => e.target.select()} onChange={(e) => updateSet(item.id, set.id, { weight: Math.max(0, +e.target.value) })} />
            <input aria-label="完成次数" type="number" inputMode="numeric" min="0" value={set.reps} onFocus={(e) => e.target.select()} onChange={(e) => updateSet(item.id, set.id, { reps: Math.max(0, +e.target.value) })} />
            <input className="optional-column" aria-label="余力RIR" type="number" inputMode="numeric" min="0" max="10" placeholder="—" value={set.rir ?? ''} onFocus={(e) => e.target.select()} onChange={(e) => updateSet(item.id, set.id, { rir: e.target.value === '' ? null : Math.max(0, +e.target.value) })} />
            <button className="complete-set" onClick={() => toggleSet(item.id, set)} aria-label={set.completed ? '取消完成' : '完成本组'}><Check size={18} /></button>
          </div>)}</div>
          <div className="set-actions"><button onClick={() => updateExercise(item.id, (current) => ({ ...current, sets: [...current.sets, { ...(current.sets.at(-1) ?? { weight: 0, reps: 8, rir: 2, warmup: false }), id: uid('set'), completed: false }] }))}><Plus size={15} /> 加一组</button><button onClick={() => setExpanded(isExpanded ? null : item.id)}><MoreHorizontal size={16} /> 备注与心得{item.note.trim() ? ' · 已填写' : ''}</button></div>
          {isExpanded && <div className="exercise-extra">
            {cues && <div className="cues-hint"><Pencil size={13} /><span><strong>我的训练习惯：</strong>{cues}</span></div>}
            <label className="workout-note-field">
              <span>训练心得</span>
              <textarea rows={2} value={item.note} placeholder="今天的感觉、动作调整、下次注意什么……保存训练后会自动同步到动作库" onChange={(e) => updateExercise(item.id, (current) => ({ ...current, note: e.target.value }))} />
            </label>
            <div><button onClick={() => { const last = item.sets.at(-1); if (last) updateExercise(item.id, (current) => ({ ...current, sets: current.sets.filter((set) => set.id !== last.id) })) }}><Minus size={14} /> 删除末组</button><button className="danger-text" onClick={() => setRemoveTarget(item.id)}><Trash2 size={14} /> 移除动作</button></div>
          </div>}
        </section>
      })}
      <button className="add-workout-exercise" onClick={() => setPicker(true)}><Plus size={19} /> 添加训练动作</button>
      <p className="workout-tip"><Clock3 size={14} /> 完成正式组后自动开始休息计时，热身组不计入容量。</p>
    </main>

    {rest && <div className="rest-card"><div className="rest-ring" style={{ '--progress': `${(1 - remaining / rest.duration) * 360}deg` } as React.CSSProperties}><div><strong>{formatTimer(remaining)}</strong><span>组间休息</span></div></div><div className="rest-info"><strong>{rest.name}</strong><span>调整呼吸，准备下一组</span><div><button onClick={() => { setRest({ ...rest, endsAt: rest.endsAt + 15000, duration: rest.duration + 15 }); setRemaining((value) => value + 15) }}>+15秒</button><button onClick={() => setRest(null)}>跳过</button></div></div><TimerReset size={22} /></div>}
    {toast && <div className="toast-message">{toast}</div>}
    {picker && <ExercisePicker onClose={() => setPicker(false)} onSelect={(exerciseId) => updateDraft((current) => ({ ...current, exercises: [...current.exercises, { id: uid('workout-exercise'), exerciseId, note: '', sets: Array.from({ length: 3 }, () => ({ id: uid('set'), weight: 0, reps: 8, rir: 2, warmup: false, completed: false })) }] }))} />}
    {finishOpen && <Modal title="完成这次训练" onClose={() => setFinishOpen(false)}><div className="finish-summary"><span className="finish-icon"><CheckCheck size={30} /></span><h3>稳定完成，就是进步。</h3><p>只会保存已完成的组，未完成的预设组不会进入历史；写下的心得会同步到动作库。</p><div className="record-panel"><div><small>用时</small><strong>{formatTimer(elapsed)}</strong></div><div><small>完成组</small><strong>{completedCount}</strong></div><div><small>容量 kg</small><strong>{formatVolume(completedVolume)}</strong></div></div>
      {showSessionFatigue && <div className="finish-muscles">
        <span className="block-label">本次训练累及的肌肉 · 保存后计入恢复计时</span>
        <div className="finish-muscle-list">
          {sessionLoads.slice(0, 12).map((load) => {
            const info = fatigueMap[load.muscle]
            return <div className="finish-muscle-row" key={load.muscle}>
              <div><strong>{muscleShort(load.muscle)}</strong><em className={load.role}>{load.role === 'primary' ? '主练' : '协同'}</em><small>约 {formatCompactWait(info.remainingMs)} 恢复</small></div>
              <span className="finish-muscle-bar"><i style={{ width: `${Math.min(100, info.value)}%`, background: fatigueColor(info.value) }} /></span>
              <b>{Math.round(info.value)}</b>
            </div>
          })}
        </div>
        <p className="finish-muscles-note">恢复时长按每块肌肉的参考恢复时间指数衰减（如三角肌前束约 24 小时、背阔肌约 48–72 小时），可在「恢复」页查看全身预览与松解建议。</p>
      </div>}
      <button className="primary-button full-width" onClick={() => { finishWorkout(); setFinishOpen(false); onFinished() }}>保存训练记录</button></div></Modal>}
    {closeOpen && <Modal title="暂时离开训练？" onClose={closeLeaveModal}>
      {abandonConfirm ? <div className="form-stack">
        <p className="muted-text">确定放弃本次训练吗？本次已填写但未保存的组数不会保留，历史记录不受影响。</p>
        <button className="primary-button full-width danger-button" onClick={abandonWorkout}>确认放弃</button>
        <button className="secondary-button full-width" onClick={() => setAbandonConfirm(false)}>继续训练</button>
      </div> : <div className="form-stack">
        <p className="muted-text">选择“保存并离开”，当前训练和已填写内容会保留在本机。</p>
        <button className="primary-button full-width" onClick={() => { closeLeaveModal(); onClose() }}>保存并离开</button>
        <button className="secondary-button full-width danger-text" onClick={() => setAbandonConfirm(true)}>放弃本次训练</button>
      </div>}
    </Modal>}
    {removeTarget && <ConfirmDialog title="移除这个动作？" detail="只会从本次训练中移除，其他已记录的动作不受影响。" confirmLabel="移除动作" cancelLabel="保留" danger
      onConfirm={() => { updateDraft((current) => ({ ...current, exercises: current.exercises.filter((entry) => entry.id !== removeTarget) })); setRemoveTarget(null) }}
      onCancel={() => setRemoveTarget(null)} />}
  </div>
}
