import { describe, expect, it } from 'vitest'
import { getPeriodRange, getProgressionAdvice, sessionVolume, summarizeSessions } from './stats'
import { DEFAULT_RECOVERY_HOURS, getGroupRecovery, getIntervalRecommendation } from './schedule'
import { SEED_EXERCISES } from '../data/exercises'
import type { AppData, TrainingSession, WorkoutTemplate } from '../types'

const set = (weight: number, reps: number, options?: { rir?: number | null; warmup?: boolean; completed?: boolean }) => ({
  id: `s-${weight}-${reps}-${Math.random()}`, weight, reps,
  rir: options?.rir ?? null, warmup: options?.warmup ?? false, completed: options?.completed ?? true,
})

const session = (endedAt: string, sets: ReturnType<typeof set>[]): TrainingSession => ({
  id: `w-${endedAt}`, templateId: null, name: '测试训练', startedAt: endedAt, endedAt, durationSeconds: 3600,
  exercises: [{ id: 'we-1', exerciseId: 'barbell-bench-press', note: '', sets }],
})

const dataWith = (sessions: TrainingSession[], overrides: Partial<AppData> = {}): AppData => ({
  version: 1, customExercises: [], templates: [], sessions, draft: null, bodyEntries: [], favorites: [], exerciseNotes: {}, releaseLogs: [],
  settings: {
    displayName: '', restTimerEnabled: true, keepScreenOn: true, backupReminderDays: 14, lastBackupAt: null,
    scheduleMode: 'weekday', recoveryHours: { ...DEFAULT_RECOVERY_HOURS }, muscleRecoveryHours: {},
  },
  ...overrides,
})

describe('sessionVolume 容量计算', () => {
  it('只统计已完成的正式组，热身组与未完成组不计入', () => {
    const s = session('2026-12-28T10:00:00', [
      set(40, 15, { warmup: true }),
      set(60, 8),
      set(80, 5),
      set(80, 5),
      set(100, 3, { completed: false }),
    ])
    expect(sessionVolume(s)).toBe(60 * 8 + 80 * 5 + 80 * 5)
  })

  it('与需求文档口径一致：40×15 + 60×8 + 80×5×2 = 1880', () => {
    const s = session('2026-12-28T10:00:00', [set(40, 15), set(60, 8), set(80, 5), set(80, 5)])
    expect(sessionVolume(s)).toBe(1880)
  })
})

describe('summarizeSessions 周期统计', () => {
  it('按周汇总次数、容量与主要目标肌正式组数', () => {
    const monday = session('2026-12-28T10:00:00', [set(60, 10), set(60, 10)])
    const wednesday = session('2026-12-30T10:00:00', [set(70, 8)])
    const data = dataWith([monday, wednesday])
    const summary = summarizeSessions(data.sessions, [], getPeriodRange('week', new Date('2026-12-30T12:00:00')))
    expect(summary.sessions).toBe(2)
    expect(summary.days).toBe(2)
    expect(summary.workingSets).toBe(3)
    expect(summary.volume).toBe(60 * 10 * 2 + 70 * 8)
  })

  it('范围外的训练不计入', () => {
    const old = session('2026-11-01T10:00:00', [set(60, 10)])
    const data = dataWith([old])
    const summary = summarizeSessions(data.sessions, [], getPeriodRange('week', new Date('2026-12-30T12:00:00')))
    expect(summary.sessions).toBe(0)
    expect(summary.volume).toBe(0)
  })
})

