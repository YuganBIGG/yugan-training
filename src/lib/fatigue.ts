import { MUSCLES, muscleGroup, muscleGroupLabel, muscleShort } from '../data/muscles'
import { getRecoveryHours, getRecoveryReference, getReleaseTips } from '../data/recovery'
import type { AppData, Exercise, MuscleId, TrainingSession, WorkoutDraft, WorkoutSet } from '../types'

/**
 * 肌肉疲劳模型（可解释、非医学诊断）：
 * 1. 每个已完成的正式组都会给主要目标肌增加基础负荷，给协同肌按比例增加较小负荷；
 *    接近力竭（RIR 越低）时单组负荷略高。热身组不计入。
 * 2. 疲劳值按指数衰减：半衰期 = 该肌肉参考恢复时长 ÷ 2，
 *    也就是经过参考恢复时长后大约剩下 25%，两个周期后基本恢复。
 * 3. 完成松解 / 主动恢复后，该时刻的疲劳值下降 15%，并继续按同样规律衰减。
 * 4. 单块肌肉疲劳值上限 100，避免单次容量过高导致数值失真。
 */
export const FATIGUE = {
  setLoad: 14,
  secondaryFactor: 0.35,
  readyThreshold: 18,
  mildThreshold: 38,
  moderateThreshold: 60,
  highThreshold: 80,
  max: 100,
  releaseRelief: 0.15,
}

export type FatigueLevel = 'fresh' | 'mild' | 'moderate' | 'high' | 'severe'

export const FATIGUE_LEVELS: Record<FatigueLevel, { label: string; color: string; hint: string }> = {
  fresh: { label: '已恢复', color: '#2f8f6b', hint: '可以正常安排训练' },
  mild: { label: '轻度疲劳', color: '#8fae3f', hint: '可训练，注意热身与动作质量' },
  moderate: { label: '中度疲劳', color: '#e0a02a', hint: '建议降低强度或避开主要刺激' },
  high: { label: '较高疲劳', color: '#e06a2b', hint: '优先安排松解或换练其他部位' },
  severe: { label: '高度疲劳', color: '#c8433a', hint: '建议休息或减量，避免再次高强度刺激' },
}

export const fatigueLevel = (value: number): FatigueLevel => {
  if (value >= FATIGUE.highThreshold) return 'severe'
  if (value >= FATIGUE.moderateThreshold) return 'high'
  if (value >= FATIGUE.mildThreshold) return 'moderate'
  if (value >= FATIGUE.readyThreshold) return 'mild'
  return 'fresh'
}

/** 单组刺激强度系数：越接近力竭，疲劳贡献越高 */
export const rirIntensity = (rir: number | null) => {
  if (rir === null) return 1
  if (rir <= 0) return 1.25
  if (rir === 1) return 1.15
  if (rir === 2) return 1.05
  if (rir === 3) return 0.95
  return 0.85
}

export const setFatigueLoad = (set: WorkoutSet) => set.completed && !set.warmup ? FATIGUE.setLoad * rirIntensity(set.rir) : 0

interface FatigueEvent {
  at: number
  amount: number
  exerciseId?: string
}

const halfLifeMs = (recoveryHours: number) => (recoveryHours / 2) * 3600_000

const applyDecay = (value: number, elapsedMs: number, halfLife: number) =>
  elapsedMs <= 0 ? value : value * Math.pow(0.5, elapsedMs / halfLife)

interface MuscleTimeline {
  events: FatigueEvent[]
  releases: { at: number; relief: number }[]
  lastTrainedAt: number | null
  sources: Map<string, { exerciseId: string; sets: number; load: number }>
}

const buildTimelines = (data: Pick<AppData, 'sessions' | 'releaseLogs' | 'draft'>, exercises: Exercise[]) => {
  const timelines = {} as Record<MuscleId, MuscleTimeline>
  MUSCLES.forEach((muscle) => {
    timelines[muscle.id] = { events: [], releases: [], lastTrainedAt: null, sources: new Map() }
  })
  const exerciseMap = new Map(exercises.map((exercise) => [exercise.id, exercise]))
  const sortedSessions = [...data.sessions].sort((a, b) => new Date(a.endedAt).getTime() - new Date(b.endedAt).getTime())

  sortedSessions.forEach((session) => {
    const at = new Date(session.endedAt).getTime()
    addWorkoutLoad(timelines, exerciseMap, session, at)
  })

  // 未完成的训练草稿：按当前时刻计入，让训练过程中就能看到疲劳变化
  if (data.draft) addWorkoutLoad(timelines, exerciseMap, data.draft, Date.now(), true)

  ;(data.releaseLogs ?? []).forEach((log) => {
    const timeline = timelines[log.muscle]
    if (!timeline) return
    const at = new Date(log.at).getTime()
    if (Number.isFinite(at)) timeline.releases.push({ at, relief: FATIGUE.releaseRelief })
  })
  return timelines
}

