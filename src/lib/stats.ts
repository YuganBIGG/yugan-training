import type { AppData, Exercise, MuscleId, PlanExercise, TrainingSession, WorkoutExercise } from '../types'
import { SEED_EXERCISES } from '../data/exercises'
import { localDateKey } from './utils'

export type Period = 'week' | 'month' | 'year' | 'custom'

export interface StatsSummary {
  sessions: number
  days: number
  volume: number
  workingSets: number
  durationSeconds: number
  muscleSets: Record<string, number>
  muscleDays: Record<string, number>
  dailyVolume: Record<string, number>
}

export const sessionVolume = (session: TrainingSession) => session.exercises.reduce((total, exercise) =>
  total + exercise.sets.reduce((sum, set) => sum + (set.completed && !set.warmup ? set.weight * set.reps : 0), 0), 0)

export const sessionWorkingSets = (session: TrainingSession) => session.exercises.reduce((total, exercise) =>
  total + exercise.sets.filter((set) => set.completed && !set.warmup).length, 0)

export const getPeriodRange = (period: Period, anchor = new Date(), customStart = '', customEnd = '') => {
  if (period === 'custom' && customStart && customEnd) {
    const start = new Date(`${customStart}T00:00:00`)
    const end = new Date(`${customEnd}T23:59:59.999`)
    return { start, end }
  }
  const start = new Date(anchor)
  start.setHours(0, 0, 0, 0)
  const end = new Date(anchor)
  end.setHours(23, 59, 59, 999)
  if (period === 'week') {
    const day = start.getDay() || 7
    start.setDate(start.getDate() - day + 1)
    end.setTime(start.getTime())
    end.setDate(start.getDate() + 6)
    end.setHours(23, 59, 59, 999)
  } else if (period === 'month') {
    start.setDate(1)
    end.setFullYear(start.getFullYear(), start.getMonth() + 1, 0)
    end.setHours(23, 59, 59, 999)
  } else if (period === 'year') {
    start.setMonth(0, 1)
    end.setFullYear(start.getFullYear(), 11, 31)
    end.setHours(23, 59, 59, 999)
  }
  return { start, end }
}

export const summarizeSessions = (
  sessions: TrainingSession[],
  exercises: Exercise[],
  range?: { start: Date; end: Date },
): StatsSummary => {
  const selected = sessions.filter((session) => {
    if (!range) return true
    const time = new Date(session.endedAt).getTime()
    return time >= range.start.getTime() && time <= range.end.getTime()
  })
  const result: StatsSummary = {
    sessions: selected.length,
    days: new Set(selected.map((s) => localDateKey(s.endedAt))).size,
    volume: 0,
    workingSets: 0,
    durationSeconds: selected.reduce((sum, s) => sum + s.durationSeconds, 0),
    muscleSets: {}, muscleDays: {}, dailyVolume: {},
  }
  selected.forEach((session) => {
    result.volume += sessionVolume(session)
    result.workingSets += sessionWorkingSets(session)
    const day = localDateKey(session.endedAt)
    result.dailyVolume[day] = (result.dailyVolume[day] ?? 0) + sessionVolume(session)
    const musclesToday = new Set<MuscleId>()
    session.exercises.forEach((item) => {
      const exercise = exercises.find((e) => e.id === item.exerciseId)
      if (!exercise) return
      const count = item.sets.filter((set) => set.completed && !set.warmup).length
      exercise.primaryMuscles.forEach((muscle) => {
        result.muscleSets[muscle] = (result.muscleSets[muscle] ?? 0) + count
        if (count > 0) musclesToday.add(muscle)
      })
    })
    musclesToday.forEach((muscle) => { result.muscleDays[muscle] = (result.muscleDays[muscle] ?? 0) + 1 })
  })
  return result
}

export const exerciseHistory = (data: AppData, exerciseId: string) => data.sessions
  .filter((session) => session.exercises.some((item) => item.exerciseId === exerciseId))
  .sort((a, b) => new Date(b.endedAt).getTime() - new Date(a.endedAt).getTime())

export const getExerciseRecord = (data: AppData, exerciseId: string) => {
  let weight = 0
  let repsAtWeight = 0
  let bestReps = 0
  exerciseHistory(data, exerciseId).forEach((session) => {
    const item = session.exercises.find((entry) => entry.exerciseId === exerciseId)
    item?.sets.filter((set) => set.completed && !set.warmup).forEach((set) => {
      if (set.weight > weight || (set.weight === weight && set.reps > repsAtWeight)) {
        weight = set.weight
        repsAtWeight = set.reps
      }
      bestReps = Math.max(bestReps, set.reps)
    })
  })
  return { weight, repsAtWeight, bestReps }
}

