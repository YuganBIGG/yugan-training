import { MUSCLE_GROUPS, muscleGroup } from '../data/muscles'
import type { AppData, Exercise, MuscleGroup, WorkoutTemplate } from '../types'

export const DEFAULT_RECOVERY_HOURS: Record<MuscleGroup, number> = {
  胸: 72, 肩: 48, 背: 72, 手臂: 48, 核心: 24, 腿臀: 72, 颈部: 24,
}

export const GROUP_ORDER = MUSCLE_GROUPS.map((group) => group.id)

export const EXERCISE_GROUPS: MuscleGroup[] = MUSCLE_GROUPS.map((group) => group.id)

/** 动作归属的训练部位（以主要目标肌所在分组为准） */
export const exerciseGroup = (exercise: Exercise): MuscleGroup => muscleGroup(exercise.primaryMuscles[0] ?? 'core_deep')

export interface GroupRecovery {
  group: MuscleGroup
  lastTrainedAt: number | null
  restHours: number
  readyAt: number
  ready: boolean
  remainingMs: number
}

const hasWorkingSet = (session: AppData['sessions'][number], exerciseId: string) => {
  const item = session.exercises.find((entry) => entry.exerciseId === exerciseId)
  return !!item?.sets.some((set) => set.completed && !set.warmup)
}

/** 根据历史训练计算每个部位距离上次训练的时间和恢复倒计时 */
export const getGroupRecovery = (data: AppData, exercises: Exercise[], now = Date.now()): Record<MuscleGroup, GroupRecovery> => {
  const lastTrained: Record<string, number> = {}
  data.sessions.forEach((session) => {
    const endedAt = new Date(session.endedAt).getTime()
    session.exercises.forEach((item) => {
      const exercise = exercises.find((entry) => entry.id === item.exerciseId)
      if (!exercise || !hasWorkingSet(session, item.exerciseId)) return
      exercise.primaryMuscles.forEach((muscle) => {
        const group = muscleGroup(muscle)
        lastTrained[group] = Math.max(lastTrained[group] ?? 0, endedAt)
      })
    })
  })
  const result = {} as Record<MuscleGroup, GroupRecovery>
  GROUP_ORDER.forEach((group) => {
    const restHours = Math.max(1, data.settings.recoveryHours?.[group] ?? DEFAULT_RECOVERY_HOURS[group])
    const lastTrainedAt = lastTrained[group] ?? null
    const readyAt = lastTrainedAt ? lastTrainedAt + restHours * 3600_000 : 0
    result[group] = {
      group, lastTrainedAt, restHours,
      readyAt, ready: readyAt <= now,
      remainingMs: Math.max(0, readyAt - now),
    }
  })
  return result
}

/** 一个训练模板涉及哪些训练部位 */
export const getTemplateGroups = (template: WorkoutTemplate, exercises: Exercise[]): MuscleGroup[] => {
  const groups: MuscleGroup[] = []
  template.exercises.forEach((plan) => {
    const exercise = exercises.find((item) => item.id === plan.exerciseId)
    if (!exercise) return
    exercise.primaryMuscles.forEach((muscle) => {
      const group = muscleGroup(muscle)
      if (!groups.includes(group)) groups.push(group)
    })
  })
  return groups.sort((a, b) => GROUP_ORDER.indexOf(a) - GROUP_ORDER.indexOf(b))
}

export interface TemplateScheduleStatus {
  template: WorkoutTemplate
  groups: MuscleGroup[]
  ready: boolean
  readyAt: number
  remainingMs: number
  blockingGroup: MuscleGroup | null
  lastDoneAt: number | null
}

export const getTemplateStatus = (
  template: WorkoutTemplate,
  exercises: Exercise[],
  recovery: Record<MuscleGroup, GroupRecovery>,
  sessions: AppData['sessions'],
  now = Date.now(),
): TemplateScheduleStatus => {
  const groups = getTemplateGroups(template, exercises)
  let readyAt = 0
  let blockingGroup: MuscleGroup | null = null
  groups.forEach((group) => {
    const info = recovery[group]
    if (info && info.readyAt > readyAt) {
      readyAt = info.readyAt
      blockingGroup = group
    }
  })
  const lastDone = sessions
    .filter((session) => session.templateId === template.id)
    .reduce((latest, session) => Math.max(latest, new Date(session.endedAt).getTime()), 0)
  return {
    template, groups,
    ready: readyAt <= now,
    readyAt,
    remainingMs: Math.max(0, readyAt - now),
    blockingGroup,
    lastDoneAt: lastDone || null,
  }
}

export interface IntervalRecommendation {
  recommended: TemplateScheduleStatus | null
  ready: boolean
  statuses: TemplateScheduleStatus[]
}

/**
 * 按恢复间隔推荐今天该练哪个模板：
 * 1. 优先选择所有目标部位都已恢复的模板；
 * 2. 多个可练时，选择最久没练过的模板；
 * 3. 全部未恢复时，给出最快恢复的模板和还需等待的时间。
 */
export const getIntervalRecommendation = (data: AppData, exercises: Exercise[], now = Date.now()): IntervalRecommendation => {
  const recovery = getGroupRecovery(data, exercises, now)
  const statuses = data.templates
    .map((template) => getTemplateStatus(template, exercises, recovery, data.sessions, now))
    .filter((status) => status.groups.length > 0)
  const readyList = statuses
    .filter((status) => status.ready)
    .sort((a, b) => (a.lastDoneAt ?? 0) - (b.lastDoneAt ?? 0) || a.readyAt - b.readyAt)
  if (readyList.length) return { recommended: readyList[0], ready: true, statuses }
  const waiting = [...statuses].sort((a, b) => a.readyAt - b.readyAt)
  return { recommended: waiting[0] ?? null, ready: false, statuses }
}

export const formatWaitTime = (ms: number) => {
  if (ms <= 0) return '已恢复'
  const totalMinutes = Math.ceil(ms / 60000)
  const days = Math.floor(totalMinutes / 1440)
  const hours = Math.floor((totalMinutes % 1440) / 60)
  const minutes = totalMinutes % 60
  if (days > 0) return `${days} 天${hours ? ` ${hours} 小时` : ''}`
  if (hours > 0) return `${hours} 小时${minutes ? ` ${minutes} 分` : ''}`
  return `${minutes} 分钟`
}

export const formatReadyAt = (timestamp: number) => {
  const date = new Date(timestamp)
  return `${date.getMonth() + 1}月${date.getDate()}日 ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

/** 列表里用的紧凑等待时间：2天20时 / 12小时11分 / 4分钟 */
export const formatCompactWait = (ms: number) => {
  if (ms <= 0) return '已恢复'
  const totalMinutes = Math.ceil(ms / 60000)
  const days = Math.floor(totalMinutes / 1440)
  const hours = Math.floor((totalMinutes % 1440) / 60)
  const minutes = totalMinutes % 60
  if (days > 0) return days + '天' + (hours ? hours + '时' : '')
  if (hours > 0) return hours + '小时' + (minutes ? minutes + '分' : '')
  return minutes + '分钟'
}
