import { ArrowLeft, MessageCircle, Search, Send } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'

type Person = { user_id: string; display_name: string; handle: string; avatar_url: string | null }
type Thread = { id: string; person: Person; preview: string; created_at: string }
type Message = { id: string; conversation_id: string; sender_id: string; content: string; created_at: string }

export function MessagesPage() {
  const { user } = useAuth()
  const [threads, setThreads] = useState<Thread[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState('')
  const [people, setPeople] = useState<Person[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  useDocumentTitle('Messages — ORBITAL')

  const loadThreads = useCallback(async () => {
    if (!user || !isSupabaseConfigured()) return
    const { data: memberships, error: membershipError } = await supabase.from('conversation_members').select('conversation_id,user_id').eq('user_id', user.id)
    if (membershipError) { setError(membershipError.message); return }
    const ids = (memberships || []).map((membership) => membership.conversation_id)
    if (!ids.length) { setThreads([]); return }
    const { data: others, error: membersError } = await supabase.from('conversation_members').select('conversation_id,user_id').in('conversation_id', ids).neq('user_id', user.id)
    if (membersError) { setError(membersError.message); return }
    const otherMembers = others || []
    const personIds = [...new Set(otherMembers.map((member) => member.user_id))]
    const [profileResult, messageResult] = await Promise.all([
      personIds.length ? supabase.from('profiles').select('user_id,display_name,handle,avatar_url').in('user_id', personIds) : Promise.resolve({ data: [], error: null }),
      supabase.from('messages').select('id,conversation_id,sender_id,content,created_at').in('conversation_id', ids).order('created_at', { ascending: false }),
    ])
    if (profileResult.error || messageResult.error) { setError(profileResult.error?.message || messageResult.error?.message || 'Could not load messages.'); return }
    const profileById = new Map((profileResult.data || []).map((person) => [person.user_id, person]))
    const latestByConversation = new Map<string, Message>()
    for (const message of messageResult.data || []) if (!latestByConversation.has(message.conversation_id)) latestByConversation.set(message.conversation_id, message)
    const result = otherMembers.map((member) => {
      const person = profileById.get(member.user_id)
      const lastMessage = latestByConversation.get(member.conversation_id)
      return person ? { id: member.conversation_id, person, preview: lastMessage?.content || '', created_at: lastMessage?.created_at || '' } : null
    }).filter((thread): thread is Thread => thread !== null).sort((a, b) => b.created_at.localeCompare(a.created_at))
    setThreads(result)
    if (!selectedId && result[0]) setSelectedId(result[0].id)
  }, [selectedId, user])

  useEffect(() => { void loadThreads() }, [loadThreads])

  useEffect(() => {
    let active = true
    const loadMessages = async () => {
      if (!user || !selectedId) { setMessages([]); return }
      const { data, error: messageError } = await supabase.from('messages')
        .select('id,conversation_id,sender_id,content,created_at')
        .eq('conversation_id', selectedId)
        .order('created_at', { ascending: true })
        .limit(100)
      if (!active) return
      if (messageError) setError(messageError.message)
      else setMessages(data || [])
    }
    void loadMessages()
    return () => { active = false }
  }, [selectedId, user])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  useEffect(() => {
    let active = true
    const searchProfiles = async () => {
      const term = search.trim().replace(/[%,()]/g, '')
      if (!user || term.length < 2) { setPeople([]); return }
      const { data, error: searchError } = await supabase.from('profiles')
        .select('user_id,display_name,handle,avatar_url')
        .or(`display_name.ilike.%${term}%,handle.ilike.%${term}%`)
        .neq('user_id', user.id)
        .limit(8)
      if (!active) return
      if (searchError) setError(searchError.message)
      else setPeople(data || [])
    }
    const timer = window.setTimeout(() => { void searchProfiles() }, 250)
    return () => { active = false; window.clearTimeout(timer) }
  }, [search, user])

  const startConversation = async (person: Person) => {
    if (!user) return
    setError('')
    setBusy(true)
    const { data, error: startError } = await supabase.rpc('start_conversation', { other_user: person.user_id })
    if (startError) setError(startError.message)
    else {
      setSelectedId(data)
      setSearch('')
      setPeople([])
      await loadThreads()
    }
    setBusy(false)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const content = draft.trim()
    if (!user || !selectedId || !content) return
    setBusy(true)
    setError('')
    const { data, error: sendError } = await supabase.from('messages')
      .insert({ conversation_id: selectedId, sender_id: user.id, content })
      .select('id,conversation_id,sender_id,content,created_at')
      .single()
    if (sendError) setError(sendError.message)
    else {
      setMessages((current) => [...current, data])
      setDraft('')
      void loadThreads()
    }
    setBusy(false)
  }

  const currentThread = threads.find((thread) => thread.id === selectedId)

  return (
    <section className="mx-auto max-w-6xl">
      <header className="mb-6">
        <p className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan"><MessageCircle size={14} /> Inbox</p>
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">Conversations</h1>
      </header>
      {error && <p role="alert" className="mb-4 rounded-xl bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      {!user && <div className="rounded-2xl border border-line bg-panel p-6 text-sm text-muted">Sign in to message people in your community. <Link to="/auth" className="font-semibold text-cyan">Sign in</Link></div>}
      {user && !isSupabaseConfigured() && <div className="rounded-2xl border border-line bg-panel p-6 text-sm text-muted">Connect Supabase to create persistent conversations and send messages.</div>}
      {user && isSupabaseConfigured() && (
        <div className="grid min-h-[min(70vh,720px)] overflow-hidden rounded-3xl border border-line bg-panel md:grid-cols-[320px_1fr]">
          <aside className={`border-b border-line md:border-b-0 md:border-r ${selectedId ? 'hidden md:block' : ''}`}>
            <label className="relative block border-b border-line p-4">
              <Search size={16} className="absolute left-7 top-1/2 -translate-y-1/2 text-muted" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find someone to message" className="h-10 w-full rounded-xl bg-void pl-9 pr-3 text-sm outline-none focus:ring-1 focus:ring-cyan/50" />
            </label>
            {people.map((person) => (
              <button key={person.user_id} type="button" disabled={busy} onClick={() => void startConversation(person)} className="flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left hover:bg-void disabled:opacity-50">
                <PersonAvatar person={person} /><span className="min-w-0 flex-1 truncate text-sm font-medium">{person.display_name}</span>
              </button>
            ))}
            <div className="max-h-[55vh] overflow-y-auto">
              {threads.map((thread) => (
                <button key={thread.id} type="button" onClick={() => setSelectedId(thread.id)} className={`flex w-full items-center gap-3 border-b border-line px-4 py-4 text-left transition-colors ${selectedId === thread.id ? 'bg-void' : 'hover:bg-void/60'}`}>
                  <PersonAvatar person={thread.person} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{thread.person.display_name}</span>
                    <span className="mt-1 block truncate text-xs text-muted">{thread.preview || 'Start a conversation'}</span>
                  </span>
                </button>
              ))}
              {!threads.length && !people.length && <p className="px-5 py-8 text-sm text-muted">Your messages will appear here. Search for a profile to start a conversation.</p>}
            </div>
          </aside>
          <div className={`${selectedId ? 'flex' : 'hidden md:flex'} min-h-[60vh] flex-col`}>
            {currentThread ? (
              <>
                <div className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-6">
                  <button type="button" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-void md:hidden" onClick={() => setSelectedId('')} aria-label="Back to conversations"><ArrowLeft size={18} /></button>
                  <PersonAvatar person={currentThread.person} />
                  <div><p className="text-sm font-semibold">{currentThread.person.display_name}</p><Link to={`/creators/${currentThread.person.handle}`} className="text-xs text-muted hover:text-cyan">@{currentThread.person.handle}</Link></div>
                </div>
                <div className="flex-1 space-y-3 overflow-y-auto px-4 py-5 sm:px-6">
                  {messages.map((message) => (
                    <div key={message.id} className={`flex ${message.sender_id === user.id ? 'justify-end' : 'justify-start'}`}>
                      <p className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-5 ${message.sender_id === user.id ? 'rounded-br-md bg-cyan text-[#071119]' : 'rounded-bl-md bg-void'}`}>{message.content}</p>
                    </div>
                  ))}
                  {!messages.length && <p className="py-12 text-center text-sm text-muted">Say hello and start the conversation.</p>}
                  <div ref={endRef} />
                </div>
                <form onSubmit={(event) => void submit(event)} className="flex items-center gap-2 border-t border-line p-3 sm:p-4">
                  <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={4000} placeholder="Write a message…" aria-label="Write a message" className="h-11 min-w-0 flex-1 rounded-xl bg-void px-4 text-sm outline-none focus:ring-1 focus:ring-cyan/50" />
                  <button type="submit" disabled={busy || !draft.trim()} aria-label="Send message" className="grid h-11 w-11 place-items-center rounded-xl bg-cyan text-[#071119] disabled:opacity-40"><Send size={17} /></button>
                </form>
              </>
            ) : <div className="hidden flex-1 place-items-center text-center text-sm text-muted md:grid">Choose a conversation or find a photographer to say hello.</div>}
          </div>
        </div>
      )}
    </section>
  )
}

function PersonAvatar({ person }: { person: Person }) {
  return <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-cyan/15 text-sm font-bold text-cyan">{person.avatar_url ? <img src={person.avatar_url} alt="" className="h-full w-full object-cover" /> : person.display_name.charAt(0).toUpperCase()}</span>
}
