import seedTemplate from '../../shared/seed.json'

export type Priority = 'High' | 'Medium' | 'Low'
export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly'
export type Color = 'blue' | 'purple' | 'orange' | 'pink' | 'green' | 'slate'
export const tone = (color: Color) => `tone-${['blue', 'purple', 'orange', 'pink', 'green', 'slate'].indexOf(color) + 1}`
export interface Label { id: string; name: string; color: Color }
export interface Subtask { id: string; title: string; completed: boolean; children: Subtask[] }
export interface Task {
  id: string; title: string; listId: string; tagId: string; priority: Priority; status: string
  due: string; completed: boolean; notes: string; subtasks: Subtask[]; recurrence: Recurrence
  xp: number; order: number; createdAt: string
}
export interface Habit { id: string; name: string; icon: string; frequency: 'daily' | 'weekly'; xp: number; checks: string[] }
export interface TimeBlock { id: string; title: string; date: string; start: string; end: string; taskId: string; completed: boolean }
export interface Reward { id: string; name: string; cost: number }
export interface Redemption { id: string; rewardId: string; name: string; cost: number; date: string }
export interface FocusSession { id: string; date: string; minutes: number }
export interface LedgerEntry { id: string; date: string; xp: number; coins: number; source: string }
export interface Column { id: string; name: string }
export interface Workspace {
  lists: Label[]; tags: Label[]; tasks: Task[]; habits: Habit[]; columns: Column[]
  timeBlocks: TimeBlock[]; rewards: Reward[]; redemptions: Redemption[]; focusSessions: FocusSession[]; ledger: LedgerEntry[]
}
export type View = 'Inbox' | 'Today' | 'Board' | 'Planner' | 'Upcoming' | 'Anytime' | 'Completed' | 'List'
export const uid = () => globalThis.crypto?.randomUUID?.() ?? `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
export function day(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
export function shiftDay(value: string, amount: number): string {
  const d = new Date(value.slice(0, 10) + 'T12:00:00')
  d.setDate(d.getDate() + amount)
  return day(d)
}
export function nextDue(value: string, recurrence: Recurrence): string {
  const base = value.slice(0, 10) || day()
  let next = base
  if (recurrence === 'daily') next = shiftDay(base, 1)
  if (recurrence === 'weekly') next = shiftDay(base, 7)
  if (recurrence === 'monthly') {
    const d = new Date(base + 'T12:00:00')
    const original = d.getDate()
    d.setDate(1); d.setMonth(d.getMonth() + 1)
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
    d.setDate(Math.min(original, last)); next = day(d)
  }
  return next + (value.length > 10 ? value.slice(10) : '')
}
export function makeSeed(): Workspace {
  const raw = JSON.stringify(seedTemplate).replace(/@today([+-]\d+)?/g, (_, offset: string | undefined) => shiftDay(day(), Number(offset || 0)))
  return JSON.parse(raw) as Workspace
}
export function removePreaddedTasks(w: Workspace): Workspace {
  const ids = new Set(Array.from({ length: 15 }, (_, i) => `task-${i + 1}`))
  const blocks = new Set(Array.from({ length: 4 }, (_, i) => `block-${i + 1}`))
  return { ...w, tasks: w.tasks.filter(t => !ids.has(t.id)),
    timeBlocks: w.timeBlocks.flatMap(b => !ids.has(b.taskId) ? [b] : blocks.has(b.id) ? [] : [{ ...b, taskId: '' }]),
    ledger: w.ledger.filter(e => !e.id.startsWith('task:') || !ids.has(e.id.slice(5))) }
}
export function removeDemoProgress(w: Workspace): Workspace {
  const history = w.ledger.find(e => e.id === 'demo-history')
  const seedDay = history ? shiftDay(history.date, 8) : ''
  const demoLedger = new Set(['demo-history', ...Array.from({ length: 7 }, (_, i) => `demo-day-${i + 1}`)])
  if (seedDay) { demoLedger.add(`habit:habit-2:${seedDay}`); demoLedger.add(`habit:habit-3:${seedDay}`) }
  const demoChecks: Record<string, Set<string>> = seedDay ? {
    'habit-1': new Set(Array.from({ length: 7 }, (_, i) => shiftDay(seedDay, -(i + 1)))),
    'habit-2': new Set(Array.from({ length: 5 }, (_, i) => shiftDay(seedDay, -i))),
    'habit-3': new Set(Array.from({ length: 3 }, (_, i) => shiftDay(seedDay, -i))),
  } : {}
  return { ...w,
    habits: w.habits.map(h => demoChecks[h.id] ? { ...h, checks: h.checks.filter(d => !demoChecks[h.id].has(d)) } : h),
    ledger: w.ledger.filter(e => !demoLedger.has(e.id)),
  }
}
export const dateLabel = (value: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) =>
  value ? new Date(value.slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', opts) : 'No due date'
export function dueLabel(value: string): string {
  if (!value) return 'No date'
  const d = value.slice(0, 10)
  if (d === day()) return 'Today'
  if (d === shiftDay(day(), 1)) return 'Tomorrow'
  if (d === shiftDay(day(), -1)) return 'Yesterday'
  return dateLabel(d)
}
export const totalSubs = (items: Subtask[]): [number, number] =>
  items.reduce<[number, number]>((acc, s) => {
    const [done, total] = totalSubs(s.children)
    return [acc[0] + Number(s.completed) + done, acc[1] + 1 + total]
  }, [0, 0])
export function setSub(items: Subtask[], id: string, completed: boolean): Subtask[] {
  return items.map(s => s.id === id ? { ...s, completed } : { ...s, children: setSub(s.children, id, completed) })
}
export function removeSub(items: Subtask[], id: string): Subtask[] {
  return items.filter(s => s.id !== id).map(s => ({ ...s, children: removeSub(s.children, id) }))
}
export function addSub(items: Subtask[], parent: string, sub: Subtask): Subtask[] {
  if (!parent) return [...items, sub]
  return items.map(s => s.id === parent ? { ...s, children: [...s.children, sub] } : { ...s, children: addSub(s.children, parent, sub) })
}
function award(w: Workspace, id: string, xp: number, source: string, date = day()): Workspace {
  if (w.ledger.some(e => e.id === id)) return w
  return { ...w, ledger: [...w.ledger, { id, date, xp, coins: Math.max(1, Math.floor(xp / 5)), source }] }
}
export function completeTask(w: Workspace, id: string, completed: boolean): Workspace {
  const task = w.tasks.find(t => t.id === id)
  if (!task || task.completed === completed) return w
  const status = completed ? 'Completed' : (task.status === 'Completed' ? 'To Do' : task.status)
  let next = { ...w, tasks: w.tasks.map(t => t.id === id ? { ...t, completed, status } : t),
    timeBlocks: w.timeBlocks.map(b => b.taskId === id ? { ...b, completed } : b) }
  if (completed) {
    next = award(next, `task:${id}`, task.xp, 'task')
    if (task.recurrence !== 'none') {
      const nextId = `${id}-next`
      if (!next.tasks.some(t => t.id === nextId)) next.tasks.push({
        ...task, id: nextId, completed: false, status: 'To Do', due: nextDue(task.due, task.recurrence),
        subtasks: task.subtasks.map(s => resetSub(s)), order: Math.max(0, ...next.tasks.map(t => t.order)) + 1,
      })
    }
  } else next = { ...next, ledger: next.ledger.filter(e => e.id !== `task:${id}`) }
  return next
}
function resetSub(s: Subtask): Subtask { return { ...s, id: uid(), completed: false, children: s.children.map(resetSub) } }
export function moveTask(w: Workspace, id: string, status: string): Workspace {
  const t = w.tasks.find(x => x.id === id)
  if (!t) return w
  const next = completeTask(w, id, status === 'Completed')
  return { ...next, tasks: next.tasks.map(x => x.id === id ? { ...x, status } : x) }
}
export function toggleHabit(w: Workspace, id: string, date = day()): Workspace {
  const h = w.habits.find(x => x.id === id)
  if (!h) return w
  const checked = h.checks.includes(date)
  const next = { ...w, habits: w.habits.map(x => x.id === id ? { ...x, checks: checked ? x.checks.filter(d => d !== date) : [...x.checks, date] } : x) }
  const key = `habit:${id}:${date}`
  return checked ? { ...next, ledger: next.ledger.filter(e => e.id !== key) } : award(next, key, h.xp, 'habit', date)
}
export function toggleBlock(w: Workspace, id: string): Workspace {
  const b = w.timeBlocks.find(x => x.id === id)
  if (!b) return w
  if (b.taskId && w.tasks.some(t => t.id === b.taskId)) return completeTask(w, b.taskId, !b.completed)
  const next = { ...w, timeBlocks: w.timeBlocks.map(x => x.id === id ? { ...x, completed: !x.completed } : x) }
  return b.completed ? { ...next, ledger: next.ledger.filter(e => e.id !== `block:${id}`) } : award(next, `block:${id}`, 10, 'block', b.date)
}
export const coins = (w: Workspace) => w.ledger.reduce((sum, e) => sum + e.coins, 0)
export const xpTotal = (w: Workspace) => w.ledger.reduce((sum, e) => sum + e.xp, 0)
export function redeem(w: Workspace, id: string): Workspace {
  const r = w.rewards.find(x => x.id === id)
  if (!r || coins(w) < r.cost) return w
  const key = uid()
  return { ...w, redemptions: [...w.redemptions, { id: key, rewardId: id, name: r.name, cost: r.cost, date: day() }],
    ledger: [...w.ledger, { id: `redeem:${key}`, date: day(), xp: 0, coins: -r.cost, source: 'reward' }] }
}
export function streak(dates: string[]): number {
  const set = new Set(dates.map(d => d.slice(0, 10)))
  let cursor = set.has(day()) ? day() : shiftDay(day(), -1)
  let count = 0
  while (set.has(cursor)) { count++; cursor = shiftDay(cursor, -1) }
  return count
}
export function newTask(title: string, patch: Partial<Task> = {}): Task {
  return { id: uid(), title, listId: 'work', tagId: '', priority: 'Medium', status: 'To Do', due: day(),
    completed: false, notes: '', subtasks: [], recurrence: 'none', xp: 20, order: Date.now(), createdAt: day(), ...patch }
}
