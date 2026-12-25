import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ChartColumn, Cpu, Download, FileJson, FlaskConical, Languages, LibraryBig, Menu, MessageSquare,
  PanelLeftClose, PanelLeftOpen, PanelRight, Plus, SquarePen, X,
} from 'lucide-react'
import '@fontsource-variable/manrope'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import { downloadUrl, exportCSV } from './data'
import type { Group, Metric, Report, Trial } from './data'
import { Training } from './Study'
import { LanguagePanel, type GuideTab } from './LanguagePanel'
import { Benchmark } from './Benchmark'
import { Translator, Examples } from './Translator'
import { useChat } from './useChat'
import './style.css'
import './workspace.css'

const pages = [
  { key: 'translator', title: 'Translator', icon: Languages },
  { key: 'benchmark', title: 'Benchmark', icon: ChartColumn },
  { key: 'training', title: 'Training', icon: FlaskConical },
] as const

// Old #language and #dictionary bookmarks now open the guide alongside the translator.
function readRoute() {
  const [key, section = key] = location.hash.slice(1).split('/')
  const page = pages.find(p=>p.key===key)?.key || 'translator'
  const guide: GuideTab | null = section==='language' ? 'grammar' : section==='dictionary' ? 'dictionary' : null
  return {page,guide}
}

const viewport = () => window.innerWidth<=860 ? 'small' : window.innerWidth<=1180 ? 'medium' : 'wide'

function App({d}: {d: Report}) {
  const [{page,guide}, setRoute] = useState(readRoute)
  const [size, setSize] = useState(viewport)
  const overlay = size==='small'
  const compact = overlay || (size==='medium' && !!guide)
  const [collapsed, setCollapsed] = useState(false)
  const [mobile, setMobile] = useState(false)
  const [examples, setExamples] = useState(false)
  const [group, setGroup] = useState<Group>('future')
  const [index, setIndex] = useState(0)
  const [metric, setMetric] = useState<Metric>('exact')
  const chat = useChat(d)
  const scroll = useRef<HTMLDivElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const inChat = page === 'translator'
  const title = pages.find(p => p.key === page)!.title
  const list = d.cases.filter(c => c.group === group)
  const busy = !!chat.pending

  useEffect(() => {
    function navigate() {
      setRoute(readRoute())
      setMobile(false)
      setExamples(false)
    }
    function resize() {
      const next = viewport()
      if (next!==size) {
        // A modal guide and an open navigation drawer must never compete for focus.
        setMobile(false)
        setSize(next)
      }
    }
    window.addEventListener('hashchange', navigate)
    window.addEventListener('resize', resize)
    return () => {
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('resize', resize)
    }
  }, [size])

  useEffect(() => {
    document.title = title + ' · Velari Lab'
    scroll.current?.scrollTo(0, 0)
  }, [title])

  function showGuide(tab: GuideTab) {
    const section = tab==='grammar' ? 'language' : 'dictionary'
    const url = '#' + (inChat ? '' : page+'/') + section
    // One Back press closes the whole guide, even after switching tabs.
    if (guide) history.replaceState(history.state,'',url)
    else history.pushState({openedGuide:true},'',url)
    setRoute({page,guide:tab})
  }
  function closeGuide() {
    if (history.state?.openedGuide) history.back()
    else {
      history.replaceState(null,'','#'+page)
      setRoute({page,guide:null})
    }
  }

  useEffect(()=>{
    if (!guide || overlay || mobile || examples) return
    function escape(e:KeyboardEvent) {
      if (e.key==='Escape' && !e.defaultPrevented) closeGuide()
    }
    document.addEventListener('keydown',escape)
    return ()=>document.removeEventListener('keydown',escape)
  },[page,guide,overlay,mobile,examples])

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
    if (!inChat) location.hash = overlay ? 'translator' : 'language'
    else if (overlay) closeGuide()
    chat.edit(english)
    chat.focus()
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
        <a className="report-link" href={downloadUrl} download="velari-report.json">
          <FileJson size={17}/>Download run data<Download size={15}/>
        </a>
        <div className="model-status">
          <span><Cpu size={19}/></span>
          <div><b>{d.model.split('/').pop()}</b><small><span className={'dot '+chat.mode}/>{status}</small></div>
        </div>
      </div>
    </aside>
    <main inert={mobile} className={inChat ? 'chat-page' : 'lab-page'}>
      <header className="topbar">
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
          </button> : <button className="button secondary-action" aria-label="Export CSV" title="Export CSV"
            onClick={()=>exportCSV(d)}><Download size={16}/><span>Export CSV</span></button>}
          <button className="button guide-toggle" aria-expanded={!!guide}
            aria-controls="language-panel" onClick={()=>guide ? closeGuide() : showGuide('dictionary')}>
            <PanelRight size={17}/>Language
          </button>
        </div>
      </header>
      {inChat ? <Translator d={d} chat={chat} showExample={showExample} browse={()=>setExamples(true)}
        showGuide={showGuide}/> :
        <div className="workspace-scroll" ref={scroll}>
          <div className="shell">
            {page==='benchmark' && <Benchmark d={d} group={group} chooseGroup={g=>{setGroup(g);setIndex(0)}}
              index={index} list={list} row={list[index]} chooseCase={setIndex} metric={metric} setMetric={setMetric}
              pending={busy} compare={()=>showExample(list[index], true)}/>}
            {page==='training' && <Training d={d}/>}
          </div>
        </div>}
    </main>
    {guide && <LanguagePanel d={d} tab={guide} select={showGuide} busy={busy} inert={mobile}
      overlay={overlay} close={closeGuide} onTry={trySentence}/>}
    {examples && <Examples d={d} onClose={()=>setExamples(false)} pick={row=>showExample(row)}/>}
  </div>
}

const root = createRoot(document.getElementById('root')!)
root.render(<main className="shell">Loading recorded translations…</main>)
fetch(downloadUrl).then(r=>{if(!r.ok) throw Error();return r.json()})
  .then(d=>root.render(<App d={d}/>))
  .catch(()=>root.render(<main className="shell"><p role="alert">Could not load the benchmark data. Rebuild the viewer with results/main.json.</p></main>))
