import type { AnimationKind } from '../types'

export function ExerciseDemo({ kind, name }: { kind: AnimationKind; name: string }) {
  return <div className="exercise-demo">
    <svg viewBox="0 0 320 180" role="img" aria-label={`${name}原创动作示意动画`}>
      <path d="M30 148h260" className="demo-floor" />
      <g className="demo-person">
        <circle cx="140" cy="48" r="16" />
        <path d="M139 66v54M139 78l-30 27M139 78l30 27M139 118l-23 31M139 118l25 31" />
      </g>
      <g className={`demo-moving demo-${kind}`}>
        <path d="M94 86h92" className="demo-bar" />
        <rect x="86" y="73" width="10" height="26" rx="3" />
        <rect x="184" y="73" width="10" height="26" rx="3" />
        <circle cx="140" cy="86" r="4" className="demo-joint" />
      </g>
      <path d="M251 48v52m-7-8 7 8 7-8" className="demo-direction" />
    </svg>
    <span>原创动作示意 · 实际动作以文字要领为准</span>
  </div>
}