describe('getProgressionAdvice 进步建议', () => {
  const plan = { id: 'p1', exerciseId: 'barbell-bench-press', targetSets: 3, repMin: 6, repMax: 10, targetRir: 2, restSeconds: 150, note: '' }

  it('无历史记录时建议先建立基准', () => {
    const advice = getProgressionAdvice(dataWith([]), plan)
    expect(advice.tone).toBe('hold')
    expect(advice.suggestedWeight).toBeNull()
  })

  it('全部正式组达到次数上限且余力充足时建议加重（杠铃 +2.5kg）', () => {
    const last = session('2026-12-28T10:00:00', [set(80, 10, { rir: 2 }), set(80, 10, { rir: 3 }), set(80, 11, { rir: 2 })])
    const advice = getProgressionAdvice(dataWith([last]), plan)
    expect(advice.tone).toBe('up')
    expect(advice.suggestedWeight).toBe(82.5)
  })

  it('未达次数下限时建议保持当前重量', () => {
    const last = session('2026-12-28T10:00:00', [set(80, 9), set(80, 5), set(80, 8)])
    const advice = getProgressionAdvice(dataWith([last]), plan)
    expect(advice.tone).toBe('hold')
    expect(advice.suggestedWeight).toBe(80)
  })

  it('自重动作（重量为 0）不会建议加重', () => {
    const last = session('2026-12-28T10:00:00', [set(0, 10, { rir: 2 }), set(0, 10, { rir: 2 })])
    const advice = getProgressionAdvice(dataWith([last]), plan)
    expect(advice.tone).not.toBe('up')
  })
})

describe('按恢复间隔排期', () => {
  const plan = (exerciseId: string) => ({ id: `p-${exerciseId}`, exerciseId, targetSets: 3, repMin: 8, repMax: 12, targetRir: 2, restSeconds: 90, note: '' })
  const template = (id: string, exerciseId: string): WorkoutTemplate => ({ id, name: id, description: '', weekdays: [], exercises: [plan(exerciseId)], updatedAt: '2026-01-01T00:00:00.000Z' })
  const sessionAt = (endedAt: string, templateId: string, exerciseId: string): TrainingSession => ({
    id: `w-${templateId}-${endedAt}`, templateId, name: templateId, startedAt: endedAt, endedAt, durationSeconds: 3600,
    exercises: [{ id: `we-${templateId}`, exerciseId, note: '', sets: [set(60, 10)] }],
  })
  const now = new Date('2026-12-30T12:00:00').getTime()

  it('胸部训练后 72 小时内未恢复，超过后恢复', () => {
    const recent = sessionAt('2026-12-29T12:00:00', 'tpl-push', 'barbell-bench-press')
    const recovery = getGroupRecovery(dataWith([recent]), SEED_EXERCISES, now)
    expect(recovery['胸'].ready).toBe(false)
    expect(recovery['胸'].remainingMs).toBe(48 * 3600_000)
    const old = sessionAt('2026-12-26T10:00:00', 'tpl-push', 'barbell-bench-press')
    expect(getGroupRecovery(dataWith([old]), SEED_EXERCISES, now)['胸'].ready).toBe(true)
  })

  it('优先推荐已恢复且最久没练的模板；未恢复的模板不会排在前面', () => {
    const templates = [template('tpl-push', 'barbell-bench-press'), template('tpl-pull', 'lat-pulldown')]
    const sessions = [
      sessionAt('2026-12-26T12:00:00', 'tpl-push', 'barbell-bench-press'), // 胸部已恢复
      sessionAt('2026-12-30T11:00:00', 'tpl-pull', 'lat-pulldown'), // 背部刚练，未恢复
    ]
    const result = getIntervalRecommendation(dataWith(sessions, { templates }), SEED_EXERCISES, now)
    expect(result.ready).toBe(true)
    expect(result.recommended?.template.id).toBe('tpl-push')
  })

  it('所有模板都未恢复时返回等待状态和最快可练的模板', () => {
    const templates = [template('tpl-push', 'barbell-bench-press'), template('tpl-pull', 'lat-pulldown')]
    const sessions = [
      sessionAt('2026-12-30T00:00:00', 'tpl-push', 'barbell-bench-press'), // 还需 60h
      sessionAt('2026-12-29T20:00:00', 'tpl-pull', 'lat-pulldown'), // 还需 56h
    ]
    const result = getIntervalRecommendation(dataWith(sessions, { templates }), SEED_EXERCISES, now)
    expect(result.ready).toBe(false)
    expect(result.recommended?.template.id).toBe('tpl-pull')
    expect(result.recommended?.remainingMs).toBe(56 * 3600_000)
  })
})
