import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowUpLeft, BookOpen, ChevronDown, Search, X } from 'lucide-react'
import type { Report } from './data'
import './language.css'

const rules = [
  ['Word order','Subject → object → verb. Omit articles.','I drink water.','Ka nali veku'],
  ['Future','Add -ul to the verb.','We will drink water.','Mir nali vekuul'],
  ['Past','Add -ek to the verb.','I saw honey.','Ka heli taviek'],
  ['Plural','Add -in to count nouns.','I see the drums.','Ka bekoin tavi'],
  ['Negation','Add na- before the verb.','You do not buy the pen.','Tu karo nanora'],
  ['Question','Finish with a separate ve?','Do I drink tea?','Ka siru veku ve?'],
]

export type GuideTab = 'dictionary' | 'grammar'

type Props = {
  d: Report
  tab: GuideTab
  select: (tab: GuideTab) => void
  onTry: (english: string) => void
  close: () => void
  modal: boolean
  busy: boolean
}

const types = ['All words', 'Subjects', 'Verbs', 'Nouns', 'New nouns']

function Dictionary({d}: {d:Report}) {
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState(types[0])
  const list = useRef<HTMLDivElement>(null)
  const query = search.trim().toLowerCase()
  const {subjects,verbs,new:heldOut} = d.word_types
  const words = d.lexicon.map(([english,root],i)=>({
    english, root, type: types[i<subjects?1:i<subjects+verbs?2:i<d.lexicon.length-heldOut?3:4],
  })).filter(item=>(kind===types[0] || item.type===kind) &&
    (item.english+' '+item.root).toLowerCase().includes(query))

  useLayoutEffect(()=>{list.current?.scrollTo(0,0)},[kind,query])

  return <div className="dict">
    <div className="dict-tools">
      <label className="search"><Search size={16}/>
        <input type="search" aria-label="Search words" placeholder="Search either language"
          value={search} onChange={e=>setSearch(e.target.value)}/>
      </label>
      <label className="select">
        <select aria-label="Word category" value={kind} onChange={e=>setKind(e.target.value)}>
          {types.map(t=><option key={t}>{t}</option>)}
        </select><ChevronDown size={15}/>
      </label>
    </div>
    <div className="dict-columns"><span>English</span><span>Velari</span></div>
    <div className="guide-scroll" ref={list} tabIndex={0} role="region" aria-label="Dictionary entries">
      <div className="words">
        {words.map(({english,root,type})=><div key={english} title={type}>
          <span>{english.replace('/',' / ')}</span><code>{root}</code>
        </div>)}
      </div>
      {words.length===0 && <div className="empty-words" role="status">
        <p>No words found.</p>
        <button onClick={()=>{setSearch('');setKind(types[0])}}>Clear filters</button>
      </div>}
      {words.some(item=>item.type==='New nouns') && <p className="small">New nouns were left out of training. The dictionary and retrieval methods can look them up during testing.</p>}
    </div>
    <div className="dict-count" role="status">{words.length} of {d.lexicon.length} words</div>
  </div>
}

function Grammar({busy,onTry,d}: Pick<Props,'busy'|'onTry'|'d'>) {
  return <div className="rules guide-scroll" tabIndex={0} role="region" aria-label="Grammar rules">
    <p className="small">Start with I, you, we or they. Pick a verb and a noun. Use “the” for countable objects like “the book” and leave it out for words like “water”.</p>
    {rules.map(([name,rule,english,velari],i)=>
      <section className="rule" key={name}>
        <div className="section-head">
          <h3><span>0{i+1}</span>{name}</h3>
          <button className="text-link" disabled={busy} onClick={()=>onTry(english)}>
            <ArrowUpLeft size={14}/>Try in chat
          </button>
        </div>
        <p>{rule}</p>
        <div className="rule-example">{english}<code>{velari}</code></div>
      </section>)}
    <p className="small">Use “drink” with {d.word_types.drinks.join(', ')}. The other verbs work with any noun.</p>
  </div>
}

export function LanguagePanel({d,tab,select,onTry,close,modal,busy}:Props) {
  const panel = useRef<HTMLDialogElement>(null)
  const tabs = [
    {key:'dictionary', name:'Dictionary', count:d.lexicon.length},
    {key:'grammar', name:'Grammar', count:rules.length},
  ] as const

  // Keep the workspace interactive on desktop. Trap focus only on small screens.
  useLayoutEffect(()=>{
    const node = panel.current!
    if (modal) node.showModal()
    else node.show()
    return ()=>node.close()
  },[modal])

  return <dialog ref={panel} id="language-panel" className="language-panel"
    aria-labelledby="guide-title" onCancel={e=>{e.preventDefault();close()}}
    onClick={e=>{if(modal && e.target===e.currentTarget) close()}}>
    <div className="guide-inner">
      <header className="guide-head">
        <BookOpen size={18}/><h2 id="guide-title">Language guide</h2>
        <button className="icon-btn" aria-label="Close language guide" title="Close (Esc)" onClick={close}>
          <X size={18}/>
        </button>
      </header>
      <div className="guide-tabs" role="tablist" aria-label="Language guide"
        onKeyDown={e=>{
          if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return
          e.preventDefault()
          const next = e.key==='Home' ? 'dictionary' : e.key==='End' ? 'grammar'
            : tab==='dictionary' ? 'grammar' : 'dictionary'
          select(next)
          panel.current?.querySelector<HTMLButtonElement>('#tab-'+next)?.focus()
        }}>
        {tabs.map(({key,name,count})=>
          <button key={key} id={'tab-'+key} role="tab" aria-selected={tab===key} aria-controls={'view-'+key}
            tabIndex={tab===key?0:-1} onClick={()=>select(key)}>
            {name}<span aria-hidden="true">{count}</span>
          </button>)}
      </div>
      <div id="view-dictionary" role="tabpanel" aria-labelledby="tab-dictionary" hidden={tab!=='dictionary'}>
        <Dictionary d={d}/>
      </div>
      <div id="view-grammar" role="tabpanel" aria-labelledby="tab-grammar" hidden={tab!=='grammar'}>
        <Grammar d={d} busy={busy} onTry={onTry}/>
      </div>
    </div>
  </dialog>
}
