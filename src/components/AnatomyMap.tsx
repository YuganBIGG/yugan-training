import { useEffect, useState, type ReactNode } from 'react'
import { MUSCLE_MAP, muscleName, muscleShort } from '../data/muscles'
import type { MuscleId } from '../types'

const W = 800
const H = 830
/** 正面图保留原坐标系（身体中心 x=200），背面图整体平移 360 */
const BACK_SHIFT = 360
/** 以 x=200 为轴左右镜像 */
const MIRROR = 'translate(400 0) scale(-1 1)'

/**
 * 疲劳热力色阶：同一暖色系，颜色随疲劳值加深（越深 = 越疲劳）
 * 0 接近肤色 → 18 浅杏 → 38 杏黄 → 58 橙 → 78 深橙红 → 100 深棕红
 */
const HEAT_STOPS: { at: number; rgb: [number, number, number] }[] = [
  { at: 0, rgb: [233, 228, 217] },
  { at: 18, rgb: [240, 217, 168] },
  { at: 38, rgb: [232, 177, 104] },
  { at: 58, rgb: [217, 127, 62] },
  { at: 78, rgb: [184, 74, 38] },
  { at: 100, rgb: [126, 31, 16] },
]

export const fatigueColor = (value: number) => {
  const v = Math.max(0, Math.min(100, value))
  for (let i = 0; i < HEAT_STOPS.length - 1; i += 1) {
    const a = HEAT_STOPS[i]
    const b = HEAT_STOPS[i + 1]
    if (v >= a.at && v <= b.at) {
      const t = (v - a.at) / (b.at - a.at)
      const mix = (index: number) => Math.round(a.rgb[index] + (b.rgb[index] - a.rgb[index]) * t)
      return `rgb(${mix(0)}, ${mix(1)}, ${mix(2)})`
    }
  }
  const last = HEAT_STOPS[HEAT_STOPS.length - 1]
  return `rgb(${last.rgb[0]}, ${last.rgb[1]}, ${last.rgb[2]})`
}

/** 在热力底色上叠字的对比色：疲劳越高用白字，浅底用深字 */
export const fatigueTextColor = (value: number) => (Math.max(0, Math.min(100, value)) >= 58 ? '#ffffff' : '#22322c')

interface Entry {
  id: MuscleId
  node: ReactNode
  /** 引线标注的锚点（正面图坐标系） */
  anchor: [number, number]
  /** 中央结构不镜像（腹直肌、竖脊肌等） */
  center?: boolean
}

