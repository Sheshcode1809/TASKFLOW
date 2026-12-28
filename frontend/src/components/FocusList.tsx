import { useMemo, useState, type FormEvent, type DragEvent } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Flag, Tag, Folder, SlidersHorizontal, ChevronDown, Check, GripVertical, FileText, ListChecks, Target, Play, Pause, RotateCcw, Coffee, Pencil, Columns3, Trash2 } from 'lucide-react'
import { useStore } from '../store'
import { day, shiftDay, dateLabel, dueLabel, totalSubs, newTask, completeTask, moveTask, setSub, tone, type Task, type Priority } from '../model'

export function QuickAdd({ defaultDate = day() }: { defaultDate?: string }) {
  const { data, update, toast, view, selectedList } = useStore()
  const [title, setTitle] = useState('')
  const [due, setDue] = useState(defaultDate)
  const [priority, setPriority] = useState<Priority>('Medium')
  const [tagId, setTagId] = useState('')
  const [listId, setListId] = useState(view === 'List' ? selectedList : '')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    update(w => ({ ...w, tasks: [...w.tasks, newTask(title.trim(), { due, priority, tagId, listId })] }))
    setTitle(''); toast('Task added')
  }
  return <form className="quick-add" onSubmit={submit}>
    <div className="quick-input"><span className="quick-plus"><Plus size={19}/></span><input aria-label="New task title" placeholder="Add a task..." value={title} onChange={e => setTitle(e.target.value)}/>
      <button className="add-submit" type="submit" disabled={!title.trim()}>Add task</button></div>
    <div className="quick-options">
      <label className="option-chip"><CalendarDays size={15}/><span>{due ? dueLabel(due) : 'Due date'}</span><input aria-label="Task due date" type="date" value={due} onChange={e => setDue(e.target.value)}/></label>
      <label className="option-chip"><Flag size={15}/><span>{priority} priority</span><select aria-label="Task priority" value={priority} onChange={e => setPriority(e.target.value as Priority)}>{['High', 'Medium', 'Low'].map(p => <option key={p} value={p}>{p} priority</option>)}</select></label>
      <label className="option-chip"><Tag size={15}/><span>{data.tags.find(t => t.id === tagId)?.name || 'Tag'}</span><select aria-label="Task tag" value={tagId} onChange={e => setTagId(e.target.value)}><option value="">Tag</option>{data.tags.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      <label className="option-chip"><Folder size={15}/><span>{data.lists.find(l => l.id === listId)?.name || 'List'}</span><select aria-label="Task list" value={listId} onChange={e => setListId(e.target.value)}><option value="">List</option>{data.lists.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
    </div>
  </form>
}

export function PriorityPill({ priority }: { priority: Priority }) {
  return <span className={`priority-label ${priority.toLowerCase()}`}><i className="priority-dot"/>{priority}</span>
}
export function TagPill({ id }: { id: string }) {
  const { data } = useStore()
  const tag = data.tags.find(t => t.id === id)
  return tag ? <span className="tag-pill">{tag.name}</span> : null
}

export function TaskRow({ task, onDropTask }: { task: Task; onDropTask: (from: string, to: string) => void }) {
  const { data, update, setDrawer, setView, toast } = useStore()
  const [expanded, setExpanded] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [done, count] = totalSubs(task.subtasks)
  const list = data.lists.find(l => l.id === task.listId)
  const drop = (e: DragEvent) => { e.preventDefault(); setDragOver(false); const id = e.dataTransfer.getData('task/id'); if (id) onDropTask(id, task.id) }
  const subRows = (items: Task['subtasks'], depth = 0): React.ReactNode => items.map(s => <div key={s.id} className="sub-row" style={{ paddingLeft: depth * 18 }}>
    <input type="checkbox" checked={s.completed} aria-label={s.title} onChange={e => update(w => ({ ...w, tasks: w.tasks.map(t => t.id === task.id ? { ...t, subtasks: setSub(t.subtasks, s.id, e.target.checked) } : t) }))}/>
    <span className={s.completed ? 'done-text' : ''}>{s.title}</span>{s.children.length > 0 && subRows(s.children, depth + 1)}
  </div>)
  return <div className={`task-wrap ${dragOver ? 'drag-over' : ''}`} onDragOver={e => { e.preventDefault(); setDragOver(true) }}
    onDragLeave={() => setDragOver(false)} onDrop={drop}>
    <div className={`task-row ${task.completed ? 'completed-row' : ''}`}>
      <span className="drag-handle" draggable onDragStart={e => { e.dataTransfer.setData('task/id', task.id); e.dataTransfer.effectAllowed = 'move' }} title="Drag to reorder"><GripVertical size={15}/></span>
      <button className={`check-circle ${task.completed ? 'checked' : ''}`} aria-label={`${task.completed ? 'Reopen' : 'Complete'} ${task.title}`} onClick={() => update(w => completeTask(w, task.id, !task.completed))}>{task.completed && <Check size={15} strokeWidth={3}/>}</button>
      <div className="task-body">
        <button className="task-title" onClick={() => setDrawer(task.id)}>{task.title}</button>
        <div className="task-meta">
          <span className={`due-meta ${task.due && task.due.slice(0, 10) < day() && !task.completed ? 'overdue' : ''}`}><CalendarDays size={13}/>{dueLabel(task.due)}</span>
          <TagPill id={task.tagId}/>
          {list && <span className="meta-list"><i className={tone(list.color)}/>{list.name}</span>}
          {count > 0 && <button className="sub-toggle" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}><ListChecks size={14}/>{done}/{count}<ChevronDown size={12} className={expanded ? 'rotate' : ''}/></button>}
          {task.notes && <button className="note-icon" title="Open notes" aria-label="Open notes" onClick={() => setDrawer(task.id)}><FileText size={14}/></button>}
        </div>
      </div>
      <PriorityPill priority={task.priority}/>
      <div className="row-actions">
        <button className="icon-button" aria-label={`Edit ${task.title}`} title="Edit task" onClick={() => setDrawer(task.id)}><Pencil size={15}/></button>
        <button className="icon-button" aria-label={`Move ${task.title} to board`} title="Move to board" onClick={() => {
          update(w => moveTask(w, task.id, 'To Do')); setView('Board'); toast('Task moved to board')
        }}><Columns3 size={15}/></button>
        <button className="icon-button" aria-label={`Delete ${task.title}`} title="Delete task" onClick={() => {
          if (!window.confirm(`Delete “${task.title}”?`)) return
          update(w => ({ ...w, tasks: w.tasks.filter(t => t.id !== task.id), timeBlocks: w.timeBlocks.map(b => b.taskId === task.id ? { ...b, taskId: '' } : b) }))
          toast('Task deleted')
        }}><Trash2 size={15}/></button>
      </div>
    </div>
    {expanded && <div className="sub-list">{subRows(task.subtasks)}</div>}
  </div>
}

