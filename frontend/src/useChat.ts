import { useEffect, useRef, useState } from 'react'
import { normalize } from './data'
import type { Method, Report, Trial } from './data'
import { guideSentence } from './wordGuide'

export type Turn = { row: Trial, source: 'live' | 'saved', method: Method, compare: boolean }
type Conversation = { id: string, turns: Turn[] }
const storageKey = 'velari:chats:v1'

function readChats(): Conversation[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

export function useChat(d: Report) {
  const [chats, setChats] = useState<Conversation[]>(readChats)
  const [active, setActive] = useState('')
  const [input, setInput] = useState('')
  const [method, setMethod] = useState<Method>('qlora')
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const [mode, setMode] = useState<'checking' | 'live' | 'saved'>('checking')
  const field = useRef<HTMLTextAreaElement>(null)
  const turns = chats.find(c => c.id === active)?.turns ?? []
  const query = normalize(input)
  const matches = query ? d.cases.filter(c=>normalize(c.english).includes(query)) : []
  const saved = mode==='saved' && matches.find(c=>normalize(c.english)===query)
  const guide = mode==='live' && !pending ? guideSentence(input) : null
  const canSend = !pending && (!!saved || !!guide?.ready)

  useEffect(() => {
    try { sessionStorage.setItem(storageKey, JSON.stringify(chats)) }
    catch { /* The in-memory chat still works if browser storage is disabled. */ }
  }, [chats])

  useEffect(() => {
    if (!['localhost', '127.0.0.1'].includes(location.hostname)) {
      setMode('saved')
      return
    }
    fetch('./api/status').then(r =>
      r.ok && r.headers.get('content-type')?.includes('application/json') ? r.json() : null
    ).then(status => setMode(status?.live ? 'live' : 'saved')).catch(() => setMode('saved'))
  }, [])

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
    const turn = {row, source, method, compare}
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
      const res = await fetch('./api/translate', {
        method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({english}),
      })
      if (!res.ok) {
        const detail = (await res.json().catch(() => null))?.detail
        const reason = typeof detail === 'string' ? detail : 'The model couldn’t translate this sentence. Try again.'
        throw new Error(res.status === 422
          ? 'That sentence is outside Velari’s grammar. Try “I drink water” or check the language guide.'
          : reason)
      }
      add(await res.json(), 'live')
    } catch (e) {
      setInput(english)
      setError(e instanceof TypeError ? 'The local server is unavailable. Restart it or browse the saved examples.' : (e as Error).message)
    } finally {
      setPending('')
    }
  }

  return { chats, active, turns, mode, input, edit, method, setMethod, error, pending, matches, guide, canSend,
    field, focus, open, remove, add, changeCase, send }
}

export type ChatState = ReturnType<typeof useChat>
