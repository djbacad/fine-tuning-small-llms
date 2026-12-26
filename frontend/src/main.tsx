import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ChartColumn, ClipboardCheck, Cpu, Download, FileJson, FlaskConical, Info, Languages, LibraryBig, Menu, MessageSquare,
  PanelLeftClose, PanelLeftOpen, PanelRight, Plus, SquarePen, X,
} from 'lucide-react'
import '@fontsource-variable/manrope'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import { downloadUrl, exportCSV, loadReports, modelName } from './data'
import type { Group, Metric, Model, Reports, Trial } from './data'
import { ModelPicker } from './ModelPicker'
import { epochUrl, exportEpochCSV, loadStudies, type Studies } from './epochData'
import { Training } from './Study'
import { LanguagePanel, type GuideTab } from './LanguagePanel'
import { Benchmark } from './Benchmark'
import { Results, exportResultsCSV } from './Results'
import { About } from './About'
import { Translator, Examples } from './Translator'
import { useChat } from './useChat'
import './style.css'
import './workspace.css'

const pages = [
  { key: 'translator', title: 'Translator', icon: Languages },
  { key: 'benchmark', title: 'Benchmark', icon: ChartColumn },
  { key: 'training', title: 'Training', icon: FlaskConical },
  { key: 'results', title: 'Results & Conclusion', icon: ClipboardCheck },
  { key: 'about', title: 'About', icon: Info },
] as const

// Old #language and #dictionary bookmarks open the guide from the translator.
function readRoute() {
  const parts = location.hash.slice(1).split('/')
  const key = parts[0], section = parts.at(-1)
  const page = pages.find(p=>p.key===key)?.key || 'translator'
  const guide: GuideTab | null = section==='language' ? 'grammar' : section==='dictionary' ? 'dictionary' : null
  return {page,guide,baseline:page==='training' && parts[1]==='benchmark'}
}

const narrowScreen = window.matchMedia('(max-width:860px)')

