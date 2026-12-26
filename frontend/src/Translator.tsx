import { useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowUp, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight,
  CircleCheck, CircleX, Copy, Layers, LoaderCircle,
  Pencil, Search, Shuffle, Undo2, X,
} from 'lucide-react'
import { correct, descriptions, explanation, groups, methods, modelKeys, modelName, models, normalize } from './data'
import { ModelPicker } from './ModelPicker'
import { exampleIcon } from './exampleIcons'
import type { Group, Method, Report, Trial } from './data'
import type { ChatState, Turn } from './useChat'
import type { GuideTab } from './LanguagePanel'

type Props = {
  d: Report
  chat: ChatState
  showExample: (row: Trial) => void
  browse: () => void
  showGuide: (tab:GuideTab) => void
}

function GuideLink({tab,showGuide,children}: {
  tab:GuideTab, showGuide:Props['showGuide'], children:React.ReactNode
}) {
  return <a href={tab==='dictionary'?'#dictionary':'#language'} aria-controls="language-panel"
    onClick={e=>{
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      showGuide(tab)
    }}>{children}</a>
}

export function Examples({d, onClose, pick}: {d: Report, onClose: ()=>void, pick: (row: Trial)=>void}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<Group | 'all'>('all')
  const rows = d.cases.filter(c => (group === 'all' || group === c.group)
    && normalize(c.english).includes(normalize(query)))
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    node.querySelector('input')?.focus()
    return () => node.close()
  }, [])
  return <dialog ref={dialog} className="examples-dialog" aria-labelledby="example-title"
    onCancel={onClose} onClick={e=>{ if (e.target===dialog.current) onClose() }}>
    <div>
      <div className="section-head">
        <h2 id="example-title">Saved examples</h2>
        <button className="icon-btn" aria-label="Close examples" onClick={onClose}><X size={18}/></button>
      </div>
      <div className="example-filters">
        <label className="search"><Search size={16}/>
          <input aria-label="Search examples" placeholder="Search English sentences" value={query}
            onChange={e=>setQuery(e.target.value)}/>
        </label>
        <label className="select">
          <select aria-label="Test group" value={group} onChange={e=>setGroup(e.target.value as Group|'all')}>
            <option value="all">All groups</option>
            {groups.map(key=><option key={key} value={key}>{d.groups[key]}</option>)}
          </select><ChevronDown size={16}/>
        </label>
      </div>
      <p className="small">{group === 'all' ? 'Open any recorded translation to explore all eight responses.' : explanation[group]}</p>
      <div className="example-list" key={query+group}>
        {rows.map(row=><button key={row.english} onClick={()=>pick(row)}>
          <span>{row.english}</span><small>{d.groups[row.group]}</small><ArrowUpRight size={15}/>
        </button>)}
        {!rows.length && <p>No saved sentences match. Try a different group or a shorter search.</p>}
      </div>
    </div>
  </dialog>
}

function WordPicker({chat}: {chat: ChatState}) {
  const {guide,input,edit} = chat
  if (!guide) return null
  const {choices,issue,ready,hint} = guide
  const visible = choices.length>7 ? 5 : choices.length
  function choose(text:string) {
    edit(text)
    if (window.matchMedia('(pointer: fine)').matches) chat.focus()
  }
  return <div className="word-picker" role="group" aria-label="Build a sentence">
    <div id="word-hint" role="status" className={issue?'word-issue':ready?'word-ready':''}>
      {ready && <CircleCheck size={15}/>}{issue || hint}
    </div>
    {choices.length>0 && <div className="word-options">
      {choices.slice(0,visible).map(choice=>
        <button key={choice.text} type="button" className="word-choice" onClick={()=>choose(choice.text)}>
          {choice.label}
        </button>)}
      {choices.length>visible && <label className="word-choice more-words">
        More <ChevronDown size={13}/>
        <select aria-label="More words" value="" onChange={e=>choose(e.target.value)}>
          <option value="" disabled>Choose a word</option>
          {choices.slice(visible).map(choice=>
            <option value={choice.text} key={choice.text}>{choice.label}</option>)}
        </select>
      </label>}
    </div>}
    {input.trim() && <button className="icon-btn undo-word" type="button" title="Remove last word"
      aria-label="Remove last word" onClick={()=>choose(input.trimEnd().replace(/\S+$/,''))}>
      <Undo2 size={16}/>
    </button>}
  </div>
}

