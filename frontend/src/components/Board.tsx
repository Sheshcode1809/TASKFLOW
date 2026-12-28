import { useState, type DragEvent } from 'react'
import { Plus, Search, SlidersHorizontal, Layers3, ArrowDownWideNarrow, CalendarDays, ListChecks, FileText, GripVertical } from 'lucide-react'
import { useStore } from '../store'
import { day, dueLabel, moveTask, totalSubs, type Task, uid, type Priority } from '../model'
import { PriorityPill, TagPill } from './FocusList'

export function Board() {
  const { data, update, setDrawer, setModal } = useStore()
  const [group, setGroup] = useState<'Status' | 'Priority' | 'List'>('Status')
  const [sort, setSort] = useState('Manual')
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  const [over, setOver] = useState('')
  const filterLabels: Record<string, string> = { All: 'All tasks', Today: 'Due today', High: 'High priority', Open: 'Open only' }
  const columns = group === 'Status' ? data.columns : group === 'Priority' ?
    ['High', 'Medium', 'Low'].map(x => ({ id: x, name: x })) :
    [{ id: '', name: 'Inbox' }, ...data.lists]
  const getGroup = (t: Task) => group === 'Status' ? t.status : group === 'Priority' ? t.priority : t.listId
  const drop = (e: DragEvent, column: string, before?: string) => {
    e.preventDefault(); e.stopPropagation(); setOver('')
    const id = e.dataTransfer.getData('task/id')
    if (!id || id === before) return
    update(w => {
      let next = group === 'Status' ? moveTask(w, id, column) : w
      if (group === 'Priority') next = { ...next, tasks: next.tasks.map(t => t.id === id ? { ...t, priority: column as Priority } : t) }
      if (group === 'List') next = { ...next, tasks: next.tasks.map(t => t.id === id ? { ...t, listId: column } : t) }
      const ids = next.tasks.filter(t => getGroup(t) === column && t.id !== id).sort((a, b) => a.order - b.order).map(t => t.id)
      const index = before ? ids.indexOf(before) : -1
      ids.splice(index < 0 ? ids.length : index, 0, id)
      return { ...next, tasks: next.tasks.map(t => ids.includes(t.id) ? { ...t, order: ids.indexOf(t.id) } : t) }
    })
    setSort('Manual')
  }
  const add = (column: string) => {
    const patch = group === 'Status' ? { status: column } : group === 'Priority' ? { priority: column } : { listId: column }
    sessionStorage.setItem('taskflow-new-patch', JSON.stringify(patch)); setDrawer('new')
  }
  return <main className="wide-workspace">
    <div className="page-heading"><div className="eyebrow">Workspace</div><h1>Workflow board</h1></div>
    <div className="board-toolbar">
      <label className="board-search"><Search size={16}/><input placeholder="Search board..." aria-label="Search board" value={search} onChange={e => setSearch(e.target.value)}/></label>
      <div className="board-tools">
        <label className="select-tool"><SlidersHorizontal size={15}/><span>{filterLabels[filter]}</span><select aria-label="Filter board" value={filter} onChange={e => setFilter(e.target.value)}><option value="All">All tasks</option><option value="Today">Due today</option><option value="High">High priority</option><option value="Open">Open only</option></select></label>
        <label className="select-tool"><ArrowDownWideNarrow size={15}/><span>{sort}</span><select aria-label="Sort board" value={sort} onChange={e => setSort(e.target.value)}><option>Manual</option><option>Due date</option><option>Title</option></select></label>
        <label className="select-tool"><Layers3 size={15}/><span>{group}</span><select aria-label="Group board" value={group} onChange={e => setGroup(e.target.value as typeof group)}><option>Status</option><option>Priority</option><option>List</option></select></label>
        <button className="secondary-button" onClick={() => setModal('column')}><Plus size={16}/> Column</button>
      </div>
    </div>
    <div className="board-columns">
      {columns.map((column, index) => {
        const tasks = data.tasks.filter(t => getGroup(t) === column.id && t.title.toLowerCase().includes(search.toLowerCase())
          && (filter === 'All' || (filter === 'Today' && t.due.slice(0, 10) === day()) || (filter === 'High' && t.priority === 'High') || (filter === 'Open' && !t.completed)))
          .sort((a, b) => sort === 'Title' ? a.title.localeCompare(b.title) : sort === 'Due date' ? (a.due || '9999').localeCompare(b.due || '9999') : a.order - b.order)
        return <section className={`board-column ${over === column.id ? 'column-over' : ''}`} key={column.id || 'inbox'}
          onDragOver={e => { e.preventDefault(); setOver(column.id) }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver('') }} onDrop={e => drop(e, column.id)}>
          <div className="column-heading"><span className="column-index">{String(index + 1).padStart(2, '0')}</span><h2>{column.name}</h2><span className="column-count">{String(tasks.length).padStart(2, '0')}</span><button className="icon-button small" aria-label={`Add card to ${column.name}`} onClick={() => add(column.id)}><Plus size={17}/></button></div>
          <div className="board-cards">{tasks.map(t => {
            const [done, total] = totalSubs(t.subtasks)
            return <article className="board-card" key={t.id} draggable onDragStart={e => { e.dataTransfer.setData('task/id', t.id); e.dataTransfer.effectAllowed = 'move' }}
              onDragEnd={() => setOver('')} onDrop={e => drop(e, column.id, t.id)}>
              <div className="card-pills"><PriorityPill priority={t.priority}/><TagPill id={t.tagId}/><GripVertical size={14} className="card-grip"/></div>
              <button className={`board-title ${t.completed ? 'done-text' : ''}`} onClick={() => setDrawer(t.id)}>{t.title}</button>
              <div className="board-card-meta"><span><CalendarDays size={14}/>{dueLabel(t.due)}</span>{total > 0 && <span><ListChecks size={14}/>{done}/{total}</span>}{t.notes && <FileText size={14}/>}</div>
            </article>
          })}</div>
          <button className="add-card" onClick={() => add(column.id)}><Plus size={16}/> Add card</button>
        </section>
      })}
    </div>
  </main>
}