const addWorkoutLoad = (
  timelines: Record<MuscleId, MuscleTimeline>,
  exerciseMap: Map<string, Exercise>,
  workout: TrainingSession | WorkoutDraft,
  at: number,
  isDraft = false,
) => {
  workout.exercises.forEach((item) => {
    const exercise = exerciseMap.get(item.exerciseId)
    if (!exercise) return
    const loadSum = item.sets.reduce((sum, set) => sum + setFatigueLoad(set), 0)
    if (loadSum <= 0) return
    const workingSets = item.sets.filter((set) => set.completed && !set.warmup).length
    const primary = new Set(exercise.primaryMuscles)
    exercise.primaryMuscles.forEach((muscle) => {
      const timeline = timelines[muscle]
      if (!timeline) return
      timeline.events.push({ at, amount: loadSum, exerciseId: exercise.id })
      timeline.lastTrainedAt = Math.max(timeline.lastTrainedAt ?? 0, at)
      const source = timeline.sources.get(exercise.id) ?? { exerciseId: exercise.id, sets: 0, load: 0 }
      timeline.sources.set(exercise.id, { exerciseId: exercise.id, sets: source.sets + workingSets, load: source.load + loadSum })
    })
    exercise.secondaryMuscles.forEach((muscle) => {
      if (primary.has(muscle)) return
      const timeline = timelines[muscle]
      if (!timeline) return
      const amount = loadSum * FATIGUE.secondaryFactor
      timeline.events.push({ at, amount, exerciseId: exercise.id })
      timeline.lastTrainedAt = Math.max(timeline.lastTrainedAt ?? 0, at)
      const source = timeline.sources.get(exercise.id) ?? { exerciseId: exercise.id, sets: 0, load: 0 }
      timeline.sources.set(exercise.id, { exerciseId: exercise.id, sets: source.sets + workingSets, load: source.load + amount })
    })
  })
  void isDraft
}

/** 在给定时间点求某块肌肉的疲劳值（0–100） */
const valueAt = (timeline: MuscleTimeline, recoveryHours: number, timestamp: number) => {
  const halfLife = halfLifeMs(recoveryHours)
  type Point = { at: number; kind: 'load' | 'release'; amount: number }
  const points: Point[] = [
    ...timeline.events.map((event) => ({ at: event.at, kind: 'load' as const, amount: event.amount })),
    ...timeline.releases.map((release) => ({ at: release.at, kind: 'release' as const, amount: release.relief })),
  ].sort((a, b) => a.at - b.at)
  let value = 0
  let cursor = points[0]?.at ?? timestamp
  if (points.length) cursor = Math.min(points[0].at, timestamp)
  for (const point of points) {
    if (point.at > timestamp) break
    value = applyDecay(value, point.at - cursor, halfLife)
    cursor = point.at
    if (point.kind === 'load') value = Math.min(FATIGUE.max, value + point.amount)
    else value *= 1 - point.amount
  }
  return Math.max(0, applyDecay(value, timestamp - cursor, halfLife))
}

/** 求疲劳值降到“基本恢复”阈值以下的时刻 */
const findReadyAt = (timeline: MuscleTimeline, recoveryHours: number, now: number, current: number) => {
  if (current <= FATIGUE.readyThreshold) return now
  let low = now
  let high = now + recoveryHours * 3600_000 * 3
  for (let i = 0; i < 32; i += 1) {
    const mid = (low + high) / 2
    if (valueAt(timeline, recoveryHours, mid) > FATIGUE.readyThreshold) low = mid
    else high = mid
  }
  return high
}

export interface MuscleFatigueInfo {
  muscle: MuscleId
  value: number
  level: FatigueLevel
  recoveryHours: number
  lastTrainedAt: number | null
  readyAt: number
  remainingMs: number
  ready: boolean
  sources: { exerciseId: string; sets: number; load: number }[]
  releaseTips: string[]
  releaseNote: string
  range: string
}

export type FatigueMap = Record<MuscleId, MuscleFatigueInfo>