function Composer({d,chat,showExample,browse}: Props) {
  const {input, edit, method, field, pending, mode, error} = chat
  const suggestions = chat.turns.length ? chat.matches.slice(0,3) : []
  return <div className="composer-wrap">
    {error && <div role="alert" className="chat-error">
      {error} <button type="button" onClick={browse}>Browse examples</button>
    </div>}
    <form className="composer" onSubmit={e=>{e.preventDefault(); void chat.send()}}>
      {input && <button className="icon-btn clear-input" type="button" aria-label="Clear sentence"
        onClick={()=>{edit('');chat.focus()}}><X size={15}/></button>}
      <textarea aria-label="English sentence" ref={field} rows={2} maxLength={100} value={input}
        aria-describedby={chat.guide?'word-hint':undefined}
        aria-invalid={!!chat.guide?.issue}
        readOnly={!!pending} autoComplete="off" autoFocus={!!input} spellCheck="false"
        placeholder={mode==='saved' ? 'Search saved sentences, e.g. drink water' : chat.turns.length
          ? 'Use only words from Velari’s '+d.lexicon.length+'-word dictionary'
          : 'Type or pick English words to compare eight AI translations'}
        onChange={e=>edit(e.target.value)}
        onKeyDown={e=>{
          if (e.key==='Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            void chat.send()
          }
        }}/>
      <WordPicker chat={chat}/>
      {mode==='saved' && input.trim() && !chat.canSend &&
        <div className="saved-hint" role="status">{chat.matches.length
          ? 'Choose a matching saved example.' : 'No saved matches. Try a shorter search or browse the examples.'}</div>}
      <div className="composer-actions">
        <label className="method-picker" title="Choose which method’s response to show first">
          <Layers size={16}/><span>{d.arms[method]}</span><ChevronDown size={14}/>
          <select aria-label="Featured method" value={method} disabled={chat.busy}
            onChange={e=>chat.setMethod(e.target.value as Method)}>
            {methods.map(m=><option key={m} value={m}>{d.arms[m]}</option>)}
          </select>
        </label>
        <span className="divider"/>
        <ModelPicker {...chat}/>
        <button className="send" disabled={!chat.canSend} aria-label="Translate" title={chat.canSend
          ? 'Translate (Enter)' : mode==='saved' ? 'Choose a saved sentence' : 'Finish the sentence to translate'}>
          {pending ? <LoaderCircle className="spin" size={18}/> : <ArrowUp size={21}/>}
        </button>
      </div>
    </form>
    {suggestions.length>0 && <div className="matches">
      {suggestions.map(row=><button key={row.english} onClick={()=>showExample(row)}>
        <span>{row.english}</span><small>Saved</small><ArrowUpRight size={15}/>
      </button>)}
    </div>}
  </div>
}

const firstExamples = [
  {group: 'future', text: 'We will drink water.', title: 'Future tense'},
  {group: 'remix', text: 'I like pizza.', title: 'New sentence'},
  {group: 'novel', text: 'I see the drums.', title: 'New vocabulary'},
] as const