/* ─────────────────── 正面（浅层 + 深层） ─────────────────── */
const FRONT: Entry[] = [
  { id: 'sternocleidomastoid', anchor: [188, 88], node: <path d="M186 68 C184 82 187 98 195 112 L202 110 C198 96 195 82 195 68 Z" /> },
  { id: 'scalenes', anchor: [174, 90], node: <path d="M173 72 C170 82 171 96 177 106 L184 103 C179 93 179 82 180 72 Z" /> },
  { id: 'traps_upper', anchor: [162, 118], node: <path d="M178 98 C166 104 152 112 140 123 C148 127 156 124 164 118 C172 112 178 105 180 98 Z" /> },
  { id: 'delt_front', anchor: [146, 158], node: <path d="M162 128 C148 132 134 141 125 153 C120 164 121 176 127 185 C139 179 153 168 162 154 C168 144 168 135 162 128 Z" /> },
  { id: 'delt_mid', anchor: [112, 178], node: <path d="M122 142 C110 148 104 164 102 184 C102 196 106 204 112 208 C120 196 126 178 128 160 C130 150 128 144 122 142 Z" /> },
  { id: 'pectoralis_minor', anchor: [137, 145], node: <path d="M140 130 C132 138 128 150 129 162 C135 162 141 154 145 144 C148 136 147 130 140 130 Z" /> },
  { id: 'subscapularis', anchor: [136, 174], node: <path d="M131 164 C128 172 128 180 132 186 C138 184 142 176 142 168 C138 164 134 162 131 164 Z" /> },
  { id: 'coracobrachialis', anchor: [150, 182], node: <path d="M151 160 C144 170 140 184 141 198 C147 198 152 190 154 178 C155 168 154 162 151 160 Z" /> },
  { id: 'chest_upper', anchor: [168, 128], node: <path d="M196 114 C177 114 158 120 146 130 C141 135 139 140 140 145 C160 138 180 138 196 139 Z" /> },
  { id: 'chest_mid', anchor: [160, 155], node: <path d="M196 139 C177 138 158 141 140 146 C132 157 130 169 136 180 C152 175 176 173 196 172 Z" /> },
  { id: 'chest_lower', anchor: [158, 186], node: <path d="M196 172 C176 173 154 176 137 181 C140 190 147 196 155 198 C172 194 185 192 196 190 Z" /> },
  { id: 'serratus', anchor: [155, 205], node: <><path d="M150 182 L166 189 L164 197 L147 191 Z" /><path d="M148 196 L164 202 L162 210 L146 205 Z" /><path d="M148 210 L162 216 L160 224 L146 219 Z" /><path d="M149 224 L161 230 L159 238 L147 233 Z" /></> },
  { id: 'abs_upper', anchor: [199, 225], center: true, node: <><rect x="177" y="192" width="21" height="22" rx="6" /><rect x="202" y="192" width="21" height="22" rx="6" /><rect x="177" y="217" width="21" height="22" rx="6" /><rect x="202" y="217" width="21" height="22" rx="6" /></> },
  { id: 'abs_lower', anchor: [199, 280], center: true, node: <><rect x="178" y="242" width="20" height="23" rx="6" /><rect x="202" y="242" width="20" height="23" rx="6" /><rect x="180" y="268" width="18" height="24" rx="6" /><rect x="202" y="268" width="18" height="24" rx="6" /></> },
  { id: 'core_deep', anchor: [200, 250], center: true, node: <rect x="174" y="238" width="52" height="100" rx="18" /> },
  { id: 'obliques', anchor: [163, 260], node: <path d="M160 220 C153 240 151 268 157 296 C161 304 168 310 176 310 L176 222 C170 224 164 222 160 220 Z" /> },
  { id: 'glute_med', anchor: [148, 324], node: <path d="M146 306 C138 318 138 336 146 350 C154 346 160 332 157 316 Z" /> },
  { id: 'tfl', anchor: [147, 378], node: <path d="M146 350 C139 364 140 386 148 408 C156 402 160 380 156 358 Z" /> },
  { id: 'iliopsoas', anchor: [176, 340], node: <path d="M176 314 C184 328 188 346 184 362 C177 360 170 348 169 332 Z" /> },
  { id: 'biceps_long', anchor: [127, 180], node: <path d="M136 152 C124 168 116 190 114 210 C122 214 132 208 136 196 C142 180 144 162 142 150 Z" /> },
  { id: 'biceps_short', anchor: [141, 180], node: <path d="M148 154 C140 170 134 190 132 206 C138 210 144 204 146 192 C150 178 152 164 150 154 Z" /> },
  { id: 'brachialis', anchor: [120, 224], node: <path d="M118 210 C112 220 110 232 112 242 C120 240 128 230 130 218 C126 212 122 210 118 210 Z" /> },
  { id: 'brachioradialis', anchor: [105, 282], node: <path d="M106 256 C100 276 96 294 94 310 L104 314 C108 296 114 276 118 260 Z" /> },
  { id: 'forearms', anchor: [103, 336], node: <path d="M100 304 C94 326 92 348 92 366 L110 368 C114 348 118 326 120 304 Z" /> },
  { id: 'quads', anchor: [166, 450], node: <><path d="M170 368 C148 372 136 394 138 430 C140 470 148 508 158 534 C170 538 184 532 190 518 C196 488 198 442 194 404 C192 382 186 368 170 368 Z" /><path d="M168 392 C160 420 160 462 166 498" className="anatomy-line" /><path d="M184 398 C190 430 190 466 184 496" className="anatomy-line" /></> },
  { id: 'vastus_intermedius', anchor: [176, 470], node: <path d="M174 412 C162 440 160 490 170 522 C178 528 188 524 190 514 C196 480 194 440 188 412 Z" /> },
  { id: 'sartorius', anchor: [196, 470], node: <path d="M184 402 C192 440 202 478 212 512 L206 514 C196 480 186 442 178 406 Z" /> },
  { id: 'gracilis', anchor: [206, 490], node: <path d="M206 412 C210 450 211 490 209 520 L203 518 C205 488 204 450 200 414 Z" /> },
  { id: 'adductors', anchor: [192, 420], node: <path d="M190 378 C198 388 200 412 198 440 C194 462 188 476 182 478 C186 448 186 408 190 378 Z" /> },
  { id: 'tibialis_anterior', anchor: [161, 620], node: <path d="M160 560 C170 566 174 590 172 620 C170 648 164 670 158 682 C152 668 150 636 152 604 C153 584 156 568 160 560 Z" /> },
]

