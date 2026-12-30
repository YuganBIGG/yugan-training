import type { AppSettings, MuscleGroup, MuscleId } from '../types'
import { MUSCLE_MAP } from './muscles'

export interface RecoveryReference {
  /** 内置参考恢复时长（小时）：训练刺激后残余疲劳降到“基本恢复”阈值附近所需时间 */
  hours: number
  /** 文献中常见的恢复窗口描述 */
  range: string
  /** 选择这个时长的简要依据 */
  basis: string
  /** 可选的肌肉专属松解提示，覆盖分组默认建议 */
  release?: string[]
}

/**
 * 恢复时长参考（用于估算疲劳衰减，不构成医学建议）：
 * - Damas 等（2016）Front Physiol 综述：抗阻训练后肌力恢复通常需要 24–72 小时，大肌群与高容量训练更久；
 * - MacDougall 等（1995）与 Nosaka 等（1996）：肘屈肌高强度离心后力量下降可持续数天；
 * - 小肌群（前臂、小腿、颈部、核心稳定肌）恢复较快，约 24–36 小时；
 * - 胸、背阔、股四头、腘绳、竖脊等大肌群或高离心负荷肌群约 48–72 小时。
 * 个体差异很大（睡眠、营养、训练年限、容量），可在疲劳管理页按自己的实际感受调整。
 */