export const lastExercisePerformance = (data: AppData, exerciseId: string) => {
  const history = exerciseHistory(data, exerciseId)
  if (!history.length) return null
  return history[0].exercises.find((item) => item.exerciseId === exerciseId) ?? null
}

export interface ProgressionAdvice {
  title: string
  detail: string
  suggestedWeight: number | null
  tone: 'up' | 'hold' | 'recover'
}

export const getProgressionAdvice = (data: AppData, plan: PlanExercise): ProgressionAdvice => {
  const last = lastExercisePerformance(data, plan.exerciseId)
  if (!last) return { title: '先建立基准', detail: `完成首轮正式组，记录 ${plan.repMin}–${plan.repMax} 次的实际表现。`, suggestedWeight: null, tone: 'hold' }
  const sets = last.sets.filter((set) => set.completed && !set.warmup)
  if (!sets.length) return { title: '继续本次计划', detail: '上一次没有已完成的正式组，本次按舒适且可控的重量开始。', suggestedWeight: null, tone: 'hold' }
  const currentWeight = Math.max(...sets.map((set) => set.weight))
  const allAtTop = sets.every((set) => set.reps >= plan.repMax)
  const allRirReady = sets.every((set) => set.rir === null || set.rir >= plan.targetRir)
  const anyBelowMinimum = sets.some((set) => set.reps < plan.repMin)
  if (allAtTop && allRirReady && currentWeight > 0) {
    const exercise = [...SEED_EXERCISES, ...data.customExercises].find((item) => item.id === plan.exerciseId)
    const increment = exercise?.equipment === '杠铃' ? 2.5 : 2
    return { title: '下次可尝试加重', detail: `上次正式组均达到 ${plan.repMax} 次且余力充足，可先试 ${currentWeight + increment}kg，并保证动作稳定。`, suggestedWeight: currentWeight + increment, tone: 'up' }
  }
  if (anyBelowMinimum) return { title: '先稳定当前重量', detail: `先让所有正式组稳定达到 ${plan.repMin} 次，不必急于增加重量。`, suggestedWeight: currentWeight, tone: 'hold' }
  return { title: '保持重量，多完成一次', detail: `以 ${currentWeight}kg 为基准，尝试让其中一组增加 1 次，同时保留约 ${plan.targetRir} 次余力。`, suggestedWeight: currentWeight, tone: 'hold' }
}

export const getRecoveryNotes = (data: AppData, exercises: Exercise[]) => {
  const notes: string[] = []
  const sorted = [...data.sessions].sort((a, b) => new Date(b.endedAt).getTime() - new Date(a.endedAt).getTime())
  const latest = sorted[0]
  if (!latest) return notes
  const latestMuscles = new Set<MuscleId>()
  latest.exercises.forEach((item: WorkoutExercise) => {
    const exercise = exercises.find((e) => e.id === item.exerciseId)
    exercise?.primaryMuscles.forEach((muscle) => latestMuscles.add(muscle))
  })
  const previous = sorted[1]
  if (previous) {
    const previousMuscles = new Set<MuscleId>()
    previous.exercises.forEach((item) => {
      const exercise = exercises.find((e) => e.id === item.exerciseId)
      exercise?.primaryMuscles.forEach((muscle) => previousMuscles.add(muscle))
    })
    const repeated = [...latestMuscles].filter((muscle) => previousMuscles.has(muscle))
    const hours = Math.abs(new Date(latest.endedAt).getTime() - new Date(previous.endedAt).getTime()) / 3600000
    if (repeated.length && hours < 30) notes.push('最近两次训练间隔较短且涉及相同部位，下一次安排前请结合酸痛、睡眠和表现判断恢复。')
  }
  const recent = sorted.slice(0, 3)
  if (recent.length === 3) {
    const volumes = recent.map(sessionVolume)
    const declining = volumes[0] < volumes[1] && volumes[1] < volumes[2]
    const hardSets = recent.flatMap((session) => session.exercises.flatMap((item) => item.sets.filter((set) => set.completed && !set.warmup)))
    const lowRir = hardSets.filter((set) => set.rir !== null && set.rir <= 1).length
    if (declining && hardSets.length >= 6 && lowRir / hardSets.length >= 0.6) {
      notes.push('最近三次容量连续下降，且较多组接近力竭。可考虑降低本次强度或安排轻松训练，建议仅供参考。')
    }
  }
  return notes
}
