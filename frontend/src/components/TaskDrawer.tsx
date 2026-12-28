import { useEffect, useState, type FormEvent } from 'react'
import { X, Check, Plus, Trash2, FileText, ListChecks, CornerDownRight, Flag } from 'lucide-react'
import { useStore } from '../store'
import { newTask, uid, moveTask, addSub, removeSub, setSub, type Task, type Subtask, type Priority, type Recurrence } from '../model'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

function heuristic(title: string): string[] {
  return [`Define the outcome for “${title}”`, 'Gather the information and resources needed', 'Complete the main work', 'Review the result and note next steps']
}
export function TaskDrawer() {
  const { drawer, setDrawer, data, update, toast } = useStore()
  const [draft, setDraft] = useState<Task>(() => {
    const existing = data.tasks.find(t => t.id === drawer)
    if (existing) return structuredClone(existing)
    let patch: Partial<Task> = {}
    try {
      const raw = sessionStorage.getItem('taskflow-new-patch')
      if (raw) { patch = JSON.parse(raw); sessionStorage.removeItem('taskflow-new-patch') }
    } catch { /* use defaults */ }
    return newTask('', { listId: '', ...patch })
  })
  const [preview, setPreview] = useState(false)
  const [subTitle, setSubTitle] = useState('')
  const [parent, setParent] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const existing = data.tasks.some(t => t.id === draft.id)
  const patch = (p: Partial<Task>) => setDraft(d => ({ ...d, ...p }))
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(null) }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  }, [setDrawer])
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!draft.title.trim()) return
    update(w => {
      const original = w.tasks.find(t => t.id === draft.id)
      const desired = draft.status
      const saved = { ...draft, title: draft.title.trim(), status: original?.status || 'To Do', completed: original?.completed || false }
      const next = { ...w, tasks: original ? w.tasks.map(t => t.id === saved.id ? saved : t) : [...w.tasks, saved] }
      return moveTask(next, saved.id, desired)
    })
    toast(existing ? 'Task updated' : 'Task created'); setDrawer(null)
  }
  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!subTitle.trim()) return
    patch({ subtasks: addSub(draft.subtasks, parent, { id: uid(), title: subTitle.trim(), completed: false, children: [] }) })
    setSubTitle(''); setParent('')
  }
  const split = async () => {
    if (!draft.title.trim()) { toast('Enter a task title first'); return }
    setBusy(true)
    let items = heuristic(draft.title)
    try {
      const r = await fetch((import.meta.env.VITE_API_BASE || '/api') + '/tasks/breakdown', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ goal: draft.title }),
        signal: AbortSignal.timeout(12000),
      })
      if (r.ok) { const result = await r.json(); if (Array.isArray(result.subtasks) && result.subtasks.every((s: unknown) => typeof s === 'string')) items = result.subtasks }
    } catch { /* local heuristic remains available */ }
    setDraft(d => ({ ...d, subtasks: [...d.subtasks, ...items.map(title => ({ id: uid(), title, completed: false, children: [] }))] }))
    setBusy(false); toast('Subtasks generated')
  }
  const renderSubs = (subs: Subtask[], depth = 0): React.ReactNode => subs.map(s => <div className="drawer-subtree" key={s.id} style={{ marginLeft: depth * 16 }}>
    <div className="drawer-sub"><input type="checkbox" checked={s.completed} aria-label={s.title} onChange={e => patch({ subtasks: setSub(draft.subtasks, s.id, e.target.checked) })}/>
      <input className="sub-edit" value={s.title} aria-label="Subtask title" onChange={e => {
        const rename = (items: Subtask[]): Subtask[] => items.map(x => x.id === s.id ? { ...x, title: e.target.value } : { ...x, children: rename(x.children) })
        patch({ subtasks: rename(draft.subtasks) })
      }}/>
      <button type="button" className="icon-button small" title="Add nested subtask" aria-label="Add nested subtask" onClick={() => setParent(s.id)}><CornerDownRight size={15}/></button>
      <button type="button" className="icon-button small" aria-label="Delete subtask" onClick={() => patch({ subtasks: removeSub(draft.subtasks, s.id) })}><Trash2 size={14}/></button>
    </div>{renderSubs(s.children, depth + 1)}
  </div>)
  return <div className="overlay drawer-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setDrawer(null) }}>
    <aside className="drawer" role="dialog" aria-modal="true" aria-label={existing ? 'Edit task' : 'New task'}>
      <div className="drawer-heading"><div><span className="eyebrow"><Flag size={14}/> TASK DETAILS</span><h2>{existing ? 'Edit task' : 'New task'}</h2></div><button className="icon-button" aria-label="Close task" onClick={() => setDrawer(null)}><X size={20}/></button></div>
      <form id="task-form" className="drawer-content" onSubmit={save}>
        <label className="field">Task name<input autoFocus required placeholder="What needs to get done?" value={draft.title} onChange={e => patch({ title: e.target.value })}/></label>
        <div className="field-grid">
          <label className="field">Status<select value={draft.status} onChange={e => patch({ status: e.target.value })}>{data.columns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="field">Priority<select value={draft.priority} onChange={e => patch({ priority: e.target.value as Priority })}>{['High', 'Medium', 'Low'].map(p => <option key={p}>{p}</option>)}</select></label>
          <label className="field">List<select value={draft.listId} onChange={e => patch({ listId: e.target.value })}><option value="">Inbox</option>{data.lists.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
          <label className="field">Tag<select value={draft.tagId} onChange={e => patch({ tagId: e.target.value })}><option value="">No tag</option>{data.tags.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          <label className="field">Due date<input type="date" value={draft.due.slice(0, 10)} onChange={e => patch({ due: e.target.value + (e.target.value && draft.due.length > 10 ? draft.due.slice(10) : '') })}/></label>
          <label className="field">Due time<input type="time" value={draft.due.slice(11, 16)} onChange={e => patch({ due: draft.due.slice(0, 10) + (e.target.value && draft.due ? 'T' + e.target.value : '') })}/></label>
          <label className="field">Repeat<select value={draft.recurrence} onChange={e => patch({ recurrence: e.target.value as Recurrence })}>{['none', 'daily', 'weekly', 'monthly'].map(x => <option key={x} value={x}>{x[0].toUpperCase() + x.slice(1)}</option>)}</select></label>
          <label className="field">XP reward<input type="number" min="0" max="10000" value={draft.xp} onChange={e => patch({ xp: Math.max(0, Number(e.target.value)) })}/></label>
        </div>
        <div className="drawer-section"><div className="panel-heading"><h3><ListChecks size={17}/> Subtasks</h3><button type="button" className="ai-button" disabled={busy} onClick={split}>{busy ? 'Splitting…' : 'Split with AI'}</button></div>
          {renderSubs(draft.subtasks)}
          <div className="sub-add"><input placeholder={parent ? 'Add nested subtask…' : 'Add a subtask…'} value={subTitle} onChange={e => setSubTitle(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(e) } }}/>
            <button type="button" aria-label="Add subtask" onClick={e => add(e)}><Plus size={17}/></button></div>
          {parent && <button type="button" className="text-button" onClick={() => setParent('')}>Cancel nesting</button>}
        </div>
        <div className="drawer-section"><div className="panel-heading"><h3><FileText size={17}/> Markdown notes</h3>
          <div className="timer-mode"><button type="button" className={!preview ? 'selected' : ''} onClick={() => setPreview(false)}>Edit</button><button type="button" className={preview ? 'selected' : ''} onClick={() => setPreview(true)}>Preview</button></div></div>
          {preview ? <div className="markdown-preview"><ReactMarkdown remarkPlugins={[remarkGfm]}>{draft.notes || 'No notes yet.'}</ReactMarkdown></div> :
            <textarea rows={5} placeholder="Add notes using Markdown…" value={draft.notes} onChange={e => patch({ notes: e.target.value })}/>}
        </div>
      </form>
      <div className="drawer-footer">
        {existing && <button className="delete-button" onClick={() => {
          if (!confirmDelete) { setConfirmDelete(true); return }
          update(w => ({ ...w, tasks: w.tasks.filter(t => t.id !== draft.id), timeBlocks: w.timeBlocks.map(b => b.taskId === draft.id ? { ...b, taskId: '' } : b) }))
          toast('Task deleted'); setDrawer(null)
        }}><Trash2 size={16}/>{confirmDelete ? 'Confirm delete' : 'Delete'}</button>}
        <button className="primary-button" type="submit" form="task-form"><Check size={16}/> Save task</button>
      </div>
    </aside>
  </div>
}