const buildFatigueMap = (data: Pick<AppData, 'sessions' | 'releaseLogs' | 'draft' | 'settings'>, exercises: Exercise[], now: number, projectTo?: number): FatigueMap => {
  const timelines = buildTimelines(data, exercises)
  const result = {} as FatigueMap
  MUSCLES.forEach((muscle) => {
    const timeline = timelines[muscle.id]
    const recoveryHours = getRecoveryHours(muscle.id, data.settings)
    const value = valueAt(timeline, recoveryHours, projectTo ?? now)
    const reference = getRecoveryReference(muscle.id)
    if (projectTo !== undefined) {
      result[muscle.id] = {
        muscle: muscle.id, value, level: fatigueLevel(value), recoveryHours, lastTrainedAt: timeline.lastTrainedAt,
        readyAt: now, remainingMs: 0, ready: value <= FATIGUE.readyThreshold, sources: [],
        releaseTips: [], releaseNote: '', range: reference?.range ?? '',
      }
    } else {
      const readyAt = findReadyAt(timeline, recoveryHours, now, value)
      result[muscle.id] = {
        muscle: muscle.id, value, level: fatigueLevel(value), recoveryHours, lastTrainedAt: timeline.lastTrainedAt,
        readyAt, remainingMs: Math.max(0, readyAt - now), ready: value <= FATIGUE.readyThreshold,
        sources: [...timeline.sources.values()].sort((a, b) => b.load - a.load).slice(0, 4),
        releaseTips: getReleaseTips(muscle.id), releaseNote: reference?.basis ?? '',
        range: reference?.range ?? '',
      }
    }
  })
  return result
}

/** 当前全身肌肉疲劳状态 */
export const getMuscleFatigue = (
  data: Pick<AppData, 'sessions' | 'releaseLogs' | 'draft' | 'settings'>,
  exercises: Exercise[],
  now = Date.now(),
): FatigueMap => buildFatigueMap(data, exercises, now)

/** 预测未来若干小时后的疲劳分布（用于“疲劳预览时间轴”） */
export const getFatigueProjection = (
  data: Pick<AppData, 'sessions' | 'releaseLogs' | 'draft' | 'settings'>,
  exercises: Exercise[],
  now = Date.now(),
  offsetHours = 0,
): Record<MuscleId, number> => {
  const map = buildFatigueMap(data, exercises, now, now + offsetHours * 3600_000)
  return Object.fromEntries(MUSCLES.map((muscle) => [muscle.id, map[muscle.id].value])) as Record<MuscleId, number>
}

export interface FatigueOverview {
  averageRecovery: number
  overallValue: number
  level: FatigueLevel
  fresh: number
  mild: number
  moderate: number
  highCount: number
  severeCount: number
  top: MuscleFatigueInfo[]
  trainedCount: number
}

export const getFatigueOverview = (map: FatigueMap): FatigueOverview => {
  const list = MUSCLES.map((muscle) => map[muscle.id])
  const total = list.reduce((sum, item) => sum + item.value, 0)
  const overallValue = total / list.length
  const top = [...list].filter((item) => item.value >= FATIGUE.readyThreshold).sort((a, b) => b.value - a.value)
  const count = (level: FatigueLevel) => list.filter((item) => item.level === level).length
  return {
    averageRecovery: Math.round(100 - overallValue),
    overallValue,
    level: fatigueLevel(overallValue),
    fresh: count('fresh'),
    mild: count('mild'),
    moderate: count('moderate'),
    highCount: count('high') + count('severe'),
    severeCount: count('severe'),
    top,
    trainedCount: list.filter((item) => item.lastTrainedAt !== null).length,
  }
}

export interface SessionMuscleLoad {
  muscle: MuscleId
  load: number
  role: 'primary' | 'secondary'
  sets: number
}

/** 一次训练（草稿或已完成）会让哪些肌肉产生疲劳，以及各是多少 */
export const getWorkoutMuscleLoads = (workout: TrainingSession | WorkoutDraft, exercises: Exercise[]): SessionMuscleLoad[] => {
  const map = new Map<MuscleId, SessionMuscleLoad>()
  const exerciseMap = new Map(exercises.map((exercise) => [exercise.id, exercise]))
  workout.exercises.forEach((item) => {
    const exercise = exerciseMap.get(item.exerciseId)
    if (!exercise) return
    const loadSum = item.sets.reduce((sum, set) => sum + setFatigueLoad(set), 0)
    if (loadSum <= 0) return
    const workingSets = item.sets.filter((set) => set.completed && !set.warmup).length
    const primary = new Set(exercise.primaryMuscles)
    exercise.primaryMuscles.forEach((muscle) => {
      const existing = map.get(muscle)
      map.set(muscle, { muscle, load: (existing?.load ?? 0) + loadSum, role: 'primary', sets: (existing?.sets ?? 0) + workingSets })
    })
    exercise.secondaryMuscles.forEach((muscle) => {
      if (primary.has(muscle)) return
      const existing = map.get(muscle)
      map.set(muscle, {
        muscle, load: (existing?.load ?? 0) + loadSum * FATIGUE.secondaryFactor,
        role: existing?.role === 'primary' ? 'primary' : 'secondary', sets: (existing?.sets ?? 0) + workingSets,
      })
    })
  })
  return [...map.values()].sort((a, b) => b.load - a.load)
}