/* ─────────────────── 背面（浅层 + 深层） ─────────────────── */
const BACK: Entry[] = [
  { id: 'neck_extensors', anchor: [192, 92], node: <path d="M189 78 C186 88 188 98 196 106 L202 104 C200 94 199 86 199 78 Z" /> },
  { id: 'levator_scapulae', anchor: [170, 110], node: <path d="M176 94 C170 104 164 114 160 124 C166 124 174 118 180 108 C184 102 184 96 182 92 Z" /> },
  { id: 'traps_upper', anchor: [162, 108], node: <path d="M196 78 C178 82 158 94 140 112 C148 118 158 120 170 116 C184 108 194 100 198 92 Z" /> },
  { id: 'traps_mid', anchor: [186, 132], node: <path d="M198 106 L178 110 C174 124 174 142 180 160 L198 158 Z" /> },
  { id: 'traps_lower', anchor: [186, 186], node: <path d="M198 158 L178 160 C174 180 180 200 198 214 Z" /> },
  { id: 'rhomboids', anchor: [162, 140], node: <path d="M176 116 C164 120 154 128 148 138 C154 150 164 160 176 164 Z" /> },
  { id: 'supraspinatus', anchor: [150, 120], node: <path d="M154 110 C146 114 140 120 136 128 C144 130 154 128 162 122 C166 118 162 110 154 110 Z" /> },
  { id: 'infraspinatus', anchor: [150, 146], node: <path d="M156 130 C146 132 140 140 138 150 C144 160 154 164 166 162 C168 148 164 136 156 130 Z" /> },
  { id: 'teres_minor', anchor: [134, 138], node: <path d="M136 128 C130 134 128 142 130 150 C138 148 144 142 146 132 Z" /> },
  { id: 'delt_mid', anchor: [112, 178], node: <path d="M124 142 C112 148 104 164 102 184 C102 196 106 204 112 208 C120 196 126 178 128 160 C130 150 130 144 124 142 Z" /> },
  { id: 'delt_rear', anchor: [146, 158], node: <path d="M162 128 C148 132 134 141 125 153 C120 164 121 178 128 187 C140 181 154 169 164 154 C170 144 169 134 162 128 Z" /> },
  { id: 'teres', anchor: [128, 168], node: <path d="M132 152 C122 160 118 172 120 184 C130 184 142 176 150 164 C146 156 140 152 132 152 Z" /> },
  { id: 'lats', anchor: [150, 230], node: <path d="M178 170 C158 164 138 166 124 178 C118 206 124 240 140 270 C150 288 166 296 178 292 Z" /> },
  { id: 'erectors', anchor: [199, 260], center: true, node: <><rect x="184" y="198" width="13" height="130" rx="6" /><rect x="203" y="198" width="13" height="130" rx="6" /></> },
  { id: 'multifidi', anchor: [195, 265], center: true, node: <><rect x="191" y="210" width="7" height="112" rx="3.5" /><rect x="202" y="210" width="7" height="112" rx="3.5" /></> },
  { id: 'quadratus_lumborum', anchor: [168, 275], node: <path d="M166 250 C160 266 160 286 168 304 C176 306 182 300 184 292 L184 252 Z" /> },
  { id: 'obliques', anchor: [160, 260], node: <path d="M160 232 C150 248 146 272 150 296 C154 304 160 308 166 308 C166 284 168 258 172 236 Z" /> },
  { id: 'triceps_lateral', anchor: [110, 178], node: <path d="M116 152 C106 164 100 182 98 200 C104 206 114 204 122 194 C128 182 130 166 128 154 Z" /> },
  { id: 'triceps_long', anchor: [138, 184], node: <path d="M138 158 C130 172 126 192 126 212 C134 216 144 210 148 196 C152 180 150 166 146 156 Z" /> },
  { id: 'triceps_medial', anchor: [110, 232], node: <path d="M108 216 C104 228 102 240 104 250 C112 250 120 242 124 230 C120 220 114 216 108 216 Z" /> },
  { id: 'forearm_extensors', anchor: [101, 290], node: <path d="M101 262 C96 282 93 304 92 328 C100 332 108 324 112 306 C116 288 116 272 112 260 Z" /> },
  { id: 'brachioradialis', anchor: [104, 280], node: <path d="M106 256 C100 272 96 290 94 306 C102 310 110 302 114 286 C118 272 118 260 114 254 Z" /> },
  { id: 'glute_med', anchor: [146, 318], node: <path d="M144 300 C134 308 132 322 138 336 C148 334 156 324 158 310 Z" /> },
  { id: 'glute_min', anchor: [146, 300], node: <path d="M148 288 C140 292 136 300 138 308 C146 308 152 302 154 294 Z" /> },
  { id: 'piriformis', anchor: [162, 336], node: <path d="M172 326 C160 330 150 338 146 348 C154 356 168 358 180 352 C184 344 180 334 172 326 Z" /> },
  { id: 'tfl', anchor: [142, 352], node: <path d="M138 336 C132 350 132 366 138 380 C146 374 150 356 148 340 Z" /> },
  { id: 'glute_max', anchor: [166, 350], node: <path d="M178 318 C164 312 148 316 140 332 C136 352 142 372 156 382 C170 388 182 380 184 364 C186 348 184 332 178 318 Z" /> },
  { id: 'hamstrings', anchor: [166, 450], node: <><path d="M170 374 C150 378 138 398 140 432 C142 472 150 508 160 532 C172 536 184 530 190 518 C196 488 198 440 194 402 C190 382 182 372 170 374 Z" /><path d="M168 396 C160 424 160 466 166 502" className="anatomy-line" /><path d="M186 402 C190 434 190 470 184 500" className="anatomy-line" /></> },
  { id: 'adductor_magnus', anchor: [194, 420], node: <path d="M192 384 C200 400 202 440 198 480 C194 502 188 514 182 516 C186 476 186 428 188 388 Z" /> },
  { id: 'popliteus', anchor: [172, 556], node: <path d="M168 548 C162 554 162 562 168 568 C176 570 182 566 182 558 C180 551 174 547 168 548 Z" /> },
  { id: 'calves_gastro', anchor: [158, 590], node: <><path d="M164 550 C150 556 140 574 140 596 C142 616 152 630 164 636 C172 622 176 600 176 576 C176 564 172 552 164 550 Z" /><path d="M164 556 L164 628" className="anatomy-line" /></> },
  { id: 'calves_soleus', anchor: [165, 650], node: <path d="M162 626 C152 636 148 650 152 664 C158 676 170 678 178 672 C186 660 186 640 178 626 Z" /> },
  { id: 'peroneals', anchor: [147, 632], node: <path d="M148 592 C140 612 138 640 142 668 C150 666 156 656 158 638 C160 616 156 598 148 592 Z" /> },
  { id: 'tibialis_posterior', anchor: [160, 650], node: <path d="M158 600 C150 620 148 650 152 676 C158 674 164 664 166 646 C168 624 164 608 158 600 Z" /> },
]

