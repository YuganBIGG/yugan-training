import type { MuscleGroup, MuscleId } from '../types'

export interface MuscleInfo {
  id: MuscleId
  name: string
  short: string
  group: MuscleGroup
  side: 'front' | 'back' | 'both'
  /** 深层肌肉：位于浅层之下，普通视觉难以直接看到 */
  deep?: boolean
}

export const MUSCLE_GROUPS: { id: MuscleGroup; label: string; hint: string }[] = [
  { id: '胸', label: '胸部', hint: '上胸 · 中胸 · 下胸 · 胸小肌（深层）' },
  { id: '肩', label: '肩部', hint: '三角肌前中后束 · 肩袖四肌（深层）' },
  { id: '背', label: '背部', hint: '背阔肌 · 斜方肌 · 菱形肌 · 竖脊肌 · 多裂肌（深层）' },
  { id: '手臂', label: '手臂', hint: '二头 · 三头 · 前臂屈伸 · 肱肌与喙肱肌（深层）' },
  { id: '核心', label: '核心', hint: '上腹 · 下腹 · 腹斜肌 · 腹横肌 · 腰方肌 · 斜角肌' },
  { id: '腿臀', label: '腿臀', hint: '臀肌 · 股四 · 腘绳 · 小腿 · 髋与大腿深层' },
  { id: '颈部', label: '颈部', hint: '胸锁乳突肌 · 颈伸肌群' },
]

export const MUSCLES: MuscleInfo[] = [
  // 胸部
  { id: 'chest_upper', name: '上胸（胸大肌锁骨部）', short: '上胸', group: '胸', side: 'front' },
  { id: 'chest_mid', name: '中胸（胸大肌胸肋部）', short: '中胸', group: '胸', side: 'front' },
  { id: 'chest_lower', name: '下胸（胸大肌腹部）', short: '下胸', group: '胸', side: 'front' },
  { id: 'pectoralis_minor', name: '胸小肌（深层）', short: '胸小', group: '胸', side: 'front', deep: true },
  // 肩部
  { id: 'delt_front', name: '三角肌前束', short: '前束', group: '肩', side: 'front' },
  { id: 'delt_mid', name: '三角肌中束', short: '中束', group: '肩', side: 'both' },
  { id: 'delt_rear', name: '三角肌后束', short: '后束', group: '肩', side: 'back' },
  { id: 'supraspinatus', name: '冈上肌（肩袖·深层）', short: '冈上', group: '肩', side: 'back', deep: true },
  { id: 'infraspinatus', name: '冈下肌（肩袖·深层）', short: '冈下', group: '肩', side: 'back', deep: true },
  { id: 'subscapularis', name: '肩胛下肌（肩袖·深层）', short: '肩胛下', group: '肩', side: 'front', deep: true },
  { id: 'teres_minor', name: '小圆肌（肩袖·深层）', short: '小圆', group: '肩', side: 'back', deep: true },
  // 背部
  { id: 'lats', name: '背阔肌', short: '背阔', group: '背', side: 'back' },
  { id: 'teres', name: '大圆肌', short: '大圆', group: '背', side: 'back' },
  { id: 'traps_upper', name: '斜方肌上束', short: '斜方上', group: '背', side: 'back' },
  { id: 'traps_mid', name: '斜方肌中束', short: '斜方中', group: '背', side: 'back' },
  { id: 'traps_lower', name: '斜方肌下束', short: '斜方下', group: '背', side: 'back' },
  { id: 'rhomboids', name: '菱形肌', short: '菱形', group: '背', side: 'back' },
  { id: 'erectors', name: '竖脊肌（下背）', short: '竖脊', group: '背', side: 'back' },
  { id: 'multifidi', name: '多裂肌（深层·脊柱稳定）', short: '多裂', group: '背', side: 'back', deep: true },
  { id: 'serratus', name: '前锯肌', short: '前锯', group: '背', side: 'front' },
  { id: 'levator_scapulae', name: '肩胛提肌（颈肩）', short: '肩胛提', group: '背', side: 'back' },
  // 手臂
  { id: 'biceps_long', name: '肱二头肌长头', short: '二头长', group: '手臂', side: 'front' },
  { id: 'biceps_short', name: '肱二头肌短头', short: '二头短', group: '手臂', side: 'front' },
  { id: 'brachialis', name: '肱肌（深层屈肘）', short: '肱肌', group: '手臂', side: 'both', deep: true },
  { id: 'coracobrachialis', name: '喙肱肌（深层肩屈）', short: '喙肱', group: '手臂', side: 'front', deep: true },
  { id: 'brachioradialis', name: '肱桡肌', short: '肱桡', group: '手臂', side: 'both' },
  { id: 'forearms', name: '前臂屈肌群（握力侧）', short: '前臂屈', group: '手臂', side: 'front' },
  { id: 'forearm_extensors', name: '前臂伸肌群', short: '前臂伸', group: '手臂', side: 'back' },
  { id: 'triceps_long', name: '肱三头肌长头', short: '三头长', group: '手臂', side: 'back' },
  { id: 'triceps_lateral', name: '肱三头肌外侧头', short: '三头外', group: '手臂', side: 'back' },
  { id: 'triceps_medial', name: '肱三头肌内侧头', short: '三头内', group: '手臂', side: 'back' },
  // 核心
  { id: 'abs_upper', name: '腹直肌上部（上腹）', short: '上腹', group: '核心', side: 'front' },
  { id: 'abs_lower', name: '腹直肌下部（下腹）', short: '下腹', group: '核心', side: 'front' },
  { id: 'obliques', name: '腹内外斜肌（侧腹）', short: '腹斜', group: '核心', side: 'both' },
  { id: 'core_deep', name: '深层核心（腹横肌）', short: '深层', group: '核心', side: 'front', deep: true },
  { id: 'quadratus_lumborum', name: '腰方肌（深层下背）', short: '腰方', group: '核心', side: 'back', deep: true },
  { id: 'scalenes', name: '斜角肌（颈深·呼吸辅助）', short: '斜角', group: '核心', side: 'front', deep: true },
  // 腿臀
  { id: 'glute_max', name: '臀大肌', short: '臀大', group: '腿臀', side: 'back' },
  { id: 'glute_med', name: '臀中肌', short: '臀中', group: '腿臀', side: 'both' },
  { id: 'glute_min', name: '臀小肌（深层外展）', short: '臀小', group: '腿臀', side: 'back', deep: true },
  { id: 'piriformis', name: '梨状肌（深层髋外旋）', short: '梨状', group: '腿臀', side: 'back', deep: true },
  { id: 'quads', name: '股四头肌', short: '股四', group: '腿臀', side: 'front' },
  { id: 'vastus_intermedius', name: '股中间肌（深层伸膝）', short: '股中间', group: '腿臀', side: 'front', deep: true },
  { id: 'adductors', name: '大腿内收肌群', short: '内收', group: '腿臀', side: 'front' },
  { id: 'adductor_magnus', name: '大收肌（深层伸髋）', short: '大收', group: '腿臀', side: 'back', deep: true },
  { id: 'sartorius', name: '缝匠肌（大腿前内侧浅层）', short: '缝匠', group: '腿臀', side: 'front' },
  { id: 'gracilis', name: '股薄肌（大腿内侧）', short: '股薄', group: '腿臀', side: 'front' },
  { id: 'hamstrings', name: '腘绳肌', short: '腘绳', group: '腿臀', side: 'back' },
  { id: 'iliopsoas', name: '髂腰肌（深层髋屈肌）', short: '髂腰', group: '腿臀', side: 'front', deep: true },
  { id: 'tfl', name: '阔筋膜张肌（髋外侧）', short: '阔筋膜', group: '腿臀', side: 'both' },
  { id: 'calves_gastro', name: '腓肠肌', short: '腓肠', group: '腿臀', side: 'back' },
  { id: 'calves_soleus', name: '比目鱼肌（深层小腿）', short: '比目', group: '腿臀', side: 'back', deep: true },
  { id: 'tibialis_anterior', name: '胫骨前肌（小腿前侧）', short: '胫前', group: '腿臀', side: 'front' },
  { id: 'tibialis_posterior', name: '胫骨后肌（深层小腿）', short: '胫后', group: '腿臀', side: 'back', deep: true },
  { id: 'peroneals', name: '腓骨肌（小腿外侧）', short: '腓骨', group: '腿臀', side: 'back' },
  { id: 'popliteus', name: '腘肌（深层屈膝解锁）', short: '腘肌', group: '腿臀', side: 'back', deep: true },
  // 颈部
  { id: 'sternocleidomastoid', name: '胸锁乳突肌', short: '胸锁乳突', group: '颈部', side: 'front' },
  { id: 'neck_extensors', name: '颈伸肌群（头夹肌/半棘肌）', short: '颈伸', group: '颈部', side: 'back' },
]

