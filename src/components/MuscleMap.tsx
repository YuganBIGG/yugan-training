import { MUSCLE_GROUPS, muscleName, muscleShort, musclesOfGroup } from '../data/muscles'
import type { MuscleId } from '../types'
import { AnatomyMap } from './AnatomyMap'

interface Props {
  selected: MuscleId | null
  onSelect: (muscle: MuscleId | null) => void
}

/** 动作库里的肌肉筛选图：点击人体区域或下方标签，筛选相关动作 */
export function MuscleMap({ selected, onSelect }: Props) {
  const choose = (id: MuscleId | null) => onSelect(id)
  return <div className="muscle-map-wrap">
    <AnatomyMap mode="pick" selected={selected} onSelect={choose} />
    <p className="muscle-map-hint">{selected ? `正在筛选：${muscleName(selected)} · 再点一次取消` : '点击肌肉区域，或下方部位标签，快速找到对应动作'}</p>
    <div className="muscle-chip-groups">
      {MUSCLE_GROUPS.map((group) => <div className="muscle-chip-group" key={group.id}>
        <span className="muscle-chip-label">{group.label}</span>
        <div className="muscle-chips">
          {musclesOfGroup(group.id).map((muscle) => <button
            key={muscle.id}
            type="button"
            className={`muscle-chip ${selected === muscle.id ? 'active' : ''}`}
            onClick={() => choose(selected === muscle.id ? null : muscle.id)}
            title={muscle.name}
          >{muscleShort(muscle.id)}</button>)}
        </div>
      </div>)}
    </div>
  </div>
}
