import { useEffect, useRef, useState } from 'react'
import { Inbox, Sun, Columns3, CalendarDays, CalendarClock, Layers3, CheckCircle2, Plus, Search, Command, PanelLeft, Download, MoreHorizontal, X, Flame, Check, ArrowRight, Folder, Play } from 'lucide-react'
import { useStore } from '../store'
import { coins, day, xpTotal, tone, type View } from '../model'

const nav = [
  ['Inbox', Inbox], ['Today', Sun], ['Board', Columns3], ['Planner', CalendarDays],
  ['Upcoming', CalendarClock], ['Anytime', Layers3], ['Completed', CheckCircle2],
] as const

export function Shell({ children }: { children: React.ReactNode }) {
  const { data, view, setView, openList, selectedList, setDrawer, setModal, timer, connection, drawer, modal } = useStore()
  const [mobile, setMobile] = useState(false)
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const xp = xpTotal(data), level = Math.floor(xp / 200) + 1
  const days = new Set(data.ledger.filter(e => e.xp > 0).map(e => e.date))
  let streak = 0
  const cursor = new Date(day() + 'T12:00:00')
  if (!days.has(day(cursor))) cursor.setDate(cursor.getDate() - 1)
  while (days.has(day(cursor))) { streak++; cursor.setDate(cursor.getDate() - 1) }
  const navigate = (v: View) => { setView(v); setMobile(false); setQuery(''); setSearchOpen(false) }
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setSearchOpen(false); setMobile(false) }
      if (drawer || modal) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setModal('command'); return }
      const target = e.target as HTMLElement | null
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || target?.closest('input, textarea, select, [contenteditable="true"]')) return
      if (e.key.toLowerCase() === 'c') { e.preventDefault(); setDrawer('new') }
      if (e.key === '1' || e.key === '2' || e.key === '3') {
        e.preventDefault(); setView(e.key === '1' ? 'Today' : e.key === '2' ? 'Board' : 'Planner')
        setMobile(false); setSearchOpen(false)
      }
      if (e.code === 'Space' && !target?.closest('button, a')) { e.preventDefault(); timer.toggle() }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [setModal, setDrawer, setView, drawer, modal, timer])
  const results = query.trim() ? data.tasks.filter(t => `${t.title} ${t.notes}`.toLowerCase().includes(query.toLowerCase())).slice(0, 7) : []
  const currentView = view === 'Board' ? 'Board' : view === 'Planner' ? 'Planner' : 'List'
  return <div className="app-shell">
    {mobile && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setMobile(false)} />}
    <aside className={`sidebar ${mobile ? 'sidebar-open' : ''}`}>
      <div className="brand"><span className="brand-mark"><Check size={19}/></span><span>Taskflow</span><span className="brand-personal">Personal</span></div>
      <button className="new-task" aria-keyshortcuts="C" onClick={() => { setDrawer('new'); setMobile(false) }}><Plus size={17}/> New task <kbd>C</kbd></button>
      <div className="side-label">WORKSPACE</div>
      <nav className="side-nav" aria-label="Workspace views">
        {nav.map(([name, Icon]) => <button key={name} aria-current={view === name ? 'page' : undefined} className={`nav-item ${view === name ? 'active' : ''}`} onClick={() => navigate(name)}>
          <Icon size={18}/><span>{name}</span>
          {name === 'Inbox' && <span className="nav-count">{data.tasks.filter(t => !t.listId && !t.completed).length}</span>}
        </button>)}
      </nav>
      <div className="side-label lists-label"><span>MY LISTS</span><button title="Manage lists" aria-label="Manage lists" onClick={() => setModal('lists')}><Plus size={17}/></button></div>
      <nav className="side-nav list-nav" aria-label="Custom lists">
        {data.lists.map(l => <button key={l.id} className={`nav-item ${view === 'List' && selectedList === l.id ? 'active' : ''}`} onClick={() => { openList(l.id); setMobile(false) }}>
          <span className={`list-dot ${tone(l.color)}`}/><span>{l.name}</span>
        </button>)}
        <button className="manage-link" onClick={() => setModal('lists')}><MoreHorizontal size={17}/> Manage lists</button>
      </nav>
      <div className="profile">
        <div className="profile-top"><div className="avatar">M</div><div><strong>My workspace</strong><small>Personal account</small></div></div>
        <div className="level-line"><span>Level <b>{level}</b></span><span>{xp % 200} / 200 XP</span></div>
        <div className="progress-track"><span style={{ width: `${xp % 200 / 2}%` }}/></div>
        <div className="profile-bottom"><span className="streak-badge"><Flame size={14}/> <b>{streak}</b> day streak</span><span title={connection} className="connection-dot"/></div>
      </div>
    </aside>
    <div className="main-shell">
      <header className="topbar">
        <button className="mobile-menu icon-button" aria-label="Open navigation" onClick={() => setMobile(true)}><PanelLeft size={21}/></button>
        <nav className="view-switch" aria-label="Quick view switcher">
          {([['List', 'Today'], ['Board', 'Board'], ['Planner', 'Planner']] as const).map(([label, target], i) =>
            <button key={label} aria-current={currentView === label ? 'page' : undefined} aria-keyshortcuts={String(i + 1)}
              className={currentView === label ? 'selected' : ''} onClick={() => navigate(target)}>{label}</button>)}
        </nav>
        <div className="global-search" onClick={e => { if (!(e.target as HTMLElement).closest('button')) searchRef.current?.focus() }}>
          <Search size={18}/><input ref={searchRef} value={query} placeholder="Search tasks and notes..." aria-label="Search tasks and notes"
            onFocus={() => setSearchOpen(true)} onChange={e => { setQuery(e.target.value); setSearchOpen(true) }}
            onKeyDown={e => { if (e.key === 'Enter' && results[0]) { setDrawer(results[0].id); setQuery(''); setSearchOpen(false); searchRef.current?.blur() } }}/>
          {query ? <button aria-label="Clear search" onClick={() => setQuery('')}><X size={15}/></button> :
            <button className="shortcut" title="Open command palette" onClick={() => setModal('command')}><kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</kbd></button>}
          {searchOpen && query && <><button className="search-dismiss" aria-label="Close search results" onClick={() => setSearchOpen(false)}/>
            <div className="search-results">{results.length ? results.map(t => <button key={t.id} onClick={() => { setDrawer(t.id); setQuery(''); setSearchOpen(false) }}><Search size={15}/><span>{t.title}</span><ArrowRight size={14}/></button>) : <p>No matching tasks</p>}</div></>}
        </div>
        <div className="top-actions">
          <button className="backup-button" onClick={() => setModal('backup')}><Download size={17}/><span>Backup</span></button>
        </div>
      </header>
      {children}
    </div>
  </div>
}