function Home(props: Props) {
  const {d,chat,showExample} = props
  const [offset,setOffset] = useState(0)
  const {matches} = chat
  const cards = matches.length
    ? matches.slice(0,3).map(row=>({row,title:d.groups[row.group]}))
    : firstExamples.map(({group,text,title})=>{
        const choices = d.cases.filter(c=>c.group===group)
        const start = Math.max(0,choices.findIndex(c=>c.english===text))
        return {row:choices[(start+offset)%choices.length], title}
      })
  return <div className="home-scroll">
    <div className="chat-home">
      <img className="home-mark" width={62} height={62} src="./mark.svg" alt=""/>
      <h1>Translate into Velari</h1>
      <p>{chat.mode==='saved'
        ? <>Only the {d.cases.length} saved translations are available. Search or pick one below.</>
        : <>Use only subjects, verbs and nouns from Velari’s <GuideLink tab="dictionary"
          showGuide={props.showGuide}>{d.lexicon.length}-word dictionary</GuideLink>.</>}</p>
      <Composer {...props}/>
      <section className="starters">
        <div className="section-head">
          <h2>{matches.length ? 'Matching saved examples' : 'Try a saved example'}</h2>
          {!matches.length && <button onClick={()=>setOffset(n=>n+1)}><Shuffle size={14}/>Shuffle</button>}
        </div>
        <div className="starter-grid">
          {cards.map(({row,title})=>{
            const Icon = exampleIcon(row)
            return <button key={row.english} onClick={()=>showExample(row)}>
              <div><Icon size={19} aria-hidden="true"/><ArrowUpRight size={15}/></div>
              <strong>{row.english}</strong>
              <small>{title}</small>
            </button>
          })}
        </div>
      </section>
      {chat.mode==='saved' && <p className="mode-note">Start the local app with trained adapters to try new sentences.</p>}
    </div>
  </div>
}

function CopyAnswer({text}: {text:string}) {
  const [message,setMessage] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setMessage('Copied')
    } catch { setMessage('Select the text to copy') }
    window.setTimeout(()=>setMessage(''), 1800)
  }
  return <button type="button" className="copy-answer" aria-label="Copy model response" title="Copy model response" onClick={copy}>
    {message ? <span role="status">{message}</span> : <Copy size={15}/>}
  </button>
}

type ReplyProps = {chat: ChatState,turn: Turn,index:number}

function ModelResults({chat,turn,index}:ReplyProps) {
  const {row,method,model,source} = turn
  const selected = chat.reports[model]
  const savedIndex = source==='saved' ? selected.cases.findIndex(c=>c.english===row.english) : -1
  return <details className="model-results">
    <summary><ChevronDown size={16}/>Compare models <span>{selected.arms[method]}</span></summary>
    <div className="reference">Velari reference <b>{row.target}</b></div>
    {modelKeys.map(key=>{
      const prediction = key===model ? row : source==='saved' ? chat.reports[key].cases[savedIndex] : turn.others?.[key]
      const loading = chat.comparing?.index===index && chat.comparing.model===key
      return <div key={key} className="answer">
        <div><b>{modelName(key)}</b><small>{models[key].vendor}</small></div>
        {prediction ? <>
          <code>{prediction.outputs[method] || 'Empty output'}</code>
          {correct(prediction,method) ? <span className="good"><CircleCheck size={16}/>Match</span>
            : <span className="bad"><CircleX size={16}/>Mismatch</span>}
        </> : chat.liveModels?.includes(key)
          ? <button className="button" disabled={chat.busy} aria-label={'Run '+modelName(key)}
              onClick={()=>chat.compareModel(index,key)}>{loading ? 'Translating…' : 'Translate'}</button>
          : <small>Saved examples only</small>}
      </div>
    })}
  </details>
}

