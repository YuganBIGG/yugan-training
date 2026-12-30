import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { INITIAL_TEMPLATES, SEED_EXERCISES } from '../data/exercises'
import { normalizeMuscleIds } from '../data/muscles'
import { DEFAULT_RECOVERY_HOURS } from '../lib/schedule'
import { loadLocalData, saveLocalData } from '../lib/storage'
import { lastExercisePerformance } from '../lib/stats'
import { uid } from '../lib/utils'
import type { AppData, AppSettings, BodyEntry, Exercise, ExerciseNote, MuscleId, ReleaseLog, TrainingSession, WorkoutDraft, WorkoutTemplate } from '../types'

export const EMPTY_EXERCISE_NOTE: ExerciseNote = { cues: '', instructions: [], mistakes: [], logs: [] }

const initialData = (): AppData => ({
  version: 1,
  customExercises: [],
  templates: INITIAL_TEMPLATES,
  sessions: [],
  draft: null,
  bodyEntries: [],
  favorites: [],
  exerciseNotes: {},
  releaseLogs: [],
  settings: {
    displayName: '', restTimerEnabled: true, keepScreenOn: true, backupReminderDays: 14, lastBackupAt: null,
    scheduleMode: 'weekday', recoveryHours: { ...DEFAULT_RECOVERY_HOURS }, muscleRecoveryHours: {},
  },
})

const normalizeExerciseNote = (value: Partial<ExerciseNote> | undefined): ExerciseNote => ({
  cues: typeof value?.cues === 'string' ? value.cues : '',
  instructions: Array.isArray(value?.instructions) ? value.instructions.filter((line) => typeof line === 'string' && line.trim()) : [],
  mistakes: Array.isArray(value?.mistakes) ? value.mistakes.filter((line) => typeof line === 'string' && line.trim()) : [],
  logs: Array.isArray(value?.logs) ? value.logs.filter((log) => log && typeof log.text === 'string') : [],
})

const normalizeExercise = (exercise: Exercise): Exercise => ({
  ...exercise,
  primaryMuscles: normalizeMuscleIds(exercise.primaryMuscles),
  secondaryMuscles: normalizeMuscleIds(exercise.secondaryMuscles).filter((id) => !normalizeMuscleIds(exercise.primaryMuscles).includes(id)),
})

const normalizeData = (value: Partial<AppData>): AppData => {
  const base = initialData()
  const incomingSettings = (value.settings ?? {}) as Partial<AppSettings>
  const notes: Record<string, ExerciseNote> = {}
  Object.entries(value.exerciseNotes ?? {}).forEach(([id, note]) => { notes[id] = normalizeExerciseNote(note) })
  return {
    ...base,
    ...value,
    version: 1,
    customExercises: (value.customExercises ?? []).map(normalizeExercise),
    templates: value.templates ?? INITIAL_TEMPLATES,
    sessions: (value.sessions ?? []).map((session) => ({
      ...session,
      exercises: session.exercises.map((item) => ({ ...item, note: item.note ?? '' })),
    })),
    bodyEntries: value.bodyEntries ?? [],
    favorites: value.favorites ?? [],
    exerciseNotes: notes,
    releaseLogs: Array.isArray(value.releaseLogs) ? value.releaseLogs.filter((log) => log && typeof log.muscle === 'string' && typeof log.at === 'string') : [],
    draft: value.draft ?? null,
    settings: {
      ...base.settings,
      ...incomingSettings,
      scheduleMode: incomingSettings.scheduleMode === 'interval' ? 'interval' : 'weekday',
      recoveryHours: { ...DEFAULT_RECOVERY_HOURS, ...(incomingSettings.recoveryHours ?? {}) },
      muscleRecoveryHours: incomingSettings.muscleRecoveryHours && typeof incomingSettings.muscleRecoveryHours === 'object' ? incomingSettings.muscleRecoveryHours : {},
    },
  }
}

interface StoreValue {
  data: AppData
  ready: boolean
  exercises: Exercise[]
  updateData: (updater: (data: AppData) => AppData) => void
  startWorkout: (templateId?: string) => void
  finishWorkout: () => TrainingSession | null
  saveTemplate: (template: WorkoutTemplate) => void
  deleteTemplate: (id: string) => void
  saveCustomExercise: (exercise: Exercise) => void
  saveBodyEntry: (entry: BodyEntry) => void
  updateSettings: (settings: Partial<AppSettings>) => void
  logRelease: (muscle: MuscleId, note?: string) => void
  removeRelease: (id: string) => void
  importData: (value: AppData) => void
}

