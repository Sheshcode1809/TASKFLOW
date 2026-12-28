import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { makeSeed, removeDemoProgress, removePreaddedTasks, type Workspace, type Task, type View, day, uid } from './model'

const STORAGE = 'taskflow-personal-v1'
const API = import.meta.env.VITE_API_BASE || '/api'
type Saved = { workspace: Workspace; dirty: boolean; demoTasksRemoved?: boolean; demoStatsRemoved?: boolean }
const keys: (keyof Workspace)[] = ['lists', 'tags', 'tasks', 'habits', 'columns', 'timeBlocks', 'rewards', 'redemptions', 'focusSessions', 'ledger']
export function isWorkspace(value: unknown): value is Workspace {
  if (!value || typeof value !== 'object') return false
  const w = value as Record<string, unknown>
  const fields: Record<keyof Workspace, string[]> = {
    lists: ['name', 'color'], tags: ['name', 'color'], columns: ['name'],
    tasks: ['title', 'listId', 'tagId', 'priority', 'status', 'due', 'notes', 'recurrence', 'createdAt'],
    habits: ['name', 'icon', 'frequency'], timeBlocks: ['title', 'date', 'start', 'end', 'taskId'],
    rewards: ['name'], redemptions: ['rewardId', 'name', 'date'], focusSessions: ['date'], ledger: ['date', 'source'],
  }
  if (!keys.every(k => Array.isArray(w[k]) && (w[k] as unknown[]).every(x => {
    if (!x || typeof x !== 'object') return false
    const record = x as Record<string, unknown>
    return ['id', ...fields[k]].every(f => typeof record[f] === 'string')
  }))) return false
  const subsValid = (items: unknown): boolean => Array.isArray(items) && items.every(s =>
    s && typeof s.id === 'string' && typeof s.title === 'string' && typeof s.completed === 'boolean' && subsValid(s.children))
  const data = w as unknown as Workspace
  return data.tasks.every((t: Task) => subsValid(t.subtasks) && typeof t.xp === 'number' && typeof t.order === 'number'
    && typeof t.completed === 'boolean' && ['High', 'Medium', 'Low'].includes(t.priority)
    && ['none', 'daily', 'weekly', 'monthly'].includes(t.recurrence))
    && data.habits.every(h => Array.isArray(h.checks) && h.checks.every(d => typeof d === 'string') && typeof h.xp === 'number')
    && data.timeBlocks.every(b => typeof b.completed === 'boolean')
    && data.rewards.every(r => typeof r.cost === 'number')
    && data.ledger.every(e => typeof e.xp === 'number' && typeof e.coins === 'number')
}
function readSaved(): Saved | null {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE) || 'null')
    if (!s || !isWorkspace(s.workspace)) return null
    let workspace = s.workspace
    if (!s.demoTasksRemoved) workspace = removePreaddedTasks(workspace)
    if (!s.demoStatsRemoved) workspace = removeDemoProgress(workspace)
    return s.demoTasksRemoved && s.demoStatsRemoved ? s : { ...s, workspace, demoTasksRemoved: true, demoStatsRemoved: true }
  } catch { return null }
}
interface Timer {
  seconds: number; mode: 'focus' | 'break'; running: boolean
  toggle: () => void; reset: () => void; changeMode: () => void; start: () => void
}
interface Store {
  data: Workspace; update: (fn: (w: Workspace) => Workspace) => void
  view: View; setView: (v: View) => void; selectedList: string; openList: (id: string) => void
  drawer: string | null; setDrawer: (id: string | null) => void
  modal: string | null; setModal: (m: string | null) => void
  toast: (message: string) => void; notice: string; connection: string; timer: Timer
}
const Context = createContext<Store | null>(null)
export const useStore = () => { const c = useContext(Context); if (!c) throw new Error('Missing provider'); return c }