/** 身体轮廓底图（浅色扁平 + 细描边） */
const BodySilhouette = () => <g className="anatomy-body" fill="#f0eadd" stroke="#d9d1c2" strokeWidth="1">
  <ellipse cx="200" cy="56" rx="29" ry="37" />
  <ellipse cx="171" cy="62" rx="5" ry="10" />
  <ellipse cx="229" cy="62" rx="5" ry="10" />
  <path d="M181 82 C183 96 180 106 170 114 L230 114 C220 106 217 96 219 82 Z" />
  <path d="M200 110 C230 110 252 116 272 128 C284 138 286 156 282 176 C276 200 262 220 256 244 C252 266 250 286 252 304 C255 324 262 344 256 362 C246 376 224 382 200 382 C176 382 154 376 144 362 C138 344 145 324 148 304 C150 286 148 266 144 244 C138 220 124 200 118 176 C114 156 116 138 128 128 C148 116 170 110 200 110 Z" />
  {[false, true].map((mirror) => <g key={`arm-${mirror}`} transform={mirror ? MIRROR : undefined}>
    <path d="M138 142 C126 152 112 196 108 262 C105 286 102 300 102 300 L126 302 C128 288 132 272 136 254 C142 214 154 174 160 150 Z" />
    <path d="M104 292 C98 318 94 344 92 368 L114 372 C118 348 122 322 126 296 Z" />
    <ellipse cx="100" cy="394" rx="12" ry="24" transform="rotate(-8 100 394)" />
  </g>)}
  {[false, true].map((mirror) => <g key={`leg-${mirror}`} transform={mirror ? MIRROR : undefined}>
    <path d="M142 356 C134 390 134 432 140 474 C144 500 150 524 154 544 C150 562 148 588 150 616 C152 646 154 672 156 692 L178 692 C180 666 182 640 184 616 C186 590 184 566 180 546 C190 520 196 488 200 452 C206 414 204 380 198 356 Z" />
    <path d="M148 700 C146 716 146 728 152 738 C164 744 182 744 190 738 C190 724 186 710 182 700 Z" />
  </g>)}