const Store = createContext<StoreValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(initialData)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    loadLocalData().then((stored) => {
      if (stored) setData(normalizeData(stored))
    }).catch(() => undefined).finally(() => setReady(true))
  }, [])

  useEffect(() => {
    if (ready) saveLocalData(data).catch(() => undefined)
  }, [data, ready])

  const updateData = useCallback((updater: (data: AppData) => AppData) => setData((current) => updater(current)), [])
  const exercises = useMemo(() => [...SEED_EXERCISES, ...data.customExercises], [data.customExercises])

  const startWorkout = useCallback((templateId?: string) => {
    setData((current) => {
      if (current.draft) return current
      const template = current.templates.find((item) => item.id === templateId)
      const draft: WorkoutDraft = {
        id: uid('workout'), templateId: template?.id ?? null,
        name: template?.name ?? '自由训练', startedAt: new Date().toISOString(),
        exercises: template?.exercises.map((plan) => {
          const last = lastExercisePerformance(current, plan.exerciseId)
          return {
            id: uid('workout-exercise'), exerciseId: plan.exerciseId, note: plan.note,
            sets: Array.from({ length: plan.targetSets }, (_, index) => {
              const previous = last?.sets.filter((set) => !set.warmup)[index] ?? last?.sets.at(-1)
              return { id: uid('set'), weight: previous?.weight ?? 0, reps: previous?.reps ?? plan.repMin, rir: previous?.rir ?? plan.targetRir, warmup: false, completed: false }
            }),
          }
        }) ?? [],
      }
      return { ...current, draft }
    })
  }, [])

  const finishWorkout = useCallback(() => {
    let finished: TrainingSession | null = null
    setData((current) => {
      if (!current.draft) return current
      const draft = current.draft
      const exercisesDone = draft.exercises
        .map((item) => ({ ...item, sets: item.sets.filter((set) => set.completed) }))
        .filter((item) => item.sets.length)
      if (!exercisesDone.length) return current
      const endedAt = new Date().toISOString()
      finished = {
        ...draft, exercises: exercisesDone, endedAt,
        durationSeconds: Math.max(1, Math.round((new Date(endedAt).getTime() - new Date(draft.startedAt).getTime()) / 1000)),
      }
      // 把本次训练里写下的心得自动同步到动作库
      const notes: Record<string, ExerciseNote> = { ...current.exerciseNotes }
      let notesChanged = false
      exercisesDone.forEach((item) => {
        const text = item.note.trim()
        if (!text) return
        const existing = notes[item.exerciseId] ?? EMPTY_EXERCISE_NOTE
        if (existing.logs.some((log) => log.sessionId === draft.id)) return
        notes[item.exerciseId] = {
          ...existing,
          logs: [{ id: uid('log'), sessionId: draft.id, date: endedAt, text }, ...existing.logs],
        }
        notesChanged = true
      })
      return {
        ...current,
        draft: null,
        sessions: [finished, ...current.sessions],
        exerciseNotes: notesChanged ? notes : current.exerciseNotes,
      }
    })
    return finished
  }, [])

  const value: StoreValue = {
    data, ready, exercises, updateData, startWorkout, finishWorkout,
    saveTemplate: (template) => updateData((current) => {
      const exists = current.templates.some((item) => item.id === template.id)
      return { ...current, templates: exists ? current.templates.map((item) => item.id === template.id ? template : item) : [template, ...current.templates] }
    }),
    deleteTemplate: (id) => updateData((current) => ({ ...current, templates: current.templates.filter((item) => item.id !== id) })),
    saveCustomExercise: (exercise) => updateData((current) => {
      const exists = current.customExercises.some((item) => item.id === exercise.id)
      return { ...current, customExercises: exists ? current.customExercises.map((item) => item.id === exercise.id ? exercise : item) : [...current.customExercises, exercise] }
    }),
    saveBodyEntry: (entry) => updateData((current) => ({ ...current, bodyEntries: [entry, ...current.bodyEntries.filter((item) => item.date !== entry.date)] })),
    updateSettings: (settings) => updateData((current) => ({ ...current, settings: { ...current.settings, ...settings } })),
    logRelease: (muscle, note = '') => updateData((current) => {
      const entry: ReleaseLog = { id: uid('release'), muscle, at: new Date().toISOString(), note }
      return { ...current, releaseLogs: [entry, ...current.releaseLogs].slice(0, 200) }
    }),
    removeRelease: (id) => updateData((current) => ({ ...current, releaseLogs: current.releaseLogs.filter((log) => log.id !== id) })),
    importData: (value) => setData(normalizeData(value)),
  }

  return <Store.Provider value={value}>{children}</Store.Provider>
}

export const useApp = () => {
  const context = useContext(Store)
  if (!context) throw new Error('AppProvider missing')
  return context
}
