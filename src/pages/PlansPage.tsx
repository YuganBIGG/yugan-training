import { CalendarPlus, CheckCircle2, ChevronRight, Clock3, Copy, Dumbbell, Pencil, Play, Plus, TimerReset, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ExercisePicker } from '../components/ExercisePicker'
import { ConfirmDialog, EmptyState, Field, Modal, PageHeader, Segmented } from '../components/UI'
import { useApp } from '../store/AppStore'
import { formatReadyAt, formatWaitTime, getGroupRecovery, getTemplateStatus, GROUP_ORDER } from '../lib/schedule'
import { uid } from '../lib/utils'
import type { ScheduleMode, WorkoutTemplate } from '../types'

const weekdayLabels = ['日', '一', '二', '三', '四', '五', '六']
const recoveryPresets = [24, 48, 72, 96]

function PlanEditor({ initial, onClose }: { initial: WorkoutTemplate; onClose: () => void }) {
  const { exercises, saveTemplate, data } = useApp()
  const [draft, setDraft] = useState(initial)
  const [picker, setPicker] = useState(false)
  const intervalMode = data.settings.scheduleMode === 'interval'
  const update = (patch: Partial<WorkoutTemplate>) => setDraft((current) => ({ ...current, ...patch }))
  return <Modal title={initial.name ? '编辑训练计划' : '新建训练计划'} onClose={onClose} wide>
    <div className="form-stack">
      <Field label="计划名称"><input value={draft.name} placeholder="例如：胸部与肩部" onChange={(e) => update({ name: e.target.value })} /></Field>
      <Field label="简短说明"><input value={draft.description} placeholder="例如：推类动作与核心" onChange={(e) => update({ description: e.target.value })} /></Field>
      <Field label="安排到星期" hint={intervalMode ? '当前排期方式是“按恢复间隔”，星期设置暂不生效，可保留用于以后切换。' : undefined}><div className="weekday-picker">{weekdayLabels.map((label, day) => <button type="button" key={label} className={draft.weekdays.includes(day) ? 'active' : ''} onClick={() => update({ weekdays: draft.weekdays.includes(day) ? draft.weekdays.filter((d) => d !== day) : [...draft.weekdays, day] })}>{label}</button>)}</div></Field>
      <div className="editor-section-title"><strong>训练动作</strong><span>{draft.exercises.length} 个</span></div>
      <div className="plan-exercise-editor">{draft.exercises.map((plan, index) => {
        const exercise = exercises.find((item) => item.id === plan.exerciseId)
        return <div className="plan-edit-card" key={plan.id}>
          <div className="plan-edit-title"><span>{String(index + 1).padStart(2, '0')}</span><strong>{exercise?.name ?? '未知动作'}</strong><button onClick={() => update({ exercises: draft.exercises.filter((item) => item.id !== plan.id) })}><Trash2 size={16} /></button></div>
          <div className="plan-numbers">
            <label>组数<input type="number" min="1" max="20" value={plan.targetSets} onChange={(e) => setDraft((current) => ({ ...current, exercises: current.exercises.map((item) => item.id === plan.id ? { ...item, targetSets: Math.max(1, +e.target.value) } : item) }))} /></label>
            <label>次数下限<input type="number" min="1" value={plan.repMin} onChange={(e) => setDraft((current) => ({ ...current, exercises: current.exercises.map((item) => item.id === plan.id ? { ...item, repMin: Math.max(1, +e.target.value) } : item) }))} /></label>
            <label>次数上限<input type="number" min="1" value={plan.repMax} onChange={(e) => setDraft((current) => ({ ...current, exercises: current.exercises.map((item) => item.id === plan.id ? { ...item, repMax: Math.max(1, +e.target.value) } : item) }))} /></label>
            <label>休息秒<input type="number" min="0" step="15" value={plan.restSeconds} onChange={(e) => setDraft((current) => ({ ...current, exercises: current.exercises.map((item) => item.id === plan.id ? { ...item, restSeconds: Math.max(0, +e.target.value) } : item) }))} /></label>
          </div>
        </div>
      })}</div>
      <button className="secondary-button full-width" onClick={() => setPicker(true)}><Plus size={17} /> 添加动作</button>
      <button className="primary-button full-width" disabled={!draft.name.trim() || !draft.exercises.length} onClick={() => { saveTemplate({ ...draft, updatedAt: new Date().toISOString() }); onClose() }}>保存训练计划</button>
    </div>
    {picker && <ExercisePicker onClose={() => setPicker(false)} onSelect={(exerciseId) => update({ exercises: [...draft.exercises, { id: uid('plan'), exerciseId, targetSets: 3, repMin: 8, repMax: 12, targetRir: 2, restSeconds: 90, note: '' }] })} />}
  </Modal>
}