export function CalendarWidget({ selected, onSelect }: { selected: string; onSelect: (d: string) => void }) {
  const { data } = useStore()
  const [month, setMonth] = useState(() => new Date(day().slice(0, 7) + '-01T12:00:00'))
  const first = new Date(month.getFullYear(), month.getMonth(), 1, 12)
  const offset = (first.getDay() + 6) % 7
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells = Math.ceil((offset + days) / 7) * 7
  const deadlines = new Set(data.tasks.filter(t => t.due && !t.completed).map(t => t.due.slice(0, 10)))
  const change = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1, 12))
  return <section className="rail-card calendar-card">
    <div className="card-heading"><h3><CalendarDays size={17}/> Calendar</h3><button className="tiny-button" onClick={() => { setMonth(new Date(day().slice(0, 7) + '-01T12:00:00')); onSelect(day()) }}>Today</button></div>
    <div className="month-nav"><strong>{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</strong>
      <div><button className="icon-button small" aria-label="Previous month" onClick={() => change(-1)}><ChevronLeft size={16}/></button><button className="icon-button small" aria-label="Next month" onClick={() => change(1)}><ChevronRight size={16}/></button></div></div>
    <div className="calendar-grid">
      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span className="weekday" key={i}>{d}</span>)}
      {Array.from({ length: cells }, (_, i) => {
        const d = new Date(first); d.setDate(i - offset + 1); const key = day(d)
        return <button key={key} className={`calendar-day ${d.getMonth() !== month.getMonth() ? 'outside' : ''} ${key === selected ? 'chosen' : ''} ${key === day() ? 'is-today' : ''}`}
          onClick={() => { onSelect(key); if (d.getMonth() !== month.getMonth()) setMonth(new Date(d.getFullYear(), d.getMonth(), 1, 12)) }}
          aria-label={dateLabel(key, { dateStyle: 'full' })} aria-pressed={key === selected}>{d.getDate()}{deadlines.has(key) && <i/>}</button>
      })}
    </div>
  </section>
}
export function Ring({ percent, size = 64 }: { percent: number; size?: number }) {
  const p = Math.max(0, Math.min(100, percent)), radius = 26, circumference = 2 * Math.PI * radius
  return <div className="progress-ring" style={{ width: size, height: size }}><svg viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r={radius} className="ring-track"/><circle cx="32" cy="32" r={radius} className="ring-fill" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - p / 100)}/>
  </svg><strong>{p}%</strong></div>
}
export function FocusTimer() {
  const { timer } = useStore()
  const minutes = Math.floor(timer.seconds / 60), seconds = timer.seconds % 60
  return <section className="rail-card timer-card">
    <div className="card-heading"><h3><Target size={17}/> Focus timer</h3><button className="icon-button small" title="Reset timer" aria-label="Reset timer" onClick={timer.reset}><RotateCcw size={15}/></button></div>
    <div className="timer-mode"><button className={timer.mode === 'focus' ? 'selected' : ''} onClick={() => { if (timer.mode !== 'focus') timer.changeMode() }}><Target size={13}/> Focus</button>
      <button className={timer.mode === 'break' ? 'selected' : ''} onClick={() => { if (timer.mode !== 'break') timer.changeMode() }}><Coffee size={13}/> Break</button></div>
    <div className="timer-digits">{String(minutes).padStart(2, '0')}<span>:</span>{String(seconds).padStart(2, '0')}</div>
    <button className="timer-start" onClick={timer.toggle}>{timer.running ? <Pause size={15}/> : <Play size={15}/>}{timer.running ? 'Pause timer' : timer.mode === 'focus' ? 'Start focus' : 'Start break'}<kbd>Space</kbd></button>
  </section>
}
function UtilityRail({ selected, onSelect }: { selected: string; onSelect: (d: string) => void }) {
  const { data, setDrawer } = useStore()
  const upcoming = data.tasks.filter(t => !t.completed && t.due.slice(0, 10) > day()).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 3)
  return <aside className="utility-rail">
    <CalendarWidget selected={selected} onSelect={onSelect}/>
    <section className="rail-card"><div className="card-heading"><h3>Upcoming deadlines</h3></div>
      <div className="deadline-list">{upcoming.length ? upcoming.map(t => <button key={t.id} onClick={() => setDrawer(t.id)}><i className={`deadline-dot ${t.priority.toLowerCase()}`}/><span>{t.title}<small>{dueLabel(t.due)}</small></span></button>) : <p>No upcoming deadlines</p>}</div>
    </section>
    <FocusTimer/>
  </aside>
}