function Reply({chat,turn,index}: ReplyProps) {
  const d = chat.reports[turn.model]
  const {row,method,source} = turn
  const [expanded,setExpanded] = useState(turn.compare)
  const matches = methods.filter(m => correct(row,m)).length
  const hit = correct(row,method)
  const list = d.cases.filter(c=>c.group===row.group)
  const position = list.findIndex(c=>c.english===row.english)
  return <article className="turn">
    <div className="user-line">
      <button className="icon-btn" disabled={chat.busy} title="Edit sentence"
        aria-label="Edit sentence" onClick={()=>{chat.edit(row.english);chat.focus()}}><Pencil size={15}/></button>
      <p>{row.english}</p>
    </div>
    <div className="reply">
      <div className="reply-header">
        <img width={25} height={25} alt="" src="./mark.svg"/>
        <b>{d.arms[method]}</b>
        <small>{modelName(turn.model)}{turn.legacy && ' · 46 words'}</small>
        <span>{source==='live' ? 'Live response' : 'Saved response'}</span>
      </div>
      <div className="reply-text">
        <h2>{row.outputs[method] || 'Empty output'}</h2>
        {!hit && <CircleX className="bad" size={17} aria-label="Mismatch"/>}
        {row.outputs[method] && <CopyAnswer text={row.outputs[method]}/>}
      </div>
      {hit ? <div className="verdict good"><CircleCheck size={16}/>Matches the Velari reference</div>
        : <div className="verdict">Correct translation <strong>{row.target}</strong></div>}
      <details className="method-results" open={expanded} onToggle={e=>setExpanded(e.currentTarget.open)}>
        <summary><ChevronDown size={16}/>Compare all methods <span>{matches} of {methods.length} matched</span></summary>
        <div className="reference">Velari reference <b>{row.target}</b></div>
        {methods.map(m=>{
          const match = correct(row,m)
          return <div className="answer" key={m}>
            <div><b><span className={'key '+m}/>{d.arms[m]}</b><small>{descriptions[m]}</small></div>
            <code>{row.outputs[m] || 'Empty output'}</code>
            <span className={match ? 'good' : 'bad'}>
              {match ? <CircleCheck size={16} aria-label="Match"/> : <CircleX size={16} aria-label="Mismatch"/>}
              <span>{match ? 'Match' : 'Mismatch'}</span>
            </span>
          </div>
        })}
      </details>
      {!turn.legacy && <ModelResults chat={chat} turn={turn} index={index}/>}
      <details className="word-results">
        <summary><ChevronDown size={16}/>Retrieved words <span>Used by RAG</span></summary>
        <div>{row.cards.map(([k,v])=><code key={k}>{k} → {v}</code>)}</div>
      </details>
      {source==='saved' && !turn.legacy && position!==-1 && <div className="reply-nav">
        <span>{d.groups[row.group]}</span>
        <button className="icon-btn" aria-label="Previous case" onClick={()=>chat.changeCase(index,list[(position+list.length-1)%list.length])}><ChevronLeft size={16}/></button>
        <span>Case {position+1} / {list.length}</span>
        <button className="icon-btn" aria-label="Next case" onClick={()=>chat.changeCase(index,list[(position+1)%list.length])}><ChevronRight size={16}/></button>
      </div>}
    </div>
  </article>
}

export function Translator(props: Props) {
  const {chat,d} = props
  const scroller = useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const panel = scroller.current
    const last = panel?.querySelector<HTMLElement>('.turn:last-child')
    if (panel && last) {
      panel.scrollTop += last.getBoundingClientRect().top - panel.getBoundingClientRect().top - 22
    }
  },[chat.active,chat.turns.length,chat.pending])

  if (!chat.turns.length && !chat.pending) return <Home {...props}/>
  return <>
    <div className="conversation-scroll" ref={scroller}>
      <div className="conversation" role="log" aria-label="Translations">
        {chat.turns.map((turn,i)=><Reply key={chat.active+'-'+i} chat={chat} turn={turn} index={i}/>)}
        {chat.pending && <div className="turn">
          <div className="user-line"><p>{chat.pending}</p></div>
          <p role="status" className="pending"><LoaderCircle className="spin" size={17}/>Comparing eight methods on {modelName(d.key)}. Switching models can take a moment.</p>
        </div>}
      </div>
    </div>
    <div className="chat-dock"><Composer {...props}/></div>
  </>
}