function App({reports}: {reports: Reports}) {
  const [{page,guide,baseline}, setRoute] = useState(readRoute)
  const path = baseline ? 'training/benchmark' : page
  const epochView = page==='training' && !baseline
  const [studies,setStudies] = useState<Studies | null | undefined>()
  const [compact, setCompact] = useState(narrowScreen.matches)
  const [collapsed, setCollapsed] = useState(false)
  const [mobile, setMobile] = useState(false)
  const [examples, setExamples] = useState(false)
  const [group, setGroup] = useState<Group>('future')
  const [index, setIndex] = useState(0)
  const [metric, setMetric] = useState<Metric>('exact')
  const chat = useChat(reports)
  const d = reports[chat.model]
  const scroll = useRef<HTMLDivElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const inChat = page === 'translator'
  const title = pages.find(p => p.key === page)!.title
  const list = d.cases.filter(c => c.group === group)
  const busy = chat.busy

  useEffect(()=>{
    if(!epochView || studies!==undefined) return
    let active = true
    loadStudies(reports).then(data=>{if(active) setStudies(data)})
      .catch(()=>{if(active) setStudies(null)})
    return ()=>{active=false}
  },[epochView,reports,studies])

  useEffect(() => {
    function navigate() {
      setRoute(readRoute())
      setMobile(false)
      setExamples(false)
    }
    function resize(e: MediaQueryListEvent) {
      setMobile(false)
      setCompact(e.matches)
    }
    window.addEventListener('hashchange', navigate)
    narrowScreen.addEventListener('change', resize)
    return () => {
      window.removeEventListener('hashchange', navigate)
      narrowScreen.removeEventListener('change', resize)
    }
  }, [])

  useEffect(() => {
    document.title = title + ' · Velari Lab'
    scroll.current?.scrollTo(0, 0)
  }, [title,path])

  function showGuide(tab: GuideTab) {
    const section = tab==='grammar' ? 'language' : 'dictionary'
    const url = '#' + (inChat ? '' : path+'/') + section
    // One Back press closes the whole guide, even after switching tabs.
    if (guide) history.replaceState(history.state,'',url)
    else history.pushState({openedGuide:true},'',url)
    setRoute({page,guide:tab,baseline})
  }
  function closeGuide() {
    if (history.state?.openedGuide) history.back()
    else {
      history.replaceState(null,'','#'+path)
      setRoute({page,guide:null,baseline})
    }
  }

  useEffect(()=>{
    if (!guide || compact || examples) return
    function escape(e:KeyboardEvent) {
      if (e.key==='Escape' && !e.defaultPrevented) closeGuide()
    }
    document.addEventListener('keydown',escape)
    return ()=>document.removeEventListener('keydown',escape)
  },[page,guide,compact,examples])

  function closeMenu() {
    setMobile(false)
    if (mobile) requestAnimationFrame(() => menuButton.current?.focus())
  }
  useEffect(() => {
    if (!mobile) return
    closeButton.current?.focus()
    function escape(e: KeyboardEvent) { if (e.key === 'Escape') closeMenu() }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [mobile])

  function goToChat() {
    setExamples(false)
    setMobile(false)
    if (!inChat) location.hash = 'translator'
  }
  function openThread(id?: string) {
    goToChat()
    chat.open(id)
  }
  function showExample(row: Trial, compare = false) {
    goToChat()
    chat.add(row, 'saved', compare)
  }
  function trySentence(english: string) {
    if (!inChat) location.hash = 'translator'
    else closeGuide()
    chat.edit(english)
    chat.focus()
  }
  function inspectResult(model:Model, group:Group, index=0) {
    chat.setModel(model)
    setGroup(group)
    setIndex(index)
    setMetric('exact')
    location.hash = 'benchmark'
  }
  function exportPage() {
    if (page==='results') exportResultsCSV(reports)
    else if (epochView && studies) exportEpochCSV(studies)
    else exportCSV(reports)
  }
  const status = chat.mode === 'checking' ? 'Connecting…' : chat.mode === 'live' ? 'Live translations' : 'Saved results'

  return <div className={`workspace${compact ? ' compact-nav' : collapsed ? ' collapsed' : ''}${mobile ? ' mobile-open' : ''}`}>
    {mobile && <div className="backdrop" onClick={closeMenu} aria-hidden="true"/>}
    <aside id="sidebar" className="sidebar" aria-label="Workspace">
      <div className="side-brand">
        <a href="#translator" onClick={()=>setMobile(false)}><img src="./mark.svg" alt="" width={32}/>Velari Lab</a>
        <button ref={closeButton} className="icon-btn" aria-label={mobile?'Close navigation':'Collapse sidebar'}
          onClick={()=>mobile ? closeMenu() : setCollapsed(true)}>
          {mobile ? <X size={18}/> : <PanelLeftClose size={17}/>}
        </button>
      </div>
      <button className="new-chat" disabled={busy} onClick={()=>openThread()}>
        <SquarePen size={17}/>New chat<Plus size={15}/>
      </button>
      <div className="nav-caption">Workspace</div>
      <nav aria-label="Main">
        {pages.map(({key,title,icon:Icon})=><a href={'#'+key} key={key} aria-current={page===key?'page':undefined}
          onClick={()=>setMobile(false)}><Icon size={18}/>{title}</a>)}
      </nav>
      <div className="nav-caption">Recent chats</div>
      <div className="history">
        {!chat.chats.length && <small>No chats yet</small>}
        {chat.chats.map(c=>{
          const name = c.turns[0].row.english
          return <div key={c.id} className={inChat && chat.active===c.id ? 'chosen' : ''}>
            <button disabled={busy} title={name} onClick={()=>openThread(c.id)}>
              <MessageSquare size={15}/><span>{name}</span>
            </button>
            <button disabled={busy} className="icon-btn" aria-label={'Remove chat '+name} onClick={()=>chat.remove(c.id)}>
              <X size={14}/>
            </button>
          </div>
        })}
      </div>
      <div className="side-bottom">
        <a className="report-link" href={epochView ? epochUrl(chat.model) : downloadUrl(chat.model)}
          download={`velari-${epochView?'epochs-':''}${chat.model}.json`}>
          <FileJson size={17}/>{epochView?'Download epoch data':'Download run data'}<Download size={15}/>
        </a>
        <div className="model-status">
          <span><Cpu size={19}/></span>
          <div><b>{modelName(chat.model)}</b><small><span className={'dot '+chat.mode}/>{status}</small></div>
        </div>
      </div>
    </aside>
    <main inert={mobile} className={inChat ? 'chat-page' : 'lab-page'}>
      <header className={page==='results'?'topbar results-topbar':'topbar'}>
        <div>
          <button ref={menuButton} className="icon-btn mobile-toggle" aria-label="Open navigation"
            aria-controls="sidebar" aria-expanded={mobile} onClick={()=>setMobile(true)}><Menu size={20}/></button>
          {collapsed && !compact && <button className="icon-btn desktop-toggle" aria-label="Expand sidebar"
            onClick={()=>setCollapsed(false)}><PanelLeftOpen size={18}/></button>}
          <span>{title}</span>
        </div>
        <div className="top-actions">
          {inChat ? <button className="button secondary-action" disabled={busy} aria-label="Browse examples"
            title="Browse examples" onClick={()=>setExamples(true)}>
            <LibraryBig size={16}/><span>Browse examples</span>
          </button> : page!=='about' && <button className="button secondary-action" aria-label="Export CSV" title="Export CSV"
            disabled={epochView && !studies}
            onClick={exportPage}>
            <Download size={16}/><span>Export CSV</span></button>}
          <button className="button guide-toggle" aria-expanded={!!guide} aria-label="Language"
            aria-controls="language-panel" onClick={()=>guide ? closeGuide() : showGuide('dictionary')}>
            <PanelRight size={17}/><span>Language</span>
          </button>
        </div>
      </header>
      {inChat ? <Translator d={d} chat={chat} showExample={showExample} browse={()=>setExamples(true)}
        showGuide={showGuide}/> :
        <div className="workspace-scroll" ref={scroll}>
          <div className="shell">
            {page==='benchmark' && <Benchmark d={d} reports={reports} picker={<ModelPicker {...chat} label="Model"/>}
              group={group} chooseGroup={g=>{setGroup(g);setIndex(0)}}
              index={index} list={list} row={list[index]} chooseCase={setIndex} metric={metric} setMetric={setMetric}
              pending={busy} compare={()=>showExample(list[index], true)}/>}
            {page==='training' && <Training d={d} reports={reports} baseline={baseline}
              studies={studies} picker={<ModelPicker {...chat}/>}/>}
            {page==='results' && <Results reports={reports} d={d}
              picker={<ModelPicker {...chat}/>} inspect={inspectResult} pending={busy}/>}
            {page==='about' && <About reports={reports} showGuide={showGuide}
              inspect={g=>inspectResult(chat.model,g)} pending={busy}/>}
          </div>
        </div>}
    </main>
    {guide && <LanguagePanel d={d} tab={guide} select={showGuide} busy={busy}
      modal={compact} close={closeGuide} onTry={trySentence}/>}
    {examples && <Examples d={d} onClose={()=>setExamples(false)} pick={row=>showExample(row)}/>}
  </div>
}

const root = createRoot(document.getElementById('root')!)
root.render(<main className="shell">Loading recorded translations…</main>)
loadReports().then(reports=>root.render(<App reports={reports}/>))
  .catch(()=>root.render(<main className="shell"><p role="alert">Could not load matching benchmark data. Rebuild the viewer with all three model reports.</p></main>))