export function CommandPalette() {
  const { data, setView, setDrawer, setModal, timer, openList } = useStore()
  const [query, setQuery] = useState('')
  const actions = [
    ...nav.map(([name, Icon]) => ({ label: `Go to ${name}`, Icon, run: () => setView(name) })),
    { label: 'Create a task', Icon: Plus, run: () => setDrawer('new') },
    { label: 'Start focus timer', Icon: Play, run: timer.start },
    { label: 'Export or import backup', Icon: Download, run: () => setModal('backup') },
    ...data.lists.map(l => ({ label: `Open ${l.name}`, Icon: Folder, run: () => openList(l.id) })),
  ].filter(a => a.label.toLowerCase().includes(query.toLowerCase()))
  const tasks = query ? data.tasks.filter(t => `${t.title} ${t.notes}`.toLowerCase().includes(query.toLowerCase())).slice(0, 6) : []
  const run = (fn: () => void) => { setModal(null); fn() }
  return <div className="command-content">
    <div className="command-input"><Search size={20}/><input autoFocus placeholder="Type a command or search tasks..." value={query} onChange={e => setQuery(e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter') { if (actions[0]) run(actions[0].run); else if (tasks[0]) run(() => setDrawer(tasks[0].id)) } }}/><kbd>Esc</kbd></div>
    <div className="command-list"><div className="side-label"><Command size={13}/> COMMANDS</div>
      {actions.map(({ label, Icon, run: action }) => <button key={label} onClick={() => run(action)}><Icon size={17}/>{label}<ArrowRight size={15}/></button>)}
      {!!tasks.length && <div className="side-label">TASKS</div>}
      {tasks.map(t => <button key={t.id} onClick={() => run(() => setDrawer(t.id))}><CheckCircle2 size={17}/>{t.title}<ArrowRight size={15}/></button>)}
      {!actions.length && !tasks.length && <p>No results found.</p>}
    </div>
  </div>
}

export function WorkspaceFooter() {
  const { data } = useStore()
  return <span>{coins(data)} coins</span>
}
