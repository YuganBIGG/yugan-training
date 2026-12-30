import { describe, expect, it } from 'vitest'
import { SEED_EXERCISES } from '../data/exercises'
import { RECOVERY_REFERENCES } from '../data/recovery'
import { FATIGUE, getFatigueAdvice, getFatigueOverview, getFatigueProjection, getMuscleFatigue, getWorkoutMuscleLoads } from './fatigue'
import { DEFAULT_RECOVERY_HOURS } from './schedule'
import type { AppData, MuscleId, TrainingSession, WorkoutSet } from '../types'
import { MUSCLES } from '../data/muscles'

const set = (weight: number, reps: number, o?: { rir?: number | null; warmup?: boolean; completed?: boolean }): WorkoutSet => ({
  id: `s-${Math.random()}`, weight, reps, rir: o?.rir ?? 2, warmup: o?.warmup ?? false, completed: o?.completed ?? true,
})
const session = (endedAt: string, items: { exerciseId: string; sets: WorkoutSet[] }[]): TrainingSession => ({
  id: `w-${endedAt}`, templateId: null, name: '测试', startedAt: endedAt, endedAt, durationSeconds: 3600,
  exercises: items.map((item, i) => ({ id: `we-${i}`, exerciseId: item.exerciseId, note: '', sets: item.sets })),
})
const dataWith = (sessions: TrainingSession[], extra: Partial<AppData> = {}): AppData => ({
  version: 1, customExercises: [], templates: [], sessions, draft: null, bodyEntries: [], favorites: [], exerciseNotes: {}, releaseLogs: [],
  settings: { displayName: '', restTimerEnabled: true, keepScreenOn: true, backupReminderDays: 14, lastBackupAt: null, scheduleMode: 'weekday', recoveryHours: { ...DEFAULT_RECOVERY_HOURS }, muscleRecoveryHours: {} },
  ...extra,
})
const now = new Date('2026-12-30T20:00:00').getTime()

describe('肌肉参考恢复时长', () => {
  it('覆盖全部肌肉（57 块，含深层），三角肌约 24–36h，背阔肌 48–72h，大肌群恢复更久', () => {
    expect(MUSCLES.length).toBeGreaterThanOrEqual(57)
    MUSCLES.forEach((muscle) => { expect(RECOVERY_REFERENCES[muscle.id].hours).toBeGreaterThanOrEqual(18) })
    expect(RECOVERY_REFERENCES.delt_front.hours).toBe(24)
    expect(RECOVERY_REFERENCES.lats.hours).toBe(60)
    expect(RECOVERY_REFERENCES.quads.hours).toBeGreaterThanOrEqual(60)
    expect(RECOVERY_REFERENCES.forearms.hours).toBeLessThan(RECOVERY_REFERENCES.chest_mid.hours)
  })
})

describe('疲劳累积：主要目标肌与协同肌', () => {
  const chestDay = session('2026-12-30T11:00:00', [
    { exerciseId: 'barbell-bench-press', sets: [set(80, 8), set(80, 8), set(80, 8)] },
    { exerciseId: 'incline-barbell-press', sets: [set(70, 9), set(70, 9), set(70, 9)] },
    { exerciseId: 'cable-fly', sets: [set(30, 12), set(30, 12), set(30, 12)] },
  ])

  it('练胸会同时让肩前束与肱三头肌产生疲劳，但低于胸大肌', () => {
    const map = getMuscleFatigue(dataWith([chestDay]), SEED_EXERCISES, now)
    expect(map.chest_mid.value).toBeGreaterThan(60)
    expect(map.delt_front.value).toBeGreaterThan(20)
    expect(map.delt_front.value).toBeLessThan(map.chest_mid.value)
    expect(map.triceps_lateral.value).toBeGreaterThan(5)
    expect(map.lats.value).toBe(0)
  })

  it('未完成组与热身组不计入疲劳', () => {
    const lazy = session('2026-12-30T11:00:00', [{ exerciseId: 'barbell-bench-press', sets: [set(40, 15, { warmup: true }), set(80, 8, { completed: false })] }])
    const map = getMuscleFatigue(dataWith([lazy]), SEED_EXERCISES, now)
    expect(map.chest_mid.value).toBe(0)
  })

  it('RIR 越低（越接近力竭），同样的组数产生更高疲劳', () => {
    const hard = session('2026-12-30T11:00:00', [{ exerciseId: 'barbell-bench-press', sets: [set(80, 8, { rir: 0 })] }])
    const easy = session('2026-12-30T11:00:00', [{ exerciseId: 'barbell-bench-press', sets: [set(80, 8, { rir: 4 })] }])
    expect(getMuscleFatigue(dataWith([hard]), SEED_EXERCISES, now).chest_mid.value)
      .toBeGreaterThan(getMuscleFatigue(dataWith([easy]), SEED_EXERCISES, now).chest_mid.value)
  })

  it('一次训练带来的肌肉负荷清单区分主要/协同', () => {
    const loads = getWorkoutMuscleLoads(chestDay, SEED_EXERCISES)
    const delt = loads.find((item) => item.muscle === 'delt_front')
    expect(delt?.role).toBe('secondary')
    expect(loads.find((item) => item.muscle === 'chest_mid')?.role).toBe('primary')
  })
})

