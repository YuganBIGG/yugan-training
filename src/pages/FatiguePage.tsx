import { Activity, Check, ChevronDown, ChevronRight, Flame, HeartPulse, Info, RotateCcw, Sparkles, Undo2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { AnatomyMap, fatigueColor } from '../components/AnatomyMap'
import { EmptyState, PageHeader } from '../components/UI'
import { MUSCLES, MUSCLE_GROUPS, muscleGroup, muscleGroupLabel, muscleName, muscleShort, musclesOfGroup } from '../data/muscles'
import { getRecoveryReference, RECOVERY_SCIENCE_NOTES } from '../data/recovery'
import {
  describeFatigueSource, FATIGUE, FATIGUE_LEVELS, fatigueLevel, getFatigueAdvice, getFatigueOverview,
  getFatigueProjection, getMuscleFatigue, type MuscleFatigueInfo,
} from '../lib/fatigue'
import { formatCompactWait, formatWaitTime } from '../lib/schedule'
import { formatDateCN } from '../lib/utils'
import { useApp } from '../store/AppStore'
import type { MuscleGroup, MuscleId } from '../types'

const PROJECTIONS = [
  { hours: 0, label: '现在' }, { hours: 12, label: '+12h' }, { hours: 24, label: '+24h' }, { hours: 48, label: '+48h' }, { hours: 72, label: '+72h' },
]

const levelStyle = (level: MuscleFatigueInfo['level']) => ({ color: FATIGUE_LEVELS[level].color })

function MuscleDetail({ info, exercises, projectedValue, onRelease, onClose }: {
  info: MuscleFatigueInfo
  exercises: ReturnType<typeof useApp>['exercises']
  projectedValue?: number
  onRelease: () => void
  onClose: () => void
}) {
  const level = fatigueLevel(projectedValue ?? info.value)
  const value = projectedValue ?? info.value
  return <div className="fatigue-detail">
    <div className="fatigue-detail-head">
      <div>
        <strong>{muscleName(info.muscle)}</strong>
        <small>{muscleGroupLabel(muscleGroup(info.muscle))} · 参考恢复 {info.range || `${info.recoveryHours}h`}（当前按 {info.recoveryHours}h 计算）</small>
      </div>
      <button className="mini-link" onClick={onClose}>收起</button>
    </div>
    <div className="fatigue-detail-score">
      <span className="fatigue-score-value" style={levelStyle(level)}>{Math.round(value)}</span>
      <span className="fatigue-score-meta">
        <i className="level-dot" style={{ background: FATIGUE_LEVELS[level].color }} />
        {FATIGUE_LEVELS[level].label} · {FATIGUE_LEVELS[level].hint}
      </span>
      <span className="fatigue-meter"><i style={{ width: `${Math.min(100, value)}%`, background: fatigueColor(value) }} /></span>
    </div>
    <p className="fatigue-detail-source">{info.ready ? '当前已恢复到可训练水平。' : `按当前衰减速度，预计还需 ${formatWaitTime(info.remainingMs)} 恢复到基本恢复线以下。`} 疲劳来源：{describeFatigueSource(info, exercises)}。</p>
    <div className="release-box">
      <strong><Sparkles size={14} /> 松解与主动恢复建议</strong>
      <ul>{info.releaseTips.map((tip) => <li key={tip}>{tip}</li>)}</ul>
      <small>松解可缓解紧张与酸痛感，但对肌力恢复的作用有限，仍需睡眠与营养配合；记录松解后疲劳值下降约 15%。</small>
      <button className="primary-button small" onClick={onRelease}><Check size={15} /> 我已完成松解</button>
    </div>
  </div>
}

function RecoverySettings({ onDone }: { onDone: () => void }) {
  const { data, updateSettings } = useApp()
  const [openGroup, setOpenGroup] = useState<MuscleGroup | null>('胸')
  const setHours = (muscle: MuscleId, hours: number | null) => {
    const next = { ...data.settings.muscleRecoveryHours }
    if (hours === null) delete next[muscle]
    else next[muscle] = Math.max(6, Math.min(240, Math.round(hours)))
    updateSettings({ muscleRecoveryHours: next })
  }
  return <div className="recovery-config">
    <p className="muted-text">每块肌肉的恢复时长决定了疲劳衰减半衰期（半衰期 = 恢复时长 ÷ 2）。下面是内置参考值与自定义入口，恢复慢时可适当调高。</p>
    {MUSCLE_GROUPS.map((group) => {
      const open = openGroup === group.id
      return <div className={`recovery-group-block ${open ? 'open' : ''}`} key={group.id}>
        <button className="recovery-group-toggle" onClick={() => setOpenGroup(open ? null : group.id)}>
          <span><strong>{group.label}</strong><small>{group.hint}</small></span>
          <ChevronDown size={17} className={open ? 'rotated' : ''} />
        </button>
        {open && <div className="recovery-group-list">{musclesOfGroup(group.id).map((muscle) => {
          const reference = getRecoveryReference(muscle.id)
          const custom = data.settings.muscleRecoveryHours[muscle.id]
          const value = custom ?? reference.hours
          return <div className="recovery-muscle-row" key={muscle.id}>
            <div><strong>{muscle.name}</strong><small>{reference.range} · {reference.basis}</small></div>
            <div className="recovery-hours-input">
              <input type="number" min={6} max={240} value={value} aria-label={`${muscle.name}恢复小时`}
                onChange={(event) => setHours(muscle.id, Number(event.target.value) || reference.hours)} />
              <span>h</span>
              {custom !== undefined && <button title="恢复参考值" onClick={() => setHours(muscle.id, null)}><RotateCcw size={13} /></button>}
            </div>
          </div>
        })}</div>}
      </div>
    })}
    <button className="secondary-button full-width" onClick={onDone}>完成设置</button>
  </div>
}

export function FatiguePage() {
  const { data, exercises, logRelease, removeRelease } = useApp()
  const [timestamp, setTimestamp] = useState(() => Date.now())
  const [offset, setOffset] = useState(0)
  const [selected, setSelected] = useState<MuscleId | null>(null)
  const [listFilter, setListFilter] = useState<'all' | 'active' | 'fresh'>('active')
  const [openRow, setOpenRow] = useState<MuscleId | null>(null)
  const [configOpen, setConfigOpen] = useState(false)
  const [toast, setToast] = useState('')

  useEffect(() => {
    const timer = window.setInterval(() => setTimestamp(Date.now()), 30000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => { if (toast) { const timer = window.setTimeout(() => setToast(''), 2400); return () => window.clearTimeout(timer) } }, [toast])

  const map = useMemo(() => getMuscleFatigue(data, exercises, timestamp), [data, exercises, timestamp])
  const overview = useMemo(() => getFatigueOverview(map), [map])
  const advice = useMemo(() => getFatigueAdvice(map), [map])
  const projected = useMemo(() => offset === 0 ? null : getFatigueProjection(data, exercises, timestamp, offset), [data, exercises, timestamp, offset])
  const heatValues = useMemo(() => {
    if (projected) return projected
    return Object.fromEntries(MUSCLES.map((muscle) => [muscle.id, map[muscle.id].value])) as Record<MuscleId, number>
  }, [projected, map])

  const sorted = useMemo(() => MUSCLES.map((muscle) => map[muscle.id]).sort((a, b) => b.value - a.value), [map])
  const filtered = sorted.filter((item) => listFilter === 'all' || (listFilter === 'active' ? item.value >= FATIGUE.readyThreshold : item.value < FATIGUE.readyThreshold))
  const selectedInfo = selected ? map[selected] : null
  const released = (muscle: MuscleId) => {
    logRelease(muscle, '完成松解')
    setToast(`已记录${muscleShort(muscle)}松解，疲劳下降约 ${Math.round(FATIGUE.releaseRelief * 100)}%`)
  }
  const recentReleases = data.releaseLogs.slice(0, 4)

  return <div className="page fatigue-page">
    <PageHeader eyebrow="RECOVERY" title="肌肉疲劳" action={<button className="round-action subtle" onClick={() => setConfigOpen((value) => !value)} aria-label="恢复时间设置"><HeartPulse size={20} /></button>} />
    <p className="page-intro">按每个动作的主要目标肌与协同肌累加负荷，再按科学参考的恢复时长随时间衰减。点按图中肌肉查看来源与松解建议。</p>

    <section className={`fatigue-hero tone-${advice.tone}`}>
      <div className="fatigue-hero-ring" style={{ background: `conic-gradient(${FATIGUE_LEVELS[overview.level].color} ${overview.averageRecovery * 3.6}deg, rgba(255,255,255,0.14) 0deg)` }}>
        <div><strong>{overview.averageRecovery}<small>%</small></strong><span>整体恢复度</span></div>
      </div>
      <div className="fatigue-hero-body">
        <span className="hero-label"><Activity size={14} /> 当前状态</span>
        <h2>{advice.title}</h2>
        <p>{advice.detail}</p>
        <div className="fatigue-hero-tags">
          {advice.suggested.length > 0 && <span className="tag good">可练 {advice.suggested.join(' · ')}</span>}
          {advice.avoid.length > 0 && <span className="tag warn">疲劳 {advice.avoid.join(' · ')}</span>}
        </div>
      </div>
    </section>

    {!overview.trainedCount ? <EmptyState icon={<Activity size={26} />} title="还没有疲劳数据" detail="完成一次训练后，这里会自动生成全身肌肉疲劳热力图、恢复倒计时与松解建议。" /> : <>
      <section className="fatigue-map-card">
        <div className="fatigue-map-head">
          <div><h2>全身疲劳预览</h2><small>{offset === 0 ? `更新于 ${new Date(timestamp).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}` : `预测 ${offset} 小时后的分布（假设期间不训练）`}</small></div>
          <div className="fatigue-projection" role="tablist" aria-label="时间投影">
            {PROJECTIONS.map((item) => <button key={item.hours} className={offset === item.hours ? 'active' : ''} onClick={() => setOffset(item.hours)}>{item.label}</button>)}
          </div>
        </div>
        {offset > 0 && <div className="fatigue-projection-note"><Info size={14} /> 预测基于指数衰减，实际恢复受睡眠、饮食与个人体质影响。</div>}
        <AnatomyMap mode="fatigue" fatigue={heatValues} selected={selected} onSelect={setSelected} autoSwitchSide={false} />
        <div className="heat-legend">
          <span>已恢复</span>
          <i className="heat-gradient" />
          <span>高度疲劳</span>
          <div className="heat-ticks"><span>0</span><span>30</span><span>60</span><span>100</span></div>
        </div>
        <div className="heat-summary">
          <div><strong>{overview.fresh}</strong><span>已恢复</span></div>
          <div><strong>{overview.mild}</strong><span>轻度</span></div>
          <div><strong>{overview.moderate}</strong><span>中度</span></div>
          <div><strong>{overview.highCount}</strong><span>高疲劳</span></div>
        </div>
        {selectedInfo && <MuscleDetail info={selectedInfo} exercises={exercises} projectedValue={offset > 0 ? projected?.[selectedInfo.muscle] : undefined} onRelease={() => released(selectedInfo.muscle)} onClose={() => setSelected(null)} />}
      </section>

      <div className="section-heading">
        <div><p className="eyebrow">MUSCLE STATUS</p><h2>各肌肉疲劳与恢复</h2></div>
        <span className="section-count">{overview.top.length} 块需关注</span>
      </div>
      <div className="filter-row group-filter-row fatigue-filter">
        {([['active', '疲劳中'], ['fresh', '已恢复'], ['all', '全部']] as const).map(([value, label]) => <button key={value} className={listFilter === value ? 'active' : ''} onClick={() => setListFilter(value)}>{label}</button>)}
      </div>
      <div className="fatigue-list">{filtered.map((info) => {
        const open = openRow === info.muscle
        const level = info.level
        return <div className={`fatigue-row ${open ? 'open' : ''} ${info.ready ? 'is-ready' : ''}`} key={info.muscle}>
          <button className="fatigue-row-main" onClick={() => { setOpenRow(open ? null : info.muscle); setSelected(info.muscle) }}>
            <span className="fatigue-row-name"><strong>{muscleShort(info.muscle)}</strong><small>{muscleName(info.muscle)}</small></span>
            <span className="fatigue-row-bar"><i style={{ width: `${Math.min(100, info.value)}%`, background: fatigueColor(info.value) }} /></span>
            <span className="fatigue-row-value" style={levelStyle(level)}>{Math.round(info.value)}</span>
            <span className="fatigue-row-state">{info.ready ? '已恢复' : `还需 ${formatCompactWait(info.remainingMs)}`}</span>
            <ChevronDown size={16} className={open ? 'rotated' : ''} />
          </button>
          {open && <MuscleDetail info={info} exercises={exercises} projectedValue={offset > 0 ? projected?.[info.muscle] : undefined} onRelease={() => released(info.muscle)} onClose={() => setOpenRow(null)} />}
        </div>
      })}</div>
      {!filtered.length && <p className="muted-text fatigue-empty">这个分类下暂时没有肌肉，换个筛选看看。</p>}

      <div className="section-heading"><div><p className="eyebrow">MOBILITY</p><h2>松解记录</h2></div><span className="section-count">{data.releaseLogs.length} 条</span></div>
      {recentReleases.length ? <div className="release-log-list">{recentReleases.map((log) => <div className="release-log" key={log.id}>
        <Check size={15} />
        <span><strong>{muscleShort(log.muscle)}</strong> · {formatDateCN(log.at)} {new Date(log.at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</span>
        <button onClick={() => removeRelease(log.id)} aria-label="撤销这条松解记录"><Undo2 size={15} /></button>
      </div>)}</div> : <p className="muted-text">做完拉伸或泡沫轴放松后，在上方肌肉详情里点“我已完成松解”，疲劳值会下降约 15%。</p>}

      <button className="insight-card fatigue-config-toggle" onClick={() => setConfigOpen((value) => !value)}>
        <span className="insight-icon hold"><Flame size={20} /></span>
        <span><small>SCIENCE · 恢复时长依据</small><strong>查看科学依据与自定义恢复时间</strong><p>三角肌约 24–36h，背阔肌 48–72h，股四头肌与腘绳肌 48–72h，可逐块调整。</p></span>
        <ChevronRight size={18} className={configOpen ? 'rotated' : ''} />
      </button>
      {configOpen && <section className="fatigue-science-card">
        <h3><Info size={16} /> 模型说明</h3>
        <ul>{RECOVERY_SCIENCE_NOTES.map((note) => <li key={note}>{note}</li>)}</ul>
        <p className="muted-text">本功能用于训练安排参考，不是医学诊断；若出现持续疼痛、麻木或明显功能受限，请咨询医生或康复师。</p>
        <RecoverySettings onDone={() => setConfigOpen(false)} />
      </section>}
    </>}
    {toast && <div className="toast-message">{toast}</div>}
  </div>
}
