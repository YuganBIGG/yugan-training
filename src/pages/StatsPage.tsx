import { CalendarDays, ChevronLeft, ChevronRight, Clock3, Dumbbell, Flame, Medal, TrendingUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import { fatigueColor, fatigueTextColor } from '../components/AnatomyMap'
import { EmptyState, Modal, PageHeader, Segmented } from '../components/UI'
import { MUSCLE_GROUPS, MUSCLES, muscleName, muscleShort, musclesOfGroup } from '../data/muscles'
import { getDayLoadSeries, getFatigueOverview, getMuscleFatigue } from '../lib/fatigue'
import { getExerciseRecord, getPeriodRange, sessionVolume, sessionWorkingSets, summarizeSessions, type Period } from '../lib/stats'
import { formatDateCN, formatDuration, formatVolume, localDateKey, weekdayCN } from '../lib/utils'
import { useApp } from '../store/AppStore'
import type { MuscleGroup, TrainingSession } from '../types'

function SessionDetail({ session, onClose }: { session: TrainingSession; onClose: () => void }) {
  const { exercises } = useApp()
  const date = new Date(session.endedAt)
  return <Modal title={session.name} onClose={onClose} wide>
    <p className="muted-text session-detail-date">{date.getFullYear()}年{formatDateCN(date)} {weekdayCN(date)} · 用时 {formatDuration(session.durationSeconds)}</p>
    <div className="record-panel">
      <div><small>完成组</small><strong>{sessionWorkingSets(session)}</strong></div>
      <div><small>动作数</small><strong>{session.exercises.length}</strong></div>
      <div><small>容量 kg</small><strong>{formatVolume(sessionVolume(session))}</strong></div>
    </div>
    <div className="session-detail-list">{session.exercises.map((item) => {
      const exercise = exercises.find((entry) => entry.id === item.exerciseId)
      return <div className="session-detail-exercise" key={item.id}>
        <strong>{exercise?.name ?? '未知动作'}</strong>
        <div className="set-chip-list">{item.sets.map((set, index) => <span key={set.id} className={set.warmup ? 'set-chip warmup' : 'set-chip'}>
          {set.warmup ? '热身' : index + 1} · {set.weight}kg×{set.reps}{set.rir !== null ? ` · RIR${set.rir}` : ''}
        </span>)}</div>
        {item.note && <p className="muted-text">备注/心得：{item.note}</p>}
      </div>
    })}</div>
  </Modal>
}

function Calendar({ sessions, onSelect }: { sessions: TrainingSession[]; onSelect: (session: TrainingSession) => void }) {
  const [anchor, setAnchor] = useState(() => new Date())
  const year = anchor.getFullYear()
  const month = anchor.getMonth()
  const byDay = useMemo(() => {
    const map = new Map<string, TrainingSession[]>()
    sessions.forEach((session) => {
      const key = localDateKey(session.endedAt)
      map.set(key, [...(map.get(key) ?? []), session])
    })
    return map
  }, [sessions])
  const first = new Date(year, month, 1)
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const blanks = first.getDay()
  const today = localDateKey()
  const move = (offset: number) => setAnchor(new Date(year, month + offset, 1))

  return <section className="calendar-card">
    <div className="calendar-heading">
      <button className="icon-button" onClick={() => move(-1)} aria-label="上个月"><ChevronLeft size={18} /></button>
      <strong>{year}年{month + 1}月</strong>
      <button className="icon-button" onClick={() => move(1)} aria-label="下个月"><ChevronRight size={18} /></button>
    </div>
    <div className="calendar-grid weekday-row">{['日', '一', '二', '三', '四', '五', '六'].map((label) => <span key={label}>{label}</span>)}</div>
    <div className="calendar-grid">
      {Array.from({ length: blanks }, (_, index) => <span key={`blank-${index}`} />)}
      {Array.from({ length: daysInMonth }, (_, index) => {
        const day = index + 1
        const key = localDateKey(new Date(year, month, day))
        const trained = byDay.get(key)
        return <button key={key} className={`calendar-day ${trained ? 'trained' : ''} ${key === today ? 'today' : ''}`}
          onClick={() => trained && onSelect(trained[0])} aria-label={trained ? `${day}日，${trained[0].name}` : `${day}日`}>
          {day}{trained && <i />}
        </button>
      })}
    </div>
  </section>
}

export function StatsPage() {
  const { data, exercises } = useApp()
  const [period, setPeriod] = useState<Period>('week')
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')
  const [detail, setDetail] = useState<TrainingSession | null>(null)
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup | 'all'>('all')

  const range = useMemo(() => getPeriodRange(period, new Date(), customStart, customEnd), [period, customStart, customEnd])
  const summary = useMemo(() => summarizeSessions(data.sessions, exercises, range), [data.sessions, exercises, range])
  const visibleMuscles = muscleGroup === 'all' ? MUSCLES : musclesOfGroup(muscleGroup)
  const maxMuscleSets = Math.max(1, ...visibleMuscles.map((muscle) => summary.muscleSets[muscle.id] ?? 0))
  const records = useMemo(() => exercises.map((exercise) => ({ exercise, record: getExerciseRecord(data, exercise.id) }))
    .filter((item) => item.record.weight > 0)
    .sort((a, b) => b.record.weight - a.record.weight)
    .slice(0, 8), [exercises, data])
  const history = useMemo(() => [...data.sessions]
    .filter((session) => {
      const time = new Date(session.endedAt).getTime()
      return time >= range.start.getTime() && time <= range.end.getTime()
    })
    .sort((a, b) => +new Date(b.endedAt) - +new Date(a.endedAt)), [data.sessions, range])
  const volumeDays = Object.values(summary.dailyVolume)
  const maxDaily = Math.max(1, ...volumeDays)
  const trend = useMemo(() => getDayLoadSeries(data, exercises, 7), [data, exercises])
  const trendPeak = Math.max(20, ...trend.map((point) => point.average)) * 1.15
  const overview = useMemo(() => getFatigueOverview(getMuscleFatigue(data, exercises)), [data, exercises])
  const trendPoints = trend.map((point, index) => {
    const x = trend.length > 1 ? 6 + (index / (trend.length - 1)) * 308 : 160
    const y = 92 - (Math.min(100, Math.max(0, point.average)) / trendPeak) * 82
    return { x, y, ...point }
  })
  const trendLine = trendPoints.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ')
  const trendArea = trendPoints.length > 1 ? `${trendLine} L${trendPoints[trendPoints.length - 1].x.toFixed(1)} 94 L${trendPoints[0].x.toFixed(1)} 94 Z` : ''

  return <div className="page stats-page">
    <PageHeader eyebrow="PROGRESS" title="统计与历史" />
    <Segmented value={period} onChange={setPeriod} options={[
      { value: 'week', label: '本周' }, { value: 'month', label: '本月' }, { value: 'year', label: '今年' }, { value: 'custom', label: '自定义' },
    ]} />
    {period === 'custom' && <div className="custom-range">
      <input type="date" value={customStart} onChange={(event) => setCustomStart(event.target.value)} />
      <span>至</span>
      <input type="date" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} />
    </div>}

    <div className="stat-grid">
      <div className="stat-card accent"><Flame size={18} /><strong>{summary.sessions}</strong><span>训练次数</span></div>
      <div className="stat-card"><CalendarDays size={18} /><strong>{summary.days}</strong><span>训练天数</span></div>
      <div className="stat-card"><Dumbbell size={18} /><strong>{summary.workingSets}</strong><span>正式组数</span></div>
      <div className="stat-card"><Clock3 size={18} /><strong>{Math.round(summary.durationSeconds / 60)}</strong><span>总分钟</span></div>
    </div>
    <div className="volume-banner"><div><small>总容量</small><strong>{formatVolume(summary.volume)} kg</strong></div>
      <div className="volume-spark">{Object.entries(summary.dailyVolume).sort(([a], [b]) => a.localeCompare(b)).slice(-14).map(([day, value]) =>
        <span key={day} style={{ height: `${Math.max(8, (value / maxDaily) * 56)}px` }} title={`${day} ${formatVolume(value)}kg`} />)}</div>
    </div>

    <div className="section-heading"><div><p className="eyebrow">RECOVERY TREND</p><h2>近 7 天疲劳趋势</h2></div><span className="section-count">全身平均疲劳值</span></div>
    <section className="fatigue-trend-card">
      <div className="fatigue-trend-head">
        <div><small>当前平均疲劳</small><strong>{Math.round(overview.overallValue)}<i>/100</i></strong></div>
        <div className="fatigue-trend-side">
          <span className={`trend-badge ${overview.averageRecovery >= 80 ? 'good' : overview.averageRecovery >= 60 ? 'warn' : 'bad'}`}>整体恢复度 {overview.averageRecovery}%</span>
          <small>{overview.top.length ? `${overview.top.length} 块肌肉仍在恢复` : '主要肌群已恢复'}</small>
        </div>
      </div>
      <svg className="fatigue-trend-chart" viewBox="0 0 320 100" preserveAspectRatio="none" role="img" aria-label="近 7 天全身平均疲劳值变化">
        <defs>
          <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d97957" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#d97957" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <line x1="6" y1="30" x2="314" y2="30" className="trend-grid" />
        <line x1="6" y1="68" x2="314" y2="68" className="trend-grid" />
        {trendArea && <path d={trendArea} fill="url(#trend-fill)" />}
        {trendLine && <path d={trendLine} fill="none" className="trend-line" />}
        {trendPoints.map((point) => <circle key={point.date} cx={point.x} cy={point.y} r="3.4" className="trend-dot" style={{ fill: fatigueColor(point.average) }} />)}
      </svg>
      <div className="fatigue-trend-labels">{trend.map((point) => <span key={point.date}>{point.label}</span>)}</div>
      {overview.top.length > 0 && <div className="fatigue-trend-top">
        <small>当前仍在恢复</small>
        <div>{overview.top.slice(0, 6).map((info) => <span key={info.muscle} style={{ background: fatigueColor(info.value), color: fatigueTextColor(info.value) }}>{muscleShort(info.muscle)} {Math.round(info.value)}</span>)}</div>
      </div>}
    </section>

    <div className="section-heading"><div><p className="eyebrow">MUSCLE BALANCE</p><h2>部位正式组数</h2></div><span className="section-count">按主要目标肌统计</span></div>
    <div className="filter-row group-filter-row">
      <button className={muscleGroup === 'all' ? 'active' : ''} onClick={() => setMuscleGroup('all')}>全部</button>
      {MUSCLE_GROUPS.map((group) => <button key={group.id} className={muscleGroup === group.id ? 'active' : ''} onClick={() => setMuscleGroup(group.id)}>{group.label}</button>)}
    </div>
    <section className="muscle-stats-card">
      {visibleMuscles.map((muscle) => {
        const sets = summary.muscleSets[muscle.id] ?? 0
        const days = summary.muscleDays[muscle.id] ?? 0
        return <div className="muscle-stat-row" key={muscle.id}>
          <span className="muscle-stat-name">{muscle.short}<small>{muscle.group}</small></span>
          <div className="muscle-stat-bar"><span style={{ width: `${(sets / maxMuscleSets) * 100}%` }} /></div>
          <span className="muscle-stat-value">{sets} 组 · {days} 天</span>
        </div>
      })}
    </section>

    <div className="section-heading"><div><p className="eyebrow">CALENDAR</p><h2>训练日历</h2></div></div>
    <Calendar sessions={data.sessions} onSelect={setDetail} />

    {records.length > 0 && <>
      <div className="section-heading"><div><p className="eyebrow">RECORDS</p><h2>个人纪录</h2></div><Medal size={18} /></div>
      <div className="record-list">{records.map(({ exercise, record }) => <div className="record-row" key={exercise.id}>
        <span><strong>{exercise.shortName}</strong><small>{muscleName(exercise.primaryMuscles[0])}</small></span>
        <span className="record-value"><TrendingUp size={14} /> {record.weight}kg × {record.repsAtWeight}</span>
      </div>)}</div>
    </>}

    <div className="section-heading"><div><p className="eyebrow">HISTORY</p><h2>训练记录</h2></div><span className="section-count">{history.length} 次</span></div>
    {history.length ? <div className="history-list">{history.map((session) => <button className="recent-card" key={session.id} onClick={() => setDetail(session)}>
      <span className="date-tile"><strong>{new Date(session.endedAt).getDate()}</strong><small>{new Date(session.endedAt).getMonth() + 1}月</small></span>
      <span className="recent-main"><strong>{session.name}</strong><small><Clock3 size={13} /> {formatDuration(session.durationSeconds)} · {session.exercises.length} 个动作</small></span>
      <span className="recent-volume">{formatVolume(sessionVolume(session))}<small>kg</small></span>
    </button>)}</div> : <EmptyState icon={<Dumbbell size={26} />} title="该时间段暂无记录" detail="完成一次训练后，这里会展示详情、容量和逐组表现。" />}
    {detail && <SessionDetail session={detail} onClose={() => setDetail(null)} />}
  </div>
}