export const RECOVERY_REFERENCES: Record<MuscleId, RecoveryReference> = {
  chest_upper: { hours: 60, range: '48–72h', basis: '胸大肌离心负荷大、参与推类多组训练，力量与酸痛恢复多在 48–72 小时。' },
  chest_mid: { hours: 60, range: '48–72h', basis: '胸大肌整体恢复窗口约 48–72 小时（Damas 等，2016）。' },
  chest_lower: { hours: 60, range: '48–72h', basis: '胸大肌整体恢复窗口约 48–72 小时。' },
  pectoralis_minor: { hours: 48, range: '36–48h', basis: '胸小肌体积小但常因圆肩、卧推被反复牵拉，参考 48 小时。',
    release: ['门框拉伸胸小肌：前臂贴门框，身体缓慢前移 30 秒 × 2 组', '网球/筋膜球轻压锁骨下方外侧，避开直接压迫血管神经'] },
  delt_front: { hours: 24, range: '24–48h', basis: '三角肌属小肌群，且常作为推类动作协同肌受刺激，参考 24–48 小时。',
    release: ['交叉臂拉伸三角肌后侧/外侧，每侧 30 秒', '推胸日之后可做跪姿胸椎旋转 8 次/侧，减轻肩前侧紧张'] },
  delt_mid: { hours: 36, range: '24–48h', basis: '三角肌中束以向心侧平举为主，离心损伤较小，参考 36 小时。',
    release: ['手臂过头侧屈拉伸三角肌中束，每侧 30 秒', '泡沫轴轻滚腋窝下方至肩外侧，每侧 30–45 秒'] },
  delt_rear: { hours: 36, range: '24–48h', basis: '后束参与拉类动作，体积小、恢复较快，参考 36 小时。',
    release: ['抱肩拉伸后束：手臂横过胸前，另一手轻压肘部 30 秒', '俯身弹力带拉开 12 次，激活而非过度牵拉'] },
  supraspinatus: { hours: 24, range: '24–36h', basis: '肩袖小肌群以稳定和低负荷旋转为主，恢复较快，参考 24 小时。',
    release: ['肩袖温和外旋等长收缩 5 次 × 10 秒（侧卧或夹毛巾）', '避免暴力压滚肩顶部，以轻度活动度练习为主'] },
  infraspinatus: { hours: 36, range: '24–48h', basis: '冈下肌在划船、下拉末端稳定肩关节，参考 36 小时。',
    release: ['侧卧肩内旋拉伸，每侧 30 秒', '筋膜球轻压肩胛骨外侧缘，配合缓慢举手 8 次'] },
  subscapularis: { hours: 36, range: '24–48h', basis: '肩胛下肌深层稳定肩关节，卧推、推举后易紧张，参考 36 小时。',
    release: ['肩胛后缩下沉 + 缓慢外旋弹力带 10 次', '筋膜球置于腋后壁轻压并配合缓慢内外旋 8 次'] },
  teres_minor: { hours: 36, range: '24–48h', basis: '小圆肌属肩袖，参与外旋与稳定，参考 36 小时。',
    release: ['侧卧肩外旋拉伸 30 秒/侧', '肩胛内侧缘筋膜球放松，配合深呼吸'] },
  lats: { hours: 60, range: '48–72h', basis: '背阔肌为背部大肌群，引体、划船离心负荷高，恢复约 48–72 小时。',
    release: ['单臂过头扶柱侧屈拉伸背阔肌，每侧 30–45 秒 × 2 组', '泡沫轴侧卧滚腋下至腰侧，每侧 5–8 次缓慢滚动', '猫牛式 + 婴儿式吸气伸展 8 次'] },
  teres: { hours: 48, range: '36–60h', basis: '大圆肌体积中等且参与大量拉类动作，参考 48 小时。',
    release: ['腋后壁泡沫轴轻压，手臂缓慢上举 8 次', '过头抱肘侧屈拉伸每侧 30 秒'] },
  traps_upper: { hours: 36, range: '24–48h', basis: '斜方肌上束常因耸肩、硬拉、侧平举积累紧张，参考 36 小时。',
    release: ['耳向肩侧屈拉伸斜方肌上束，每侧 30 秒', '筋膜球靠墙滚肩胛内上角 30–45 秒', '耸肩后缓慢下沉肩胛 10 次'] },
  traps_mid: { hours: 48, range: '36–48h', basis: '斜方肌中束在划船、面拉中持续收缩，参考 48 小时。',
    release: ['泡沫轴横放上背，抱肩滚动 6–8 次', '俯身 Y 字抬臂 10 次，改善肩胛控制'] },
  traps_lower: { hours: 48, range: '36–48h', basis: '斜方肌下束多为等长稳定，恢复参考 48 小时。',
    release: ['俯卧 Y 字抬臂 10 次，缓慢下放', '胸椎伸展（泡沫轴垫上背）6 次'] },
  rhomboids: { hours: 48, range: '36–48h', basis: '菱形肌在划船、面拉中控制肩胛后缩，参考 48 小时。',
    release: ['抱肩前伸（肩胛前引）拉伸 30 秒 × 2', '筋膜球靠墙滚肩胛内缘，避开脊柱'] },
  erectors: { hours: 72, range: '48–72h', basis: '竖脊肌在硬拉、深蹲中承受高轴向与离心负荷，恢复常需 48–72 小时。',
    release: ['婴儿式 + 猫牛式各 8 次，缓慢活动脊柱', '俯卧撑起（眼镜蛇式）20 秒 × 2，避免腰部挤压', '泡沫轴纵向放脊柱两侧滚动，不直接压腰椎'] },
  multifidi: { hours: 48, range: '36–48h', basis: '多裂肌等长稳定脊柱，硬拉、深蹲后易疲劳，参考 48 小时。',
    release: ['猫牛式缓慢全幅度活动脊柱 8 次', '鸟狗式静态保持 20 秒/侧 × 2，恢复节段稳定'] },
  serratus: { hours: 36, range: '24–48h', basis: '前锯肌在推举、平板支撑中稳定肩胛，参考 36 小时。',
    release: ['侧卧手臂过头伸展配合深呼吸 5 次', '四足跪姿肩胛俯卧撑 8 次，恢复肩胛滑动'] },
  levator_scapulae: { hours: 36, range: '24–48h', basis: '肩胛提肌在久坐、耸肩时易紧张，参考 36 小时。',
    release: ['低头转向对侧腋窝方向拉伸，每侧 30 秒', '筋膜球靠墙压肩胛内上角，缓慢转头 8 次'] },
  biceps_long: { hours: 36, range: '24–48h', basis: '肱二头肌长头在拉类与弯举离心后酸痛明显，参考 36–48 小时。',
    release: ['直臂扶墙拉伸肱二头肌，每侧 30 秒', '泡沫轴轻滚上臂前侧 30 秒，避开肘窝'] },
  biceps_short: { hours: 36, range: '24–48h', basis: '肱二头肌短头恢复窗口与长头相近，参考 36 小时。',
    release: ['手指朝后扶墙、身体转动拉伸，每侧 30 秒', '前臂旋后等长收缩 5 次 × 10 秒'] },
  brachialis: { hours: 36, range: '24–48h', basis: '肱肌是屈肘主力，锤式弯举与拉类后易疲劳，参考 36 小时。',
    release: ['肘关节缓慢屈伸 10 次 + 前臂旋前旋后 10 次', '上臂外侧筋膜球轻压 30 秒'] },
  coracobrachialis: { hours: 36, range: '24–48h', basis: '喙肱肌小而深，肩屈与内收协同发力，参考 36 小时。',
    release: ['手臂后伸扶墙拉伸肩前侧与腋内，每侧 30 秒', '避免筋膜球重压腋窝内侧神经血管区，以轻柔牵拉为主'] },
  brachioradialis: { hours: 36, range: '24–48h', basis: '肱桡肌参与屈肘与握持，参考 36 小时。',
    release: ['前臂伸肌拉伸：手掌向下、另一手轻压手背 30 秒', '前臂滚轴放松 30 秒/侧'] },
  forearms: { hours: 36, range: '24–48h', basis: '前臂屈肌群在握持、划船、弯举中持续工作，参考 36 小时。',
    release: ['前臂屈肌拉伸：手掌向上、轻拉手指 30 秒/侧', '筋膜球滚前臂屈肌 30–45 秒/侧', '握拳-张开 15 次促进血流'] },
  forearm_extensors: { hours: 36, range: '24–48h', basis: '前臂伸肌群在握持和腕稳定中持续收缩，参考 36 小时。',
    release: ['前臂伸肌拉伸：手背贴墙、手指向下，身体微前倾 30 秒/侧', '滚轴放松前臂背侧 30 秒/侧'] },
  triceps_long: { hours: 36, range: '24–48h', basis: '肱三头肌长头跨肩肘两关节，臂屈伸离心后恢复稍慢，参考 36–48 小时。',
    release: ['手臂过头屈肘，另一手轻拉肘部拉伸三头长头 30 秒/侧', '泡沫轴轻滚上臂后侧 30 秒'] },
  triceps_lateral: { hours: 36, range: '24–48h', basis: '肱三头肌外侧头恢复参考 36 小时。',
    release: ['过头三头拉伸 30 秒/侧', '肘关节慢速屈伸 10 次'] },
  triceps_medial: { hours: 24, range: '24–36h', basis: '肱三头肌内侧头以单关节伸肘为主，恢复较快，参考 24 小时。',
    release: ['三头拉伸 30 秒/侧，配合前臂放松'] },
  abs_upper: { hours: 24, range: '24–36h', basis: '腹直肌以耐力型肌纤维为主、体积较小，参考 24–36 小时。',
    release: ['眼镜蛇式轻微伸展腹部 20 秒 × 2', '仰卧屈膝左右摆动放松腹壁 10 次'] },
  abs_lower: { hours: 24, range: '24–36h', basis: '下腹在悬垂举腿、卷腹中离心后可能更酸，参考 24–36 小时。',
    release: ['仰卧抱膝贴胸 30 秒，缓慢深呼吸', '猫牛式 8 次，放松腹壁与腰部'] },
  obliques: { hours: 24, range: '24–36h', basis: '腹内外斜肌参与旋转与侧向稳定，恢复较快，参考 24–36 小时。',
    release: ['站姿侧屈拉伸侧腹，每侧 30 秒', '仰卧屈膝转膝 10 次/侧'] },
  core_deep: { hours: 24, range: '18–24h', basis: '腹横肌属姿势与呼吸稳定肌，恢复快，参考 24 小时。',
    release: ['360° 呼吸练习 5 次，放松腹壁与腰背', '婴儿式配合腹式呼吸 1 分钟'] },
  quadratus_lumborum: { hours: 48, range: '36–48h', basis: '腰方肌在硬拉、侧向稳定与久坐中易紧张，参考 48 小时。',
    release: ['侧卧上方手臂过头侧屈拉伸腰方肌，每侧 30 秒', '筋膜球靠墙滚腰侧后方（避开腰椎）30 秒'] },
  scalenes: { hours: 24, range: '18–36h', basis: '斜角肌辅助呼吸并稳定颈胸交界，负荷小恢复快，参考 24 小时。',
    release: ['360° 呼吸练习 5 次，用鼻吸气慢呼气', '耳向肩侧屈 + 缓慢转头组合拉伸，每侧 20 秒，避开用力按压'] },
  glute_max: { hours: 60, range: '48–72h', basis: '臀大肌为下肢大肌群，臀推、深蹲、硬拉后恢复约 48–72 小时。',
    release: [' pigeon 鸽子式拉伸臀部，每侧 45 秒', '泡沫轴坐姿滚臀 30–45 秒/侧', '仰卧 4 字拉伸 30 秒/侧'] },
  glute_med: { hours: 48, range: '36–48h', basis: '臀中肌参与髋外展和骨盆稳定，参考 48 小时。',
    release: ['仰卧 4 字拉伸偏外侧，每侧 30 秒', '侧卧髋外展弹力带 12 次，激活而不疲劳'] },
  glute_min: { hours: 48, range: '36–48h', basis: '臀小肌深层参与外展与髋稳定，参考 48 小时。',
    release: ['仰卧 4 字拉伸臀部外侧，每侧 30–45 秒', '侧卧筋膜球轻压臀外侧，缓慢画圈 30 秒/侧'] },
  piriformis: { hours: 48, range: '36–48h', basis: '梨状肌深层外旋髋，久坐与深蹲后易紧张，参考 48 小时。',
    release: ['鸽子式或仰卧 4 字拉伸梨状肌，每侧 45 秒', '坐姿筋膜球轻压臀中后部 30 秒/侧，避开直接压迫'] },
  quads: { hours: 72, range: '48–72h', basis: '股四头肌离心负荷高（深蹲、下坡跑），恢复常需 48–72 小时。',
    release: ['站姿屈膝拉伸股四头肌，每侧 30–45 秒', '泡沫轴俯卧滚大腿前侧 6–8 次缓慢滚动', '髋屈肌弓步拉伸 30 秒/侧'] },
  vastus_intermedius: { hours: 72, range: '48–72h', basis: '股中间肌深层伸膝，与股四头肌整体恢复窗口一致，约 48–72 小时。',
    release: ['站姿屈膝拉伸股四头肌，每侧 30–45 秒', '泡沫轴俯卧滚大腿前侧与外侧 6–8 次，力度渐进'] },
  adductors: { hours: 48, range: '36–48h', basis: '内收肌群在深蹲、分腿蹲中稳定髋部，参考 48 小时。',
    release: ['蝴蝶式拉伸内收肌 45 秒', '泡沫轴俯卧滚大腿内侧（轻度）30 秒/侧'] },
  adductor_magnus: { hours: 60, range: '48–72h', basis: '大收肌是内收肌群中最大、兼具伸髋功能的深层肌，参考 60 小时。',
    release: ['蝴蝶式拉伸大腿内侧 45 秒，脊柱立直', '侧弓步动态牵拉内侧，每侧 8 次缓慢往返'] },
  sartorius: { hours: 36, range: '24–48h', basis: '缝匠肌细长表浅，参与屈髋屈膝与外旋，负荷有限，参考 36 小时。',
    release: ['侧弓步 + 髋外侧牵拉组合，每侧 30 秒', '轻度滚压大腿前内侧 30 秒/侧'] },
  gracilis: { hours: 48, range: '36–48h', basis: '股薄肌细长跨越髋膝，内收训练后易酸，参考 48 小时。',
    release: ['蝴蝶式拉伸内侧 45 秒', '泡沫轴轻滚大腿内侧上段 30 秒/侧'] },
  hamstrings: { hours: 72, range: '48–72h', basis: '腘绳肌离心损伤常见（硬拉、腿弯举），力量恢复可达 48–72 小时以上。',
    release: ['仰卧弹力带直腿牵拉腘绳肌，每侧 30–45 秒', '泡沫轴滚大腿后侧 6–8 次', '坐姿体前屈折叠 30 秒，膝微屈'] },
  iliopsoas: { hours: 48, range: '36–48h', basis: '髂腰肌在深蹲、硬拉、久坐中易紧张，参考 48 小时。',
    release: ['半跪弓步髋屈肌拉伸，后腿夹臀，每侧 30–45 秒', '仰卧 90/90 呼吸配合骨盆后倾 5 次'] },
  tfl: { hours: 48, range: '36–48h', basis: '阔筋膜张肌在髋外侧稳定与跑步中反复使用，参考 48 小时。',
    release: ['侧卧大腿外侧泡沫轴滚压 30 秒/侧', '交叉腿体前屈拉伸髋外侧 30 秒/侧'] },
  calves_gastro: { hours: 36, range: '24–48h', basis: '腓肠肌在提踵、跑跳中离心负荷较高，参考 36–48 小时。',
    release: ['靠墙直膝小腿拉伸，每侧 30–45 秒', '泡沫轴滚小腿后侧 30 秒/侧'] },
  calves_soleus: { hours: 24, range: '24–36h', basis: '比目鱼肌以耐力型肌纤维为主，恢复较快，参考 24 小时。',
    release: ['靠墙屈膝小腿拉伸（针对比目鱼肌），每侧 30 秒', '筋膜球滚足底 + 小腿下段 30 秒'] },
  tibialis_posterior: { hours: 36, range: '24–48h', basis: '胫骨后肌深层稳定足弓，跑跳后易疲劳，参考 36 小时。',
    release: ['屈膝小腿拉伸 + 足底筋膜球滚压，每侧 30–45 秒', '短足练习（缩足）10 次，恢复足弓控制'] },
  peroneals: { hours: 24, range: '18–36h', basis: '腓骨肌外侧群体积小、以稳定为主，参考 24 小时。',
    release: ['脚踝缓慢内翻拉伸小腿外侧，每侧 30 秒', '小腿外侧轻度滚压 30 秒/侧'] },
  popliteus: { hours: 24, range: '18–36h', basis: '腘肌小而深，解锁膝关节旋转，深蹲后轻度疲劳，参考 24 小时。',
    release: ['坐姿屈膝轻柔画圈活动 10 次/侧', '屈膝小腿拉伸保持 30 秒，避免暴力按压腘窝'] },
  tibialis_anterior: { hours: 24, range: '24–36h', basis: '胫骨前肌在小腿前侧，体积小、恢复快，参考 24 小时。',
    release: ['跪坐脚背贴地拉伸胫前肌 30 秒', '小腿前侧轻度滚压 30 秒'] },
  sternocleidomastoid: { hours: 24, range: '24–36h', basis: '胸锁乳突肌为颈部小肌群，参考 24 小时。',
    release: ['缓慢抬头侧转拉伸颈前外侧，每侧 20 秒', '避免用力按压颈动脉区域，以轻柔活动为主'] },
  neck_extensors: { hours: 36, range: '24–48h', basis: '颈伸肌群在硬拉、耸肩、长时间低头后易疲劳，参考 36 小时。',
    release: ['收下巴（chin tuck）10 次，缓慢放松颈后侧', '低头时轻柔按摩枕下区域 30 秒'] },
}

