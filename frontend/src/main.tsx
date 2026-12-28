import React from 'react'
import { createRoot } from 'react-dom/client'
import { StoreProvider, useStore } from './store'
import { Shell } from './components/Shell'
import { FocusList } from './components/FocusList'
import { Board } from './components/Board'
import { Planner } from './components/Planner'
import { TaskDrawer } from './components/TaskDrawer'
import { Dialogs } from './components/Dialogs'
import { CheckCircle2 } from 'lucide-react'
import '@fontsource/instrument-serif/latin-400.css'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/jetbrains-mono/latin-400.css'
import '@fontsource/jetbrains-mono/latin-500.css'
import './styles.css'

function App() {
  const { view, drawer, notice } = useStore()
  return <>
    <Shell>{view === 'Board' ? <Board/> : view === 'Planner' ? <Planner/> : <FocusList key={view}/>}</Shell>
    {drawer && <TaskDrawer key={drawer}/>}
    <Dialogs/>
    {notice && <div className="toast" role="status"><CheckCircle2 size={17}/>{notice}</div>}
  </>
}
createRoot(document.getElementById('root')!).render(<StoreProvider><App/></StoreProvider>)