export const MUSCLE_MAP: Record<MuscleId, MuscleInfo> = MUSCLES.reduce((map, muscle) => {
  map[muscle.id] = muscle
  return map
}, {} as Record<MuscleId, MuscleInfo>)

export const muscleName = (id: MuscleId) => MUSCLE_MAP[id]?.name ?? id

export const muscleShort = (id: MuscleId) => MUSCLE_MAP[id]?.short ?? id

export const muscleGroup = (id: MuscleId) => MUSCLE_MAP[id]?.group ?? '核心'

export const musclesOfGroup = (group: MuscleGroup) => MUSCLES.filter((muscle) => muscle.group === group)

export const muscleGroupLabel = (group: MuscleGroup) => group === '颈部' ? '颈部' : group + '部'

export const isMuscleId = (value: string): value is MuscleId => value in MUSCLE_MAP

/** 旧版只有 10 个粗粒度部位，迁移到新的细分部位 */
const LEGACY_MUSCLE_MAP: Record<string, MuscleId> = {
  chest: 'chest_mid',
  back: 'lats',
  shoulders: 'delt_mid',
  biceps: 'biceps_long',
  triceps: 'triceps_long',
  core: 'abs_upper',
  glutes: 'glute_max',
  calves: 'calves_gastro',
}

export const normalizeMuscleIds = (ids: string[] | undefined): MuscleId[] => {
  const result: MuscleId[] = []
  ;(ids ?? []).forEach((raw) => {
    const mapped = LEGACY_MUSCLE_MAP[raw] ?? raw
    if (isMuscleId(mapped) && !result.includes(mapped)) result.push(mapped)
  })
  return result.length ? result : ['core_deep']
}
