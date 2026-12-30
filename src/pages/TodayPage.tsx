import { ArrowRight, CalendarDays, ChevronRight, CircleUserRound, Clock3, Dumbbell, Flame, Play, Sparkles, TrendingUp } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../store/AppStore'
import { formatDateCN, formatDuration, formatVolume, weekdayCN } from '../lib/utils'
import { getPeriodRange, getProgressionAdvice, getRecoveryNotes, sessionVolume, summarizeSessions } from '../lib/stats'
import { formatReadyAt, formatWaitTime, getGroupRecovery, getIntervalRecommendation, GROUP_ORDER } from '../lib/schedule'
import { EmptyState } from '../components/UI'
import { fatigueColor } from '../components/AnatomyMap'
import { FATIGUE, getFatigueOverview, getMuscleFatigue } from '../lib/fatigue'
import { MUSCLES, muscleShort } from '../data/muscles'

export function TodayPage({ onStart, onPlans, onStats, onFatigue, onMy }: { onStart: (templateId?: string) => void; onPlans: () => void; onStats: () => void; onFatigue: () => void; onMy: () => void }) {
  const { data, exercises } = useApp()
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000)
    return () => window.clearInterval(timer)
  }, [])

  const intervalMode = data.settings.scheduleMode === 'interval'
  const timestamp = now.getTime()
  const recommendation = useMemo(() => intervalMode ? getIntervalRecommendation(data, exercises, timestamp) : null, [data, exercises, timestamp, intervalMode])
  const recovery = useMemo(() => getGroupRecovery(data, exercises, timestamp), [data, exercises, timestamp])
  const weekdayTemplate = data.templates.find((template) => template.weekdays.includes(now.getDay())) ?? null
  const todayTemplate = intervalMode ? recommendation?.recommended?.template ?? null : weekdayTemplate
  const todayReady = intervalMode ? !!recommendation?.ready : true
  const weekly = summarizeSessions(data.sessions, exercises, getPeriodRange('week', now))
  const recoveryNotes = getRecoveryNotes(data, exercises)
  const advice = todayTemplate?.exercises[0] ? getProgressionAdvice(data, todayTemplate.exercises[0]) : null
  const recent = [...data.sessions].sort((a, b) => +new Date(b.endedAt) - +new Date(a.endedAt)).slice(0, 3)
  const fatigueMap = useMemo(() => getMuscleFatigue(data, exercises, timestamp), [data, exercises, timestamp])
  const fatigueOverview = useMemo(() => getFatigueOverview(fatigueMap), [fatigueMap])
  const topFatigued = useMemo(() => MUSCLES.map((muscle) => fatigueMap[muscle.id]).filter((info) => info.value >= FATIGUE.readyThreshold).sort((a, b) => b.value - a.value).slice(0, 4), [fatigueMap])

  const heroLabel = intervalMode ? (todayReady ? '今日推荐 · 按恢复间隔' : '今日建议休息') : '今日训练'
  const heroTitle = data.draft ? data.draft.name : todayTemplate?.name ?? (intervalMode ? '恢复日' : '自由训练')
  const heroDetail = data.draft
    ? '上次未完成的训练已保存在本机'
    : intervalMode
      ? recommendation?.recommended
        ? (todayReady
          ? `${recommendation.recommended.groups.join('、')}已恢复，可以开始`
          : `${recommendation.recommended.blockingGroup}还需恢复 ${formatWaitTime(recommendation.recommended.remainingMs)}，预计 ${formatReadyAt(recommendation.recommended.readyAt)} 后可练`)
        : '还没有训练模板，先创建一个计划'
      : todayTemplate?.description ?? '今天没有固定安排，可以自由训练或调整计划'

  return <div className="page today-page">
    <header className="today-header">
      <div><p>{formatDateCN(now)} · {weekdayCN(now)}</p><h1>{data.settings.displayName ? `${data.settings.displayName}，` : ''}今天也很棒。</h1></div>
      <button className="profile-button" onClick={onMy} aria-label="我的与设置"><CircleUserRound size={22} /></button>
    </header>

    <section className="hero-card">
      <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
      <div className="hero-top"><span className="hero-label"><Flame size={14} /> {heroLabel}</span><span className="hero-index">{String(todayTemplate?.exercises.length ?? 0).padStart(2, '0')} 个动作</span></div>
      <h2>{heroTitle}</h2>
      <p>{heroDetail}</p>
      <button className="hero-start" onClick={() => onStart(data.draft ? undefined : todayTemplate?.id)}>
        <span className="play-circle"><Play size={18} fill="currentColor" /></span>
        {data.draft ? '继续未完成训练' : intervalMode && !todayReady && todayTemplate ? '提前开始训练' : '开始训练'}<ArrowRight size={19} />
      </button>
    </section>

    <button className="today-fatigue-card" onClick={onFatigue}>
      <span className="today-fatigue-gauge" style={{ background: `conic-gradient(${fatigueColor(fatigueOverview.overallValue)} ${fatigueOverview.averageRecovery * 3.6}deg, rgba(23,63,53,0.08) 0deg)` }}>
        <span><strong>{fatigueOverview.averageRecovery}</strong><small>%</small></span>
      </span>
      <span className="today-fatigue-main">
        <small>MUSCLE RECOVERY · 肌肉恢复度</small>
        <strong>{topFatigued.length ? `${topFatigued.length} 块肌肉仍在恢复` : fatigueOverview.trainedCount ? '全身主要肌群已恢复' : '开始记录后显示肌肉疲劳'}</strong>
        <span className="today-fatigue-chips">{topFatigued.length ? topFatigued.map((info) => <i key={info.muscle} style={{ background: `${fatigueColor(info.value)}22`, color: fatigueColor(Math.max(info.value, 45)) }}>{muscleShort(info.muscle)} {Math.round(info.value)}</i>) : <i className="fresh">查看全身疲劳预览图</i>}</span>
      </span>
      <ChevronRight size={18} />
    </button>

    {intervalMode && <section className="recovery-strip">
      <div className="recovery-strip-heading"><strong>部位恢复状态</strong><small>按上次训练时间和恢复间隔计算</small></div>
      <div className="recovery-grid">{GROUP_ORDER.map((group) => {
        const info = recovery[group]
        return <div className={`recovery-chip ${info.ready ? 'ready' : 'waiting'}`} key={group}>
          <strong>{group}</strong>
          <span>{info.ready ? (info.lastTrainedAt ? '已恢复' : '近期待训练') : `还需 ${formatWaitTime(info.remainingMs)}`}</span>
        </div>
      })}</div>
    </section>}

    <section className="week-strip">
      <div><strong>{weekly.sessions}</strong><span>本周次数</span></div>
      <div><strong>{weekly.workingSets}</strong><span>正式组</span></div>
      <div><strong>{formatVolume(weekly.volume)}</strong><span>容量 kg</span></div>
      <div><strong>{Math.round(weekly.durationSeconds / 60)}</strong><span>分钟</span></div>
    </section>

    {advice && <button className="insight-card" onClick={onPlans}>
      <span className={`insight-icon ${advice.tone}`}><TrendingUp size={20} /></span>
      <span><small>NEXT STEP · 进步建议</small><strong>{advice.title}</strong><p>{advice.detail}</p></span><ChevronRight size={18} />
    </button>}
    {recoveryNotes.map((note) => <div className="recovery-note" key={note}><Sparkles size={17} /><p>{note}</p></div>)}

    <div className="section-heading"><div><p className="eyebrow">RECENT</p><h2>最近训练</h2></div><button onClick={onStats}>全部记录 <ChevronRight size={15} /></button></div>
    {recent.length ? <div className="recent-list">{recent.map((session) => <button className="recent-card" key={session.id} onClick={onStats}>
      <span className="date-tile"><strong>{new Date(session.endedAt).getDate()}</strong><small>{new Date(session.endedAt).getMonth() + 1}月</small></span>
      <span className="recent-main"><strong>{session.name}</strong><small><Clock3 size={13} /> {formatDuration(session.durationSeconds)} · {session.exercises.length} 个动作</small></span>
      <span className="recent-volume">{formatVolume(sessionVolume(session))}<small>kg</small></span>
    </button>)}</div> : <EmptyState icon={<Dumbbell size={26} />} title="第一条记录，从今天开始" detail="完成训练后，这里会自动展示时长、容量与动作历史。" />}
    {!data.sessions.length && <button className="secondary-button full-width" onClick={onPlans}><CalendarDays size={17} /> 先查看训练计划</button>}
  </div>
}