describe('疲劳随时间衰减与恢复倒计时', () => {
  const latDay = session('2026-12-30T11:00:00', [
    { exerciseId: 'lat-pulldown', sets: [set(60, 10), set(60, 10), set(60, 10)] },
    { exerciseId: 'pull-up', sets: [set(0, 8), set(0, 8), set(0, 8)] },
  ])

  it('背阔肌在高容量训练后 48 小时仍未完全恢复，约 48–72 小时恢复', () => {
    const map = getMuscleFatigue(dataWith([latDay]), SEED_EXERCISES, now)
    const info = map.lats
    expect(info.value).toBeGreaterThan(70)
    expect(info.remainingMs).toBeGreaterThan(36 * 3600_000)
    expect(info.remainingMs).toBeLessThan(80 * 3600_000)
    expect(info.ready).toBe(false)
  })

  it('三角肌前束在练胸日后约 24 小时恢复到阈值以下', () => {
    const chestDay = session('2026-12-30T11:00:00', [
      { exerciseId: 'barbell-bench-press', sets: [set(80, 8), set(80, 8), set(80, 8)] },
      { exerciseId: 'incline-barbell-press', sets: [set(70, 9), set(70, 9), set(70, 9)] },
      { exerciseId: 'cable-fly', sets: [set(30, 12), set(30, 12), set(30, 12)] },
    ])
    const info = getMuscleFatigue(dataWith([chestDay]), SEED_EXERCISES, now).delt_front
    expect(info.remainingMs).toBeGreaterThan(6 * 3600_000)
    expect(info.remainingMs).toBeLessThan(30 * 3600_000)
  })

  it('三天没有练胸，胸部疲劳随时间降到已恢复', () => {
    const old = session('2026-12-26T11:00:00', [{ exerciseId: 'barbell-bench-press', sets: [set(80, 8), set(80, 8), set(80, 8)] }])
    const data = dataWith([old])
    const fresh = getMuscleFatigue(data, SEED_EXERCISES, new Date('2026-12-27T11:00:00').getTime())
    const later = getMuscleFatigue(data, SEED_EXERCISES, new Date('2026-12-29T20:00:00').getTime())
    expect(fresh.chest_mid.value).toBeGreaterThan(20)
    expect(later.chest_mid.value).toBeLessThan(FATIGUE.readyThreshold)
    expect(later.chest_mid.ready).toBe(true)
  })

  it('未来预览：+24 小时后的疲劳低于现在，且不会改变已恢复判断的方向', () => {
    const data = dataWith([latDay])
    const nowProjection = getFatigueProjection(data, SEED_EXERCISES, now, 0)
    const next = getFatigueProjection(data, SEED_EXERCISES, now, 24)
    expect(next.lats).toBeLessThan(nowProjection.lats)
    expect(next.chest_mid).toBe(0)
  })
})

describe('松解记录与建议', () => {
  const chestDay = session('2026-12-30T11:00:00', [{ exerciseId: 'barbell-bench-press', sets: [set(80, 8), set(80, 8), set(80, 8)] }])

  it('记录松解后该肌肉疲劳下降约 15%', () => {
    const base = getMuscleFatigue(dataWith([chestDay]), SEED_EXERCISES, now).chest_mid.value
    const released = getMuscleFatigue(dataWith([chestDay], { releaseLogs: [{ id: 'r1', muscle: 'chest_mid' as MuscleId, at: new Date(now - 1000).toISOString(), note: '' }] }), SEED_EXERCISES, now).chest_mid.value
    expect(released).toBeCloseTo(base * (1 - FATIGUE.releaseRelief), 1)
  })

  it('高疲劳时给出优先训练部位与需要避开/松解的部位', () => {
    const data = dataWith([chestDay])
    const map = getMuscleFatigue(data, SEED_EXERCISES, now)
    const advice = getFatigueAdvice(map)
    expect(advice.tone).toBe('caution')
    expect(advice.avoid).toContain('胸')
    expect(advice.suggested.length).toBeGreaterThan(0)
    expect(getFatigueOverview(map).averageRecovery).toBeLessThan(100)
  })

  it('没有训练记录时不会给出虚假疲劳', () => {
    const map = getMuscleFatigue(dataWith([]), SEED_EXERCISES, now)
    expect(getFatigueOverview(map).overallValue).toBe(0)
    expect(getFatigueAdvice(map).tone).toBe('ready')
  })
})
