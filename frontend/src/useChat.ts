import { useEffect, useRef, useState } from 'react'
import { modelKeys, normalize } from './data'
import type { Method, Model, Reports, Trial } from './data'
import { guideSentence } from './wordGuide'

export type Turn = {
  row: Trial, source: 'live' | 'saved', method: Method, compare: boolean,
  model: Model, others?: Partial<Record<Model,Trial>>, legacy?: boolean
}
type Conversation = { id: string, turns: Turn[] }
const storageKey = 'velari:chats:v2'

function readChats(): Conversation[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || sessionStorage.getItem('velari:chats:v1') || '[]')
    return Array.isArray(saved) ? saved.map(c=>({...c, turns:c.turns.map((t:Turn)=>
      t.model ? t : {...t,model:'qwen',legacy:true})})) : []
  } catch { return [] }
}

async function translate(english:string, model:Model):Promise<Trial> {
  const res = await fetch('./api/translate', {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({english,model}),
  })
  if (!res.ok) {
    const detail = (await res.json().catch(()=>null))?.detail
    throw new Error(typeof detail==='string' ? detail : 'The model couldn’t translate this sentence. Try again.')
  }
  const row = await res.json()
  if (row.model!==model || normalize(row.english)!==normalize(english))
    throw new Error('The server returned a different model or sentence. Restart Velari Lab.')
  return row
}

export function useChat(reports: Reports) {
  const [model,choose] = useState<Model>(()=>{
    try { return modelKeys.find(k=>sessionStorage.getItem('velari:model')===k) || 'qwen' }
    catch { return 'qwen' }
  })
  const d = reports[model]
  const [liveModels, setLiveModels] = useState<Model[] | null>(null)
  const [comparing, setComparing] = useState<{index:number, model:Model} | null>(null)
  const mode = liveModels===null ? 'checking' : liveModels.includes(model) ? 'live' : 'saved'
  const [chats, setChats] = useState<Conversation[]>(readChats)
  const [active, setActive] = useState('')
  const [input, setInput] = useState('')
  const [method, setMethod] = useState<Method>('qlora')
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const busy = !!pending || !!comparing
  const field = useRef<HTMLTextAreaElement>(null)
  const turns = chats.find(c => c.id === active)?.turns ?? []
  const query = normalize(input)
  const matches = query ? d.cases.filter(c=>normalize(c.english).includes(query)) : []
  const saved = mode==='saved' && matches.find(c=>normalize(c.english)===query)
  const guide = mode==='live' && !pending ? guideSentence(input) : null
  const canSend = !busy && (!!saved || !!guide?.ready)

  useEffect(() => {
    try { sessionStorage.setItem(storageKey, JSON.stringify(chats)) }
    catch { /* The in-memory chat still works if browser storage is disabled. */ }
  }, [chats])

  useEffect(() => {
    if (!['localhost', '127.0.0.1'].includes(location.hostname)) {
      setLiveModels([])
      return
    }
    fetch('./api/status').then(r =>
      r.ok && r.headers.get('content-type')?.includes('application/json') ? r.json() : null
    ).then(status => setLiveModels(status?.live ? modelKeys.filter(k=>status.models?.includes(k)) : []))
      .catch(() => setLiveModels([]))
  }, [])

  function setModel(next:Model) {
    if (busy) return
    choose(next)
    setError('')
    try { sessionStorage.setItem('velari:model',next) } catch { /* Keep selection in memory. */ }
  }

  function edit(value: string) {
    setInput(value)
    setError('')
  }

  function focus() {
    requestAnimationFrame(() => field.current?.focus())
  }

  function open(id = '') {
    setActive(id)
    edit('')
    if (!id) focus()
  }

  function remove(id: string) {
    setChats(old => old.filter(c => c.id !== id))
    if (id === active) open()
  }

  function add(row: Trial, source: Turn['source'], compare = false) {
    const id = active || crypto.randomUUID?.() || String(Date.now())
    const turn = {row, source, method, model, compare}
    setChats(old => {
      const current = old.find(c => c.id === id)
      const next = {id, turns: [...(current?.turns ?? []), turn]}
      return [next, ...old.filter(c => c.id !== id)]
    })
    setActive(id)
    edit('')
  }

  function changeCase(turnIndex: number, row: Trial) {
    setChats(old => old.map(c => c.id === active ? {
      ...c, turns: c.turns.map((t, i) => i === turnIndex ? {...t, row} : t),
    } : c))
  }

  async function compareModel(index:number, other:Model) {
    if (busy || !liveModels?.includes(other)) return
    setComparing({index,model:other})
    setError('')
    try {
      const row = await translate(turns[index].row.english, other)
      setChats(old=>old.map(c=>c.id!==active ? c : {...c,turns:c.turns.map((t,i)=>
        i!==index ? t : {...t,others:{...t.others,[other]:row}})}))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setComparing(null)
    }
  }

  async function send() {
    if (!canSend) return
    const english = input.trim()
    if (saved) {
      add(saved, 'saved')
      focus()
      return
    }
    edit('')
    setPending(english)
    try {
      add(await translate(english,model), 'live')
    } catch (e) {
      setInput(english)
      setError(e instanceof TypeError ? 'The local server is unavailable. Restart it or browse the saved examples.' : (e as Error).message)
    } finally {
      setPending('')
    }
  }

  return { chats, active, turns, mode, input, edit, method, setMethod, error, pending, matches, guide, canSend,
    field, focus, open, remove, add, changeCase, send, reports, model, setModel, liveModels, busy, comparing, compareModel }
}

export type ChatState = ReturnType<typeof useChat>