</g>

interface Props {
  /** 'pick'：动作库筛选；'fatigue'：疲劳热力图；'plain'：纯展示 */
  mode?: 'pick' | 'fatigue' | 'plain'
  /** 兼容旧调用：正背两图始终同时展示，此参数不再生效 */
  side?: 'front' | 'back'
  selected?: MuscleId | null
  onSelect?: (muscle: MuscleId | null) => void
  fatigue?: Partial<Record<MuscleId, number>>
  /** 兼容旧调用：选深层肌肉时仍会自动切换图层 */
  autoSwitchSide?: boolean
  showTabs?: boolean
}

export function AnatomyMap({ mode = 'pick', selected = null, onSelect, fatigue = {}, showTabs = true }: Props) {
  const [layer, setLayer] = useState<'浅层' | '深层'>('浅层')
  const deepView = layer === '深层'
  const interactive = !!onSelect

  // 选中肌肉时自动切到能显示它的图层
  useEffect(() => {
    if (!selected) return
    const deep = !!MUSCLE_MAP[selected]?.deep
    setLayer(deep ? '深层' : '浅层')
  }, [selected])

  const fillFor = (id: MuscleId) => {
    if (mode === 'fatigue') {
      const value = fatigue[id]
      return value === undefined ? '#e3dccf' : fatigueColor(value)
    }
    if (selected === id) return '#1a4337'
    return '#d8d0c2'
  }

  const region = (id: MuscleId, deep: boolean, dimmed: boolean) => ({
    className: `anatomy-muscle ${selected === id ? 'is-selected' : ''} ${mode === 'fatigue' ? 'is-heat' : ''} ${deep ? 'is-deep' : ''}`,
    style: {
      '--mf': fillFor(id),
      ...(dimmed ? { opacity: 0.66 } : {}),
    } as React.CSSProperties,
    onClick: interactive ? (event: React.MouseEvent) => { event.stopPropagation(); onSelect?.(selected === id ? null : id) } : undefined,
    role: interactive ? 'button' : undefined,
    tabIndex: interactive ? 0 : undefined,
    'aria-label': `${muscleName(id)}${mode === 'fatigue' && fatigue[id] !== undefined ? ` 疲劳 ${Math.round(fatigue[id] ?? 0)}` : ''}`,
    onKeyDown: interactive ? (event: React.KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect?.(selected === id ? null : id) }
    } : undefined,
  })

  /** 深层肌肉在浅层视图的处理：疲劳模式下若正在恢复则用虚线显示，否则隐藏 */
  const entryVisible = (entry: Entry) => {
    const deep = !!MUSCLE_MAP[entry.id]?.deep
    if (deep === deepView) return 'full'
    if (deep && !deepView && mode === 'fatigue' && (fatigue[entry.id] ?? 0) >= 18) return 'dimmed'
    return 'hidden'
  }

  const renderFigure = (side: 'front' | 'back') => {
    const entries = side === 'front' ? FRONT : BACK
    const shift = side === 'back' ? BACK_SHIFT : 0
    // 标签锚点在根坐标系中的位置：正面在左侧留白，背面在右侧留白（文字宽度已预留）
    const labelXRoot = side === 'front' ? 96 : 692
    const textXRoot = side === 'front' ? labelXRoot - 7 : labelXRoot + 7
    const textAnchor = side === 'front' ? 'end' : 'start'
    // 标签组位于 translate(shift) 内部，需换算回局部坐标
    const labelX = labelXRoot - shift
    const textX = textXRoot - shift

    // 疲劳模式：为当前仍在疲劳的肌肉画引线标签（每侧最多 5 个）
    // 槽位贴着肌肉高度排布，并保证标签之间至少隔开一行，避免压字
    const labelItems = mode === 'fatigue'
      ? entries
        .filter((entry) => (fatigue[entry.id] ?? 0) >= 38)
        .sort((a, b) => (fatigue[b.id] ?? 0) - (fatigue[a.id] ?? 0))
        .slice(0, 5)
        .sort((a, b) => a.anchor[1] - b.anchor[1])
      : []
    let lastSlotY = 0
    const slots = labelItems.map((entry) => {
      const raw = Math.min(690, Math.max(120, entry.anchor[1]))
      const y = Math.max(raw, lastSlotY + 36)
      lastSlotY = y
      return y
    })

    // 选择模式：只给选中的肌肉画标签
    const pickLabel = mode !== 'fatigue' && selected && entries.some((entry) => entry.id === selected)
      ? entries.find((entry) => entry.id === selected)!
      : null

    return <g transform={shift ? `translate(${shift} 0)` : undefined}>
      <BodySilhouette />
      {entries.map((entry) => {
        const visibility = entryVisible(entry)
        if (visibility === 'hidden') return null
        const deep = !!MUSCLE_MAP[entry.id]?.deep
        const content = entry.center
          ? entry.node
          : <><g transform={MIRROR}>{entry.node}</g>{entry.node}</>
        return <g key={entry.id} {...region(entry.id, deep, visibility === 'dimmed')}>{content}</g>
      })}
      {(labelItems.length > 0 || pickLabel) && <g className="anatomy-labels" pointerEvents="none">
        {labelItems.map((entry, index) => {
          const value = fatigue[entry.id] ?? 0
          const y = slots[index]
          const [ax, ay] = entry.anchor
          return <g key={entry.id} className="anatomy-label">
            <circle cx={ax} cy={ay} r="4" fill={fatigueColor(value)} stroke="#fffdf8" strokeWidth="1.2" />
            <path d={`M${ax} ${ay} L${labelX} ${y}`} stroke="rgba(22,36,31,0.3)" strokeWidth="1.1" fill="none" />
            <circle cx={labelX} cy={y} r="2" fill="rgba(22,36,31,0.35)" />
            <text x={textX} y={y + 4.5} textAnchor={textAnchor}>{muscleShort(entry.id)} {Math.round(value)}</text>
          </g>
        })}
        {pickLabel && <g className="anatomy-label">
          <circle cx={pickLabel.anchor[0]} cy={pickLabel.anchor[1]} r="4.5" fill="#1a4337" stroke="#fffdf8" strokeWidth="1.2" />
          <path d={`M${pickLabel.anchor[0]} ${pickLabel.anchor[1]} L${labelX} 120`} stroke="rgba(26,67,55,0.45)" strokeWidth="1.2" fill="none" />
          <text x={textX} y={124} textAnchor={textAnchor}>{muscleShort(pickLabel.id)}</text>
        </g>}
      </g>}
      <text x="200" y="818" textAnchor="middle" className="anatomy-caption">{side === 'front' ? '正面' : '背面'}</text>
    </g>
  }

  return <div className="anatomy-wrap">
    {showTabs && <div className="anatomy-tabs" role="tablist" aria-label="切换肌肉层次">
      <button type="button" role="tab" aria-selected={!deepView} className={!deepView ? 'active' : ''} onClick={() => setLayer('浅层')}>浅层</button>
      <button type="button" role="tab" aria-selected={deepView} className={deepView ? 'active' : ''} onClick={() => setLayer('深层')}>深层{deepView ? '' : ''}</button>
      <span className="anatomy-tabs-hint">{deepView ? '位于浅层之下的稳定肌' : '皮肤下可直接看到的肌肉'}</span>
    </div>}
    <div className="anatomy-stage">
      <svg className="anatomy-svg" viewBox={`0 0 ${W} ${H}`} aria-label="正面与背面全身肌肉图" onClick={() => interactive && selected && onSelect?.(null)}>
        {renderFigure('front')}
        {renderFigure('back')}
        {/* 中央分隔线 */}
        <line x1="380" y1="26" x2="380" y2="800" stroke="rgba(22,36,31,0.06)" strokeDasharray="2 6" />
      </svg>
    </div>
  </div>
}
