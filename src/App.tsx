import { Activity, BarChart3, CalendarDays, Dumbbell, House } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ExercisesPage } from './pages/ExercisesPage'
import { FatiguePage } from './pages/FatiguePage'
import { MyPage } from './pages/MyPage'
import { PlansPage } from './pages/PlansPage'
import { StatsPage } from './pages/StatsPage'
import { TodayPage } from './pages/TodayPage'
import { WorkoutPage } from './pages/WorkoutPage'
import { AppProvider, useApp } from './store/AppStore'
import type { TabId } from './types'

const tabs: { id: TabId; label: string; icon: typeof House }[] = [
  { id: 'today', label: '今日', icon: House },
  { id: 'plans', label: '计划', icon: CalendarDays },
  { id: 'exercises', label: '动作', icon: Dumbbell },
  { id: 'fatigue', label: '恢复', icon: Activity },
  { id: 'stats', label: '统计', icon: BarChart3 },
]

function Shell() {
  const { data, ready, startWorkout } = useApp()
  const [tab, setTab] = useState<TabId>('today')
  const [myOpen, setMyOpen] = useState(false)
  const [workoutOpen, setWorkoutOpen] = useState(false)

  useEffect(() => {
    if (data.draft && !workoutOpen) return
    if (!data.draft && workoutOpen) setWorkoutOpen(false)
  }, [data.draft, workoutOpen])

  if (!ready) {
    return <div className="boot-screen"><div className="boot-mark">鱼干</div><p>正在打开你的训练记录…</p></div>
  }

  const start = (templateId?: string) => {
    if (!data.draft) startWorkout(templateId)
    setWorkoutOpen(true)
  }

  if (workoutOpen && data.draft) {
    return <WorkoutPage onClose={() => setWorkoutOpen(false)} onFinished={() => { setWorkoutOpen(false); setTab('stats') }} />
  }

  return <div className="app-shell">
    <main className="tab-content">
      {tab === 'today' && <TodayPage onStart={start} onPlans={() => setTab('plans')} onStats={() => setTab('stats')} onFatigue={() => setTab('fatigue')} onMy={() => setMyOpen(true)} />}
      {tab === 'plans' && <PlansPage onStart={start} />}
      {tab === 'exercises' && <ExercisesPage />}
      {tab === 'fatigue' && <FatiguePage />}
      {tab === 'stats' && <StatsPage />}
    </main>
    <nav className="tab-bar" aria-label="主导航">
      {tabs.map(({ id, label, icon: Icon }) => <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)} aria-label={label}>
        <Icon size={21} /><span>{label}</span>
      </button>)}
    </nav>
    {myOpen && <MyPage onClose={() => setMyOpen(false)} />}
  </div>
}

export function App() {
  return <AppProvider><Shell /></AppProvider>
}