export const GROUP_RELEASE_GUIDE: Record<MuscleGroup, string> = {
  胸: '推类训练后优先放松胸大肌/胸小肌，配合胸椎伸展。',
  肩: '肩部疲劳后以温和拉伸和肩袖激活为主，避免暴力压滚。',
  背: '背部训练后做胸椎活动与背阔肌牵拉，帮助恢复肩胛滑动。',
  手臂: '手臂疲劳时以轻度牵拉、前臂滚压和握力活动为主。',
  核心: '核心疲劳后做呼吸练习与脊柱缓慢活动。',
  腿臀: '下肢大肌群恢复较慢，优先泡沫轴 + 静态拉伸 + 充足睡眠。',
  颈部: '颈部以轻柔活动度练习为主，避免高强度按压。',
}

export const DEFAULT_MUSCLE_RECOVERY: Record<MuscleId, number> = Object.fromEntries(
  (Object.keys(RECOVERY_REFERENCES) as MuscleId[]).map((id) => [id, RECOVERY_REFERENCES[id].hours]),
) as Record<MuscleId, number>

export const getRecoveryHours = (muscle: MuscleId, settings: Pick<AppSettings, 'muscleRecoveryHours'>) => {
  const custom = settings.muscleRecoveryHours?.[muscle]
  return typeof custom === 'number' && custom >= 6 && custom <= 240 ? custom : RECOVERY_REFERENCES[muscle]?.hours ?? 48
}

export const getRecoveryReference = (muscle: MuscleId) => RECOVERY_REFERENCES[muscle]

export const getReleaseTips = (muscle: MuscleId): string[] => {
  const reference = RECOVERY_REFERENCES[muscle]
  if (reference?.release?.length) return reference.release
  const group = MUSCLE_MAP[muscle]?.group ?? '核心'
  return [GROUP_RELEASE_GUIDE[group]]
}

export const RECOVERY_SCIENCE_NOTES = [
  '抗阻训练后肌力恢复通常需要 24–72 小时，大肌群、高容量与大量离心训练恢复更慢（Damas 等，2016）。',
  '三角肌、前臂、小腿、核心等小肌群恢复较快（约 24–36 小时）；背阔肌、胸部、股四头肌、腘绳肌与竖脊肌约 48–72 小时。',
  '疲劳值由主要目标肌与协同肌共同累加：例如练胸会带动肩前束与肱三头肌产生轻度疲劳。',
  '睡眠不足、热量缺口与训练容量过大都会延长实际恢复时间，可在“恢复时间设置”里按自身感受调整。',
]