export function FocusList() {
  const { data, update, view, selectedList, setDrawer } = useStore()
  const [tab, setTab] = useState('Today')
  const [sort, setSort] = useState('Priority')
  const [tag, setTag] = useState('')
  const [selected, setSelected] = useState(day())
  const [quickKey, setQuickKey] = useState(0)
  const selectDate = (d: string) => { setSelected(d); setTab(d === day() ? 'Today' : 'Date'); setQuickKey(k => k + 1) }
  const title = view === 'Today' ? (selected === day() ? 'Today’s focus' : 'Daily focus') : view === 'List' ? data.lists.find(l => l.id === selectedList)?.name || 'List' : view
  const base = useMemo(() => data.tasks.filter(t => {
    if (view === 'Today') {
      if (tab === 'All tasks') return true
      if (tab === 'Overdue') return !!t.due && t.due.slice(0, 10) < day() && !t.completed
      if (tab === 'Upcoming') return t.due.slice(0, 10) > day()
      return t.due.slice(0, 10) === (tab === 'Today' ? day() : selected)
    }
    if (view === 'Inbox') return !t.listId && !t.completed
    if (view === 'List') return t.listId === selectedList
    if (view === 'Completed') return t.completed
    if (view === 'Upcoming') return !!t.due && t.due.slice(0, 10) > day() && !t.completed
    return !t.completed
  }), [data.tasks, view, selectedList, selected, tab])
  const tasks = base.filter(t => !tag || t.tagId === tag).sort((a, b) => {
    if (sort === 'Due date') return (a.due || '9999').localeCompare(b.due || '9999') || a.order - b.order
    if (sort === 'Priority') { const rank = { High: 0, Medium: 1, Low: 2 }; return rank[a.priority] - rank[b.priority] || a.order - b.order }
    return a.order - b.order
  })
  const done = base.filter(t => t.completed).length, pct = base.length ? Math.round(done / base.length * 100) : 0
  const reorder = (from: string, to: string) => {
    if (from === to) return
    const ids = tasks.map(t => t.id), fromIndex = ids.indexOf(from), toIndex = ids.indexOf(to)
    if (fromIndex < 0 || toIndex < 0) return
    ids.splice(fromIndex, 1); ids.splice(toIndex, 0, from)
    setSort('Manual')
    update(w => ({ ...w, tasks: w.tasks.map(t => ids.includes(t.id) ? { ...t, order: ids.indexOf(t.id) } : t) }))
  }
  return <div className="workspace-grid">
    <main className="focus-main">
      <div className={`focus-intro ${view === 'Today' ? 'today-intro' : ''}`}>
        <div className="page-heading"><div className="eyebrow">{dateLabel(view === 'Today' ? selected : day(), { weekday: 'long', month: 'long', day: 'numeric' })}</div>
          <h1>{title}</h1>
        </div>
        <div className="daily-progress"><strong>{String(done).padStart(2, '0')} / {String(base.length).padStart(2, '0')}</strong><span>completed</span><div className="progress-track"><span style={{ width: `${pct}%` }}/></div><b>{pct}%</b></div>
      </div>
      <QuickAdd key={`${view}-${selectedList}-${quickKey}`} defaultDate={view === 'Today' ? selected : view === 'Upcoming' ? shiftDay(day(), 1) : ''}/>
      <div className="list-toolbar">
        <div className="filter-tabs">{view === 'Today' ? ['All tasks', 'Overdue', 'Today', 'Upcoming'].map(t => <button className={tab === t ? 'active' : ''} key={t} onClick={() => { setTab(t); if (t === 'Today') setSelected(day()) }}>{t}</button>) : <span className="toolbar-label">Tasks</span>}</div>
        <div className="sort-tools"><label className="select-tool"><SlidersHorizontal size={14}/><span>{sort}</span><select aria-label="Sort tasks" value={sort} onChange={e => setSort(e.target.value)}><option value="Priority">Priority</option><option>Due date</option><option>Manual</option></select><ChevronDown size={12}/></label>
          <label className="select-tool"><Tag size={14}/><span>{data.tags.find(t => t.id === tag)?.name || 'All tags'}</span><select aria-label="Filter by tag" value={tag} onChange={e => setTag(e.target.value)}><option value="">All tags</option>{data.tags.map(t => <option value={t.id} key={t.id}>{t.name}</option>)}</select><ChevronDown size={12}/></label></div>
      </div>
      <div className="task-sections">
        {[false, true].map(completed => {
          const group = tasks.filter(t => t.completed === completed)
          return group.length > 0 && <section className="task-section" key={String(completed)}>
            <div className="section-title"><h2>{completed ? 'Completed' : 'Task list'}</h2><span>{group.length}</span></div>
            <div className="task-list">{group.map(t => <TaskRow key={t.id} task={t} onDropTask={reorder}/>)}</div>
          </section>
        })}
        {!tasks.length && <section className="task-section">
          <div className="section-title"><h2>Task list</h2><span>0</span></div>
          <div className="empty-state">
            <ListChecks size={24}/><strong>No tasks here yet</strong>
            <button className="empty-create" onClick={() => setDrawer('new')}>Create a task <kbd>C</kbd></button>
          </div>
        </section>}
      </div>
    </main>
    <UtilityRail selected={selected} onSelect={d => { if (view === 'Today') selectDate(d) }}/>
  </div>
}