export function PlansPage({ onStart }: { onStart: (templateId: string) => void }) {
  const { data, exercises, deleteTemplate, saveTemplate, updateSettings } = useApp()
  const [editing, setEditing] = useState<WorkoutTemplate | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<WorkoutTemplate | null>(null)
  const intervalMode = data.settings.scheduleMode === 'interval'
  const recovery = useMemo(() => getGroupRecovery(data, exercises), [data, exercises])
  const statusById = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getTemplateStatus>>()
    data.templates.forEach((template) => { map.set(template.id, getTemplateStatus(template, exercises, recovery, data.sessions)) })
    return map
  }, [data.templates, exercises, recovery, data.sessions])
  const blank = (): WorkoutTemplate => ({ id: uid('template'), name: '', description: '', weekdays: [], exercises: [], updatedAt: new Date().toISOString() })

  return <div className="page">
    <PageHeader eyebrow="MY ROUTINE" title="训练计划" action={<button className="round-action" onClick={() => setEditing(blank())}><Plus size={20} /></button>} />
    <p className="page-intro">把常练的安排保存下来，支持固定星期，也支持按部位恢复间隔自动轮换。</p>

    <section className="schedule-card">
      <div className="schedule-heading"><h2><TimerReset size={18} /> 排期方式</h2></div>
      <Segmented value={data.settings.scheduleMode} onChange={(mode) => updateSettings({ scheduleMode: mode as ScheduleMode })} options={[
        { value: 'weekday', label: '按星期' }, { value: 'interval', label: '按恢复间隔' },
      ]} />
      <p className="muted-text">{intervalMode
        ? '自动推荐今天该练哪个模板：只有目标部位都恢复够了才会安排，练过的模板会自动排到后面。这里按「部位」保守排期；精确到每块肌肉的疲劳与恢复时间，见底部「恢复」页。'
        : '到固定的星期几就练对应模板；没有安排的日子可以自由训练。'}</p>
      {intervalMode && <div className="recovery-settings">
        <div className="recovery-settings-title"><strong>各部位恢复间隔</strong><span>训练后至少间隔多久再安排同一部位</span></div>
        {GROUP_ORDER.map((group) => <div className="recovery-setting-row" key={group}>
          <span className="recovery-group">{group}</span>
          <div className="recovery-presets">{recoveryPresets.map((hours) => <button key={hours} className={(data.settings.recoveryHours[group] ?? 48) === hours ? 'active' : ''} onClick={() => updateSettings({ recoveryHours: { ...data.settings.recoveryHours, [group]: hours } })}>{hours}h</button>)}</div>
          <input type="number" min="1" max="240" value={data.settings.recoveryHours[group] ?? 48} aria-label={`${group}恢复间隔小时`} onChange={(event) => updateSettings({ recoveryHours: { ...data.settings.recoveryHours, [group]: Math.max(1, +event.target.value || 1) } })} />
        </div>)}
      </div>}
    </section>

    {data.templates.length ? <div className="template-list">{data.templates.map((template, index) => {
      const status = statusById.get(template.id)
      return <article className="template-card" key={template.id}>
        <div className="template-accent">{(index + 1).toString().padStart(2, '0')}</div>
        <div className="template-heading"><div><h2>{template.name}</h2><p>{template.description || '自定义训练计划'}</p></div><button className="icon-button" onClick={() => setEditing(template)}><Pencil size={17} /></button></div>
        <div className="template-meta"><span><Dumbbell size={14} /> {template.exercises.length} 个动作</span><span>{template.exercises.reduce((sum, item) => sum + item.targetSets, 0)} 组</span></div>
        {intervalMode && status ? <div className={`template-status ${status.ready ? 'ready' : 'waiting'}`}>
          {status.ready
            ? <><CheckCircle2 size={15} /><span>现在可以练 · 涉及 {status.groups.join('、')}</span></>
            : <><Clock3 size={15} /><span>{status.blockingGroup}还需恢复 {formatWaitTime(status.remainingMs)} · 预计 {formatReadyAt(status.readyAt)} 后可练</span></>}
        </div> : <div className="template-weekdays">{weekdayLabels.map((label, day) => <span key={label} className={template.weekdays.includes(day) ? 'active' : ''}>{label}</span>)}</div>}
        {intervalMode && status && <div className="template-exercises">{status.groups.map((group) => <span key={group}>{group}部</span>)}</div>}
        {!intervalMode && <div className="template-exercises">{template.exercises.slice(0, 3).map((plan) => <span key={plan.id}>{exercises.find((e) => e.id === plan.exerciseId)?.shortName}</span>)}{template.exercises.length > 3 && <span>+{template.exercises.length - 3}</span>}</div>}
        <div className="template-actions">
          <button className="primary-button" onClick={() => onStart(template.id)}><Play size={16} fill="currentColor" /> 开始</button>
          <button className="icon-text-button" onClick={() => saveTemplate({ ...template, id: uid('template'), name: `${template.name} 副本`, updatedAt: new Date().toISOString() })}><Copy size={15} /> 复制</button>
          <button className="icon-text-button danger-text" onClick={() => setDeleteTarget(template)}><Trash2 size={15} /> 删除</button>
        </div>
      </article>
    })}</div> : <EmptyState icon={<CalendarPlus size={28} />} title="还没有训练计划" detail="新建计划并添加动作，就能在今日页面一键开始。" action={<button className="primary-button" onClick={() => setEditing(blank())}>新建计划</button>} />}
    <button className="text-link center-link" onClick={() => setEditing(blank())}>创建新的训练模板 <ChevronRight size={16} /></button>
    {editing && <PlanEditor initial={editing} onClose={() => setEditing(null)} />}
    {deleteTarget && <ConfirmDialog title={`删除“${deleteTarget.name}”？`} detail="历史训练记录不会删除，只是不再显示这个计划模板。" confirmLabel="删除计划" cancelLabel="保留" danger
      onConfirm={() => { deleteTemplate(deleteTarget.id); setDeleteTarget(null) }} onCancel={() => setDeleteTarget(null)} />}
  </div>
}
