import { useState } from 'react'
import { CalendarDays, Flame, Target, BookOpen, Droplets, Plus, Check, Pencil, Zap } from 'lucide-react'
import { useStore } from '../store'
import { day, shiftDay, dateLabel, coins, streak, toggleHabit, toggleBlock, completeTask, redeem, type Habit } from '../model'
import { Ring, PriorityPill } from './FocusList'

const habitIcons = { target: Target, book: BookOpen, droplet: Droplets, calendar: CalendarDays, zap: Zap }
const minutes = (time: string) => { const [h, m] = time.split(':').map(Number); return h * 60 + m }
const timeString = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const hourLabel = (h: number) => `${h % 12 || 12}:00 ${h < 12 ? 'AM' : 'PM'}`
function weekStart(d: string): string {
  const date = new Date(d + 'T12:00:00')
  return shiftDay(d, -((date.getDay() + 6) % 7))
}
function habitCheck(h: Habit): string | undefined {
  return h.frequency === 'daily' ? h.checks.find(c => c === day()) : h.checks.find(c => weekStart(c) === weekStart(day()))
}
function habitStreak(h: Habit) {
  if (h.frequency === 'daily') return streak(h.checks)
  const weeks = new Set(h.checks.map(weekStart))
  let current = weekStart(day()), count = 0
  if (!weeks.has(current)) current = shiftDay(current, -7)
  while (weeks.has(current)) { count++; current = shiftDay(current, -7) }
  return count
}
export function Planner() {
  const { data, update, setModal, setDrawer, toast } = useStore()
  const [frequency, setFrequency] = useState<'daily' | 'weekly'>('daily')
  const [date, setDate] = useState(day())
  const todayTasks = data.tasks.filter(t => t.due.slice(0, 10) === day())
  const todayHabits = data.habits.filter(h => habitCheck(h))
  const habitPct = data.habits.length ? Math.round(todayHabits.length / data.habits.length * 100) : 0
  const questPct = todayTasks.length ? Math.round(todayTasks.filter(t => t.completed).length / todayTasks.length * 100) : 0
  const overall = data.habits.length + todayTasks.length ? Math.round((todayHabits.length + todayTasks.filter(t => t.completed).length) / (data.habits.length + todayTasks.length) * 100) : 0
  const xp = data.ledger.filter(e => e.date === day()).reduce((s, e) => s + e.xp, 0)
  const dayStreak = streak(data.ledger.filter(e => e.xp > 0).map(e => e.date))
  const blocks = data.timeBlocks.filter(b => b.date === date).sort((a, b) => a.start.localeCompare(b.start))
  const toggle = (h: Habit) => update(w => toggleHabit(w, h.id, habitCheck(h) || day()))
  const quests = (main: boolean) => todayTasks.filter(t => (t.priority === 'High') === main).map(t => <div className="quest-row" key={t.id}>
    <button className={`check-circle ${t.completed ? 'checked' : ''}`} aria-label={`Toggle ${t.title}`} onClick={() => update(w => completeTask(w, t.id, !t.completed))}>{t.completed && <Check size={14}/>}</button>
    <button className={`quest-title ${t.completed ? 'done-text' : ''}`} onClick={() => setDrawer(t.id)}>{t.title}</button><span className="xp-mini">+{t.xp} XP</span>
  </div>)
  return <main className="wide-workspace planner-workspace">
    <div className="page-heading"><div className="eyebrow">{dateLabel(day(), { weekday: 'long', month: 'long', day: 'numeric' })}</div><h1>Schedule & habits</h1></div>
    <section className="planner-progress panel">
      <div className="panel-heading"><h2>Today’s progress</h2><div className="reward-badges"><span className="xp-mini">{xp} XP today</span><span className="streak-badge"><Flame size={14}/> {dayStreak} day streak</span></div></div>
      <div className="progress-rings">{([['Overall', overall], ['Habits', habitPct], ['Quests', questPct]] as const).map(([label, p]) => <div key={label}><Ring percent={p} size={72}/><strong>{label}</strong></div>)}</div>
    </section>
    <div className="planner-grid">
      <section className="panel schedule-panel">
        <div className="panel-heading"><h2>Daily schedule</h2><button className="secondary-button" onClick={() => setModal(`block:new:${date}:09:00`)}><Plus size={15}/> Block</button></div>
        <input className="schedule-date" type="date" value={date} onChange={e => setDate(e.target.value || day())} aria-label="Schedule date"/>
        <div className="timeline">
          {Array.from({ length: 13 }, (_, i) => i + 8).map(hour => <div className="hour-row" key={hour}
            onDragOver={e => e.preventDefault()} onDrop={e => {
              e.preventDefault()
              const id = e.dataTransfer.getData('block/id')
              update(w => ({ ...w, timeBlocks: w.timeBlocks.map(b => {
                if (b.id !== id) return b
                const duration = Math.max(15, minutes(b.end) - minutes(b.start)), start = Math.min(hour * 60, 1439 - duration)
                return { ...b, date, start: timeString(start), end: timeString(start + duration) }
              }) }))
            }}>
            <span className="hour-label">{hourLabel(hour)}</span><div className="hour-line"><button className="hour-add" aria-label={`Add block at ${hourLabel(hour)}`} onClick={() => setModal(`block:new:${date}:${hour}`)}><Plus size={14}/></button></div>
          </div>)}
          {blocks.filter(b => minutes(b.start) >= 480 && minutes(b.start) < 1260).map((b, i) => <div key={b.id} className={`time-block block-${i % 4} ${b.completed ? 'block-done' : ''}`} draggable
            onDragStart={e => e.dataTransfer.setData('block/id', b.id)}
            style={{ top: (minutes(b.start) - 480) / 60 * 52 + 3, height: Math.max(39, (minutes(b.end) - minutes(b.start)) / 60 * 52 - 6) }}>
            <button className={`check-circle ${b.completed ? 'checked' : ''}`} aria-label={`Toggle ${b.title}`} onClick={() => update(w => toggleBlock(w, b.id))}>{b.completed && <Check size={12}/>}</button>
            <button className="block-title" onClick={() => setModal(`block:${b.id}`)}><strong>{b.title}</strong><small>{b.start} – {b.end}</small></button>
            <button aria-label="Edit time block" onClick={() => setModal(`block:${b.id}`)}><Pencil size={14}/></button>
          </div>)}
        </div>
        {blocks.some(b => minutes(b.start) < 480 || minutes(b.start) >= 1260) && <div className="extra-blocks">{blocks.filter(b => minutes(b.start) < 480 || minutes(b.start) >= 1260).map(b => <button key={b.id} onClick={() => setModal(`block:${b.id}`)}>{b.start} · {b.title}</button>)}</div>}
      </section>
      <div className="planner-stack">
        <section className="panel"><div className="panel-heading"><h2>Habits</h2><button className="secondary-button" onClick={() => setModal('habit:new')}><Plus size={15}/> Habit</button></div>
          <div className="timer-mode habit-toggle">{(['daily', 'weekly'] as const).map(f => <button className={frequency === f ? 'selected' : ''} key={f} onClick={() => setFrequency(f)}>{f === 'daily' ? 'Daily' : 'Weekly'}</button>)}</div>
          {data.habits.filter(h => h.frequency === frequency).map(h => {
            const Icon = habitIcons[h.icon as keyof typeof habitIcons] || Target
            const checked = !!habitCheck(h), count = habitStreak(h)
            return <div className="habit-row" key={h.id}><span className="habit-icon"><Icon size={18}/></span><button className="habit-name" onClick={() => setModal(`habit:${h.id}`)}><strong>{h.name}</strong><small><Flame size={13}/> {count}{frequency === 'daily' ? 'd' : 'w'} streak · +{h.xp} XP</small></button>
              <button className={`check-circle ${checked ? 'checked' : ''}`} aria-label={`Toggle ${h.name}`} onClick={() => toggle(h)}>{checked && <Check size={14}/>}</button></div>
          })}
        </section>
        <section className="panel"><div className="panel-heading"><h2>Quests</h2></div>
          <h3 className="quest-heading">Main quests</h3>{quests(true)}{!todayTasks.some(t => t.priority === 'High') && <p className="muted">No main quests today.</p>}
          <h3 className="quest-heading">Side quests</h3>{quests(false)}{!todayTasks.some(t => t.priority !== 'High') && <p className="muted">No side quests today.</p>}
        </section>
        <section className="panel"><div className="panel-heading"><h2>Reward shop</h2><button className="secondary-button" onClick={() => setModal('reward:new')}><Plus size={15}/> Reward</button></div>
          <div className="coin-balance">{coins(data)} coins available</div>
          {data.rewards.map(r => <div className="reward-row" key={r.id}><button className="habit-name" onClick={() => setModal(`reward:${r.id}`)}><strong>{r.name}</strong><small>{r.cost} coins</small></button>
            <button className="secondary-button" disabled={coins(data) < r.cost} onClick={() => { update(w => redeem(w, r.id)); toast(`Redeemed ${r.name}`) }}>Redeem</button></div>)}
          {!!data.redemptions.length && <div className="redemption-history"><h3 className="quest-heading">Recent rewards</h3>{data.redemptions.slice(-3).reverse().map(r => <p key={r.id}>{r.name} · {r.cost} coins</p>)}</div>}
        </section>
      </div>
    </div>
  </main>
}
