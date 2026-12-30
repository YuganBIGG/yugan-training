export type MuscleId =
  | 'chest_upper' | 'chest_mid' | 'chest_lower' | 'pectoralis_minor'
  | 'delt_front' | 'delt_mid' | 'delt_rear'
  | 'supraspinatus' | 'infraspinatus' | 'subscapularis' | 'teres_minor'
  | 'lats' | 'teres' | 'traps_upper' | 'traps_mid' | 'traps_lower' | 'rhomboids' | 'erectors' | 'multifidi' | 'serratus' | 'levator_scapulae'
  | 'biceps_long' | 'biceps_short' | 'brachialis' | 'brachioradialis' | 'forearms' | 'forearm_extensors' | 'coracobrachialis'
  | 'triceps_long' | 'triceps_lateral' | 'triceps_medial'
  | 'abs_upper' | 'abs_lower' | 'obliques' | 'core_deep' | 'quadratus_lumborum' | 'scalenes'
  | 'glute_max' | 'glute_med' | 'glute_min' | 'piriformis' | 'quads' | 'vastus_intermedius' | 'adductors' | 'adductor_magnus' | 'sartorius' | 'gracilis'
  | 'hamstrings' | 'iliopsoas' | 'tfl' | 'calves_gastro' | 'calves_soleus' | 'tibialis_anterior' | 'tibialis_posterior' | 'peroneals' | 'popliteus'
  | 'sternocleidomastoid' | 'neck_extensors'

export type MuscleGroup = '胸' | '肩' | '背' | '手臂' | '核心' | '腿臀' | '颈部'

export type Equipment = '杠铃' | '哑铃' | '器械' | '绳索' | '自重' | '壶铃' | '弹力带'
export type AnimationKind = 'press' | 'incline' | 'fly' | 'pull' | 'row' | 'curl' | 'raise' | 'squat' | 'hinge' | 'extend' | 'crunch'

export interface Exercise {
  id: string
  name: string
  shortName: string
  primaryMuscles: MuscleId[]
  secondaryMuscles: MuscleId[]
  equipment: Equipment
  difficulty: '入门' | '进阶'
  animation: AnimationKind
  instructions: string[]
  mistakes: string[]
  custom?: boolean
}

export interface ExerciseLogNote {
  id: string
  sessionId: string
  date: string
  text: string
}

/** 动作库里的个人内容：训练习惯、自定义要领/常见错误，以及从训练记录同步来的心得 */
export interface ExerciseNote {
  cues: string
  instructions: string[]
  mistakes: string[]
  logs: ExerciseLogNote[]
}

export type ScheduleMode = 'weekday' | 'interval'

export interface PlanExercise {
  id: string
  exerciseId: string
  targetSets: number
  repMin: number
  repMax: number
  targetRir: number
  restSeconds: number
  note: string
}

export interface WorkoutTemplate {
  id: string
  name: string
  description: string
  weekdays: number[]
  exercises: PlanExercise[]
  updatedAt: string
}

export interface WorkoutSet {
  id: string
  weight: number
  reps: number
  rir: number | null
  warmup: boolean
  completed: boolean
}

export interface WorkoutExercise {
  id: string
  exerciseId: string
  note: string
  sets: WorkoutSet[]
}

export interface WorkoutDraft {
  id: string
  templateId: string | null
  name: string
  startedAt: string
  exercises: WorkoutExercise[]
}

export interface TrainingSession extends WorkoutDraft {
  endedAt: string
  durationSeconds: number
}

export interface BodyEntry {
  id: string
  date: string
  weight: number | null
  chest: number | null
  waist: number | null
  arm: number | null
  thigh: number | null
  note: string
  photos: string[]
}

/** 一次针对某块肌肉的主动恢复 / 松解记录，会让疲劳值小幅下降 */
export interface ReleaseLog {
  id: string
  muscle: MuscleId
  at: string
  note: string
}

export interface AppSettings {
  displayName: string
  restTimerEnabled: boolean
  keepScreenOn: boolean
  backupReminderDays: number
  lastBackupAt: string | null
  scheduleMode: ScheduleMode
  recoveryHours: Record<MuscleGroup, number>
  /** 单块肌肉自定义恢复小时数，未填时使用内置的文献参考值 */
  muscleRecoveryHours: Partial<Record<MuscleId, number>>
}

export interface AppData {
  version: 1
  customExercises: Exercise[]
  templates: WorkoutTemplate[]
  sessions: TrainingSession[]
  draft: WorkoutDraft | null
  bodyEntries: BodyEntry[]
  favorites: string[]
  exerciseNotes: Record<string, ExerciseNote>
  releaseLogs: ReleaseLog[]
  settings: AppSettings
}

export type TabId = 'today' | 'plans' | 'exercises' | 'fatigue' | 'stats'