export interface FatigueAdvice {
  tone: 'ready' | 'caution' | 'rest'
  title: string
  detail: string
  suggested: string[]
  avoid: string[]
}

/** 把疲劳状态翻译成今天怎么练的建议 */
export const getFatigueAdvice = (map: FatigueMap): FatigueAdvice => {
  const overview = getFatigueOverview(map)
  const groupState = (group: string) => {
    const members = MUSCLES.filter((muscle) => muscleGroup(muscle.id) === group)
    return Math.max(...members.map((muscle) => map[muscle.id].value))
  }
  const allGroups = [...new Set(MUSCLES.map((muscle) => muscleGroup(muscle.id)))]
  const suggested = allGroups.filter((group) => groupState(group) < FATIGUE.readyThreshold + 8).sort((a, b) => groupState(a) - groupState(b))
  const avoid = allGroups.filter((group) => groupState(group) >= FATIGUE.readyThreshold + 12).sort((a, b) => groupState(b) - groupState(a))

  if (!overview.trainedCount) {
    return {
      tone: 'ready', title: '还没有训练记录', detail: '完成第一次训练后，这里会根据动作的主要目标肌和协同肌计算全身疲劳分布。',
      suggested: [], avoid: [],
    }
  }
  if (overview.severeCount >= 3 || overview.highCount >= 5) {
    return {
      tone: 'rest', title: '多个肌群仍处于高疲劳',
      detail: `有 ${overview.highCount} 个部位疲劳偏高，继续高强度训练会拖慢恢复、影响动作质量。建议今天安排休息、散步或低强度松解。`,
      suggested: suggested.slice(0, 2), avoid,
    }
  }
  if (avoid.length) {
    const top = overview.top[0]
    return {
      tone: 'caution', title: `优先安排${suggested.slice(0, 2).map(muscleGroupLabel).join('、') || '轻量训练'}`,
      detail: `${avoid.slice(0, 3).join('、')}仍处于中度以上疲劳${top ? `，其中${muscleShort(top.muscle)}疲劳最高（${Math.round(top.value)}）` : ''}。可先练恢复较好的部位，或为疲劳肌群安排松解。`,
      suggested: suggested.filter((group) => !avoid.includes(group)).slice(0, 3), avoid,
    }
  }
  return {
    tone: 'ready', title: '全身主要肌群恢复良好',
    detail: '当前没有中度以上疲劳的肌群，按计划训练即可；仍建议从轻重量热身组开始。',
    suggested: suggested.slice(0, 3), avoid: [],
  }
}

/** 某块肌肉的疲劳来源说明文本 */
export const describeFatigueSource = (info: MuscleFatigueInfo, exercises: Exercise[]) => {
  if (!info.sources.length) return info.lastTrainedAt ? '来自近期训练的协同刺激' : '近期没有受到明显刺激'
  return info.sources.slice(0, 2).map((source) => {
    const name = exercises.find((exercise) => exercise.id === source.exerciseId)?.shortName ?? '训练动作'
    return `${name}（${source.sets} 组）`
  }).join('、')
}

export const fatigueSummaryText = (map: FatigueMap) => {
  const overview = getFatigueOverview(map)
  if (!overview.trainedCount) return '暂无疲劳数据'
  if (!overview.top.length) return '全身主要肌群已恢复'
  const names = overview.top.slice(0, 3).map((item) => `${muscleShort(item.muscle)} ${Math.round(item.value)}`).join(' · ')
  return names
}

export const groupFatigueAverage = (map: FatigueMap) => {
  const result: Record<string, number> = {}
  MUSCLES.forEach((muscle) => {
    const group = muscleGroup(muscle.id)
    result[group] = (result[group] ?? 0) + map[muscle.id].value
  })
  const counts: Record<string, number> = {}
  MUSCLES.forEach((muscle) => { const group = muscleGroup(muscle.id); counts[group] = (counts[group] ?? 0) + 1 })
  Object.keys(result).forEach((group) => { result[group] = result[group] / (counts[group] || 1) })
  return result
}

export const getDayLoadSeries = (data: Pick<AppData, 'sessions' | 'draft' | 'settings' | 'releaseLogs'>, exercises: Exercise[], days = 7, now = Date.now()) => {
  const series: { label: string; date: number; average: number }[] = []
  for (let i = days - 1; i >= 0; i -= 1) {
    const timestamp = now - i * 86400_000
    const map = buildFatigueMap(data, exercises, timestamp)
    const overview = getFatigueOverview(map)
    const date = new Date(timestamp)
    series.push({ label: `${date.getMonth() + 1}/${date.getDate()}`, date: timestamp, average: overview.overallValue })
  }
  return series
}