export function StoreProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(readSaved)
  const [data, setData] = useState<Workspace>(() => initial?.workspace || makeSeed())
  const dataRef = useRef(data)
  const dirty = useRef(initial?.dirty || false)
  const revision = useRef(0)
  const sending = useRef(false)
  const connected = useRef(false)
  const [version, setVersion] = useState(0)
  const [ready, setReady] = useState(false)
  const [connection, setConnection] = useState('Local workspace')
  const [view, setView] = useState<View>('Today')
  const [selectedList, setSelectedList] = useState('')
  const [drawer, setDrawer] = useState<string | null>(null)
  const [modal, setModal] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const noticeTimeout = useRef<ReturnType<typeof setTimeout>>()
  const toast = (message: string) => {
    setNotice(message); clearTimeout(noticeTimeout.current)
    noticeTimeout.current = setTimeout(() => setNotice(''), 3200)
  }
  const update = (fn: (w: Workspace) => Workspace) => {
    const next = fn(dataRef.current)
    if (next === dataRef.current) return
    dataRef.current = next; dirty.current = true; revision.current++
    setData(next); setVersion(revision.current)
  }
  useEffect(() => {
    let live = true
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 1800)
    fetch(API + '/workspace', { signal: controller.signal }).then(async r => {
      if (!r.ok) throw new Error('Unavailable')
      const remote: unknown = await r.json()
      if (!isWorkspace(remote)) throw new Error('Invalid workspace')
      if (live) {
        if (!dirty.current && revision.current === 0) { dataRef.current = remote; setData(remote) }
        connected.current = true; setConnection('Connected to backend')
      }
    }).catch(() => { if (live) { connected.current = false; setConnection('Local workspace') } }).finally(() => {
      clearTimeout(timeout); if (live) setReady(true)
    })
    return () => { live = false; clearTimeout(timeout); controller.abort() }
  }, [])
  useEffect(() => {
    if (!ready) return
    try { localStorage.setItem(STORAGE, JSON.stringify({ workspace: data, dirty: dirty.current, demoTasksRemoved: true, demoStatsRemoved: true })) } catch { /* storage may be unavailable */ }
    const sync = async () => {
      if (sending.current) return
      if (!dirty.current) {
        try {
          const r = await fetch(API + (connected.current ? '/health' : '/workspace'), { signal: AbortSignal.timeout(1500) })
          if (!r.ok) throw new Error('Unavailable')
          if (!connected.current) {
            const remote: unknown = await r.json()
            if (isWorkspace(remote) && !dirty.current) { dataRef.current = remote; setData(remote) }
          }
          connected.current = true; setConnection('Connected to backend')
        } catch { connected.current = false; setConnection('Local workspace') }
        return
      }
      sending.current = true
      const sentRevision = revision.current
      try {
        const r = await fetch(API + '/workspace', { method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(dataRef.current), signal: AbortSignal.timeout(4000) })
        if (!r.ok) throw new Error('Sync failed')
        connected.current = true; setConnection('Connected to backend')
        if (revision.current === sentRevision) {
          dirty.current = false
          try { localStorage.setItem(STORAGE, JSON.stringify({ workspace: dataRef.current, dirty: false, demoTasksRemoved: true, demoStatsRemoved: true })) } catch { /* unavailable */ }
        }
      } catch { connected.current = false; setConnection('Local workspace') }
      finally { sending.current = false }
    }
    const timeout = setTimeout(sync, 450)
    const interval = setInterval(sync, 15000)
    return () => { clearTimeout(timeout); clearInterval(interval) }
  }, [data, version, ready])
  const [mode, setMode] = useState<'focus' | 'break'>('focus')
  const [seconds, setSeconds] = useState(25 * 60)
  const [running, setRunning] = useState(false)
  const end = useRef(0)
  const audio = useRef<AudioContext | null>(null)
  const modeRef = useRef(mode); modeRef.current = mode
  const finish = () => {
    setRunning(false)
    const focus = modeRef.current === 'focus'
    if (focus) update(w => ({ ...w, focusSessions: [...w.focusSessions, { id: uid(), date: day(), minutes: 25 }] }))
    toast(focus ? 'Focus session complete. Time for a break!' : 'Break complete. Ready to focus?')
    try {
      const ctx = audio.current || new AudioContext()
      audio.current = ctx
      const osc = ctx.createOscillator(); const gain = ctx.createGain()
      osc.connect(gain); gain.connect(ctx.destination); osc.frequency.value = 660
      gain.gain.setValueAtTime(0.12, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5)
      osc.start(); osc.stop(ctx.currentTime + 0.5); osc.onended = () => { osc.disconnect(); gain.disconnect() }
    } catch { /* audio unavailable */ }
    if ('Notification' in window && Notification.permission === 'granted') new Notification(focus ? 'Focus session complete' : 'Break complete')
  }
  useEffect(() => {
    if (!running) return
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((end.current - Date.now()) / 1000))
      setSeconds(remaining)
      if (remaining === 0) { clearInterval(interval); finish() }
    }, 200)
    return () => clearInterval(interval)
  }, [running])
  const start = () => {
    if (running) return
    try {
      audio.current ||= new AudioContext()
      if (audio.current.state === 'suspended') void audio.current.resume()
    } catch { /* audio unavailable */ }
    const duration = seconds || (mode === 'focus' ? 1500 : 300)
    setSeconds(duration); end.current = Date.now() + duration * 1000; setRunning(true)
    if ('Notification' in window && Notification.permission === 'default') void Notification.requestPermission()
  }
  const timer: Timer = { seconds, mode, running, start,
    toggle: () => running ? setRunning(false) : start(),
    reset: () => { setRunning(false); setSeconds(mode === 'focus' ? 1500 : 300) },
    changeMode: () => { setRunning(false); setMode(mode === 'focus' ? 'break' : 'focus'); setSeconds(mode === 'focus' ? 300 : 1500) },
  }
  return <Context.Provider value={{ data, update, view, setView, selectedList,
    openList: id => { setSelectedList(id); setView('List') }, drawer, setDrawer, modal, setModal,
    toast, notice, connection, timer }}>{children}</Context.Provider>
}
