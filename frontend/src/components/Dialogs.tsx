import { useEffect, useRef, useState, type ReactNode, type FormEvent } from 'react'
import { X, Download, Upload, FileJson, FileSpreadsheet, Plus, Trash2, Pencil, Check, List, Tag } from 'lucide-react'
import { useStore, isWorkspace } from '../store'
import { day, uid, tone, type Color, type Label, type TimeBlock, type Habit, type Reward } from '../model'
import { CommandPalette } from './Shell'

export function DialogFrame({ title, children, wide = false }: { title: string; children: ReactNode; wide?: boolean }) {
  const { setModal } = useStore()
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setModal(null) }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  }, [setModal])
  return <div className="overlay dialog-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setModal(null) }}>
    <section role="dialog" aria-modal="true" aria-label={title} className={`dialog ${wide ? 'dialog-wide' : ''}`}>
      <div className="dialog-heading"><h2>{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={() => setModal(null)}><X size={19}/></button></div>{children}
    </section>
  </div>
}
function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a'); a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function csv(rows: Record<string, unknown>[]) {
  if (!rows.length) return ''
  const keys = Object.keys(rows[0])
  const cell = (v: unknown) => {
    const s = typeof v === 'object' ? JSON.stringify(v) : String(v ?? '')
    return `"${s.replace(/"/g, '""')}"`
  }
  return [keys.map(cell).join(','), ...rows.map(r => keys.map(k => cell(r[k])).join(','))].join('\r\n')
}
function Backup() {
  const { data, update, setModal, toast } = useStore()
  const fileRef = useRef<HTMLInputElement>(null)
  const importFile = async (file?: File) => {
    if (!file) return
    try {
      const parsed: unknown = JSON.parse(await file.text())
      if (!isWorkspace(parsed)) throw new Error('Invalid backup')
      if (!window.confirm('Replace the current workspace with this backup?')) return
      update(() => parsed); toast('Backup imported'); setModal(null)
    } catch { toast('Could not import this backup. Choose a Taskflow JSON file.') }
    if (fileRef.current) fileRef.current.value = ''
  }
  const exportCsv = (key: 'tasks' | 'habits' | 'redemptions') => {
    const rows = data[key] as unknown as Record<string, unknown>[]
    const emptyHeaders = { tasks: 'id,title,listId,tagId,priority,status,due,completed,notes,subtasks,recurrence,xp,order,createdAt', habits: 'id,name,icon,frequency,xp,checks', redemptions: 'id,rewardId,name,cost,date' }
    download(`taskflow-${key}-${day()}.csv`, rows.length ? csv(rows) : emptyHeaders[key], 'text/csv;charset=utf-8')
  }
  return <DialogFrame title="Export & backup"><div className="dialog-body">
    <p className="dialog-description">Keep a copy of your workspace or restore a previous backup.</p>
    <button className="export-row" onClick={() => { download(`taskflow-backup-${day()}.json`, JSON.stringify(data, null, 2), 'application/json'); toast('JSON backup exported') }}><FileJson size={20}/><span><strong>Export JSON backup</strong><small>All workspace data</small></span><Download size={17}/></button>
    <button className="export-row" onClick={() => fileRef.current?.click()}><Upload size={20}/><span><strong>Import JSON backup</strong><small>Restore a Taskflow workspace</small></span></button>
    <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={e => void importFile(e.target.files?.[0])}/>
    <h3 className="quest-heading">CSV exports</h3>
    {(['tasks', 'habits', 'redemptions'] as const).map(k => <button key={k} className="export-row compact" onClick={() => exportCsv(k)}><FileSpreadsheet size={17}/><span>{k === 'redemptions' ? 'Reward history' : k[0].toUpperCase() + k.slice(1)}</span><Download size={16}/></button>)}
  </div></DialogFrame>
}
const colors: Color[] = ['blue', 'purple', 'orange', 'pink', 'green', 'slate']
const toneNames = ['Light stone', 'Warm gray', 'Sand', 'Taupe', 'Dark stone', 'Charcoal']
function Labels() {
  const { data, update, toast } = useStore()
  const [kind, setKind] = useState<'lists' | 'tags'>('lists')
  const [name, setName] = useState('')
  const [color, setColor] = useState<Color>('purple')
  const [editing, setEditing] = useState('')
  const save = (e: FormEvent) => {
    e.preventDefault(); if (!name.trim()) return
    const label: Label = { id: editing || uid(), name: name.trim(), color }
    update(w => ({ ...w, [kind]: editing ? w[kind].map(l => l.id === editing ? label : l) : [...w[kind], label] }))
    setName(''); setEditing(''); toast('Saved')
  }
  const remove = (id: string) => {
    if (!window.confirm(`Delete this ${kind === 'lists' ? 'list' : 'tag'}? Tasks will be kept.`)) return
    update(w => ({ ...w, [kind]: w[kind].filter(l => l.id !== id), tasks: w.tasks.map(t => kind === 'lists' && t.listId === id ? { ...t, listId: '' } : kind === 'tags' && t.tagId === id ? { ...t, tagId: '' } : t) }))
    if (editing === id) { setEditing(''); setName('') }
  }
  return <DialogFrame title="Manage lists & tags"><div className="dialog-body">
    <div className="timer-mode">{(['lists', 'tags'] as const).map(k => <button key={k} className={kind === k ? 'selected' : ''} onClick={() => { setKind(k); setEditing(''); setName('') }}>{k === 'lists' ? <List size={14}/> : <Tag size={14}/>} {k === 'lists' ? 'Lists' : 'Tags'}</button>)}</div>
    {data[kind].map(l => <div className="manage-row" key={l.id}><i className={`list-dot ${tone(l.color)}`}/><strong>{l.name}</strong><button className="icon-button small" aria-label={`Edit ${l.name}`} onClick={() => { setEditing(l.id); setName(l.name); setColor(l.color) }}><Pencil size={15}/></button><button className="icon-button small" aria-label={`Delete ${l.name}`} onClick={() => remove(l.id)}><Trash2 size={15}/></button></div>)}
    <form className="label-form" onSubmit={save}><label className="field">{editing ? 'Edit name' : `New ${kind === 'lists' ? 'list' : 'tag'}`}<input required value={name} onChange={e => setName(e.target.value)}/></label>
      <div className="color-picker">{colors.map((c, i) => <button type="button" key={c} aria-label={toneNames[i]} aria-pressed={color === c} className={`color-choice ${tone(c)} ${color === c ? 'picked' : ''}`} onClick={() => setColor(c)}>{color === c && <Check size={13}/>}</button>)}</div>
      <button className="primary-button" type="submit">{editing ? 'Save changes' : 'Add'}</button>{editing && <button type="button" className="text-button" onClick={() => { setEditing(''); setName('') }}>Cancel</button>}
    </form>
  </div></DialogFrame>
}
function Columns() {
  const { data, update, setModal, toast } = useStore()
  const [name, setName] = useState('')
  return <DialogFrame title="Board columns"><div className="dialog-body">
    {data.columns.map(c => <div className="manage-row" key={c.id}><strong>{c.name}</strong>{!['To Do', 'In Progress', 'Completed'].includes(c.id) && <button className="icon-button small" aria-label={`Delete ${c.name}`} onClick={() => update(w => ({ ...w, columns: w.columns.filter(x => x.id !== c.id), tasks: w.tasks.map(t => t.status === c.id ? { ...t, status: 'To Do' } : t) }))}><Trash2 size={15}/></button>}</div>)}
    <form className="label-form" onSubmit={e => { e.preventDefault(); if (!name.trim()) return; update(w => ({ ...w, columns: [...w.columns, { id: uid(), name: name.trim() }] })); toast('Column added'); setModal(null) }}>
      <label className="field">Column name<input required autoFocus value={name} onChange={e => setName(e.target.value)}/></label><button className="primary-button"><Plus size={16}/> Add column</button></form>
  </div></DialogFrame>
}
function HabitDialog({ id }: { id: string }) {
  const { data, update, setModal, toast } = useStore()
  const existing = data.habits.find(h => h.id === id)
  const [draft, setDraft] = useState<Habit>(() => existing ? { ...existing } : { id: uid(), name: '', icon: 'target', frequency: 'daily', xp: 10, checks: [] })
  return <DialogFrame title={existing ? 'Edit habit' : 'New habit'}><form className="dialog-body form-stack" onSubmit={e => {
    e.preventDefault(); update(w => ({ ...w, habits: existing ? w.habits.map(h => h.id === id ? draft : h) : [...w.habits, draft] })); toast('Habit saved'); setModal(null)
  }}>
    <label className="field">Name<input autoFocus required value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })}/></label>
    <label className="field">Frequency<select value={draft.frequency} onChange={e => setDraft({ ...draft, frequency: e.target.value as Habit['frequency'] })}><option value="daily">Daily</option><option value="weekly">Weekly</option></select></label>
    <label className="field">Icon<select value={draft.icon} onChange={e => setDraft({ ...draft, icon: e.target.value })}>{['target', 'book', 'droplet', 'calendar', 'zap'].map(i => <option key={i}>{i}</option>)}</select></label>
    <label className="field">XP reward<input type="number" min="0" required value={draft.xp} onChange={e => setDraft({ ...draft, xp: Number(e.target.value) })}/></label>
    <div className="dialog-actions">{existing && <button type="button" className="delete-button" onClick={() => { if (confirm('Delete this habit?')) { update(w => ({ ...w, habits: w.habits.filter(h => h.id !== id) })); setModal(null) } }}><Trash2 size={16}/> Delete</button>}<button className="primary-button">Save habit</button></div>
  </form></DialogFrame>
}
function RewardDialog({ id }: { id: string }) {
  const { data, update, setModal } = useStore()
  const existing = data.rewards.find(r => r.id === id)
  const [draft, setDraft] = useState<Reward>(() => existing ? { ...existing } : { id: uid(), name: '', cost: 20 })
  return <DialogFrame title={existing ? 'Edit reward' : 'New reward'}><form className="dialog-body form-stack" onSubmit={e => {
    e.preventDefault(); update(w => ({ ...w, rewards: existing ? w.rewards.map(r => r.id === id ? draft : r) : [...w.rewards, draft] })); setModal(null)
  }}><label className="field">Reward name<input required autoFocus value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })}/></label>
    <label className="field">Cost in coins<input type="number" min="1" required value={draft.cost} onChange={e => setDraft({ ...draft, cost: Number(e.target.value) })}/></label>
    <div className="dialog-actions">{existing && <button type="button" className="delete-button" onClick={() => { update(w => ({ ...w, rewards: w.rewards.filter(r => r.id !== id) })); setModal(null) }}><Trash2 size={16}/> Delete</button>}<button className="primary-button">Save reward</button></div>
  </form></DialogFrame>
}
function BlockDialog({ id, date, start }: { id: string; date: string; start: string }) {
  const { data, update, setModal } = useStore()
  const existing = data.timeBlocks.find(b => b.id === id)
  const time = start.includes(':') ? start : String(start || '09').padStart(2, '0') + ':00'
  const [draft, setDraft] = useState<TimeBlock>(() => existing ? { ...existing } : { id: uid(), title: '', date: date || day(), start: time, end: String(Math.min(23, Number(time.slice(0, 2)) + 1)).padStart(2, '0') + ':00', taskId: '', completed: false })
  const [error, setError] = useState('')
  return <DialogFrame title={existing ? 'Edit time block' : 'New time block'}><form className="dialog-body form-stack" onSubmit={e => {
    e.preventDefault()
    if (draft.end <= draft.start) { setError('End time must be after start time.'); return }
    const linked = data.tasks.find(t => t.id === draft.taskId)
    const saved = { ...draft, title: draft.title || linked?.title || 'Time block', completed: linked ? linked.completed : draft.completed }
    update(w => ({ ...w, timeBlocks: existing ? w.timeBlocks.map(b => b.id === id ? saved : b) : [...w.timeBlocks, saved] })); setModal(null)
  }}>
    <label className="field">Title<input autoFocus value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })}/></label>
    <label className="field">Linked task<select value={draft.taskId} onChange={e => { const t = data.tasks.find(x => x.id === e.target.value); setDraft({ ...draft, taskId: e.target.value, title: t?.title || draft.title }) }}><option value="">No linked task</option>{data.tasks.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}</select></label>
    <label className="field">Date<input type="date" required value={draft.date} onChange={e => setDraft({ ...draft, date: e.target.value })}/></label>
    <div className="field-grid"><label className="field">Start<input type="time" required value={draft.start} onChange={e => setDraft({ ...draft, start: e.target.value })}/></label><label className="field">End<input type="time" required value={draft.end} onChange={e => setDraft({ ...draft, end: e.target.value })}/></label></div>
    {error && <p className="form-error">{error}</p>}
    <div className="dialog-actions">{existing && <button type="button" className="delete-button" onClick={() => { update(w => ({ ...w, timeBlocks: w.timeBlocks.filter(b => b.id !== id) })); setModal(null) }}><Trash2 size={16}/> Delete</button>}<button className="primary-button">Save block</button></div>
  </form></DialogFrame>
}
export function Dialogs() {
  const { modal } = useStore()
  if (!modal) return null
  const [kind, id, date, start] = modal.split(':')
  if (kind === 'command') return <DialogFrame title="Command palette" wide><CommandPalette/></DialogFrame>
  if (kind === 'backup') return <Backup/>
  if (kind === 'lists') return <Labels/>
  if (kind === 'column') return <Columns/>
  if (kind === 'habit') return <HabitDialog key={id} id={id}/>
  if (kind === 'reward') return <RewardDialog key={id} id={id}/>
  if (kind === 'block') return <BlockDialog key={id} id={id} date={date} start={start}/>
  return null
}
