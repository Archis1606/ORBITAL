import { Check, Search, UserPlus, Users, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'

type Person = { user_id: string; display_name: string; handle: string; avatar_url: string | null }
type Request = { id: string; sender_id: string; receiver_id: string; status: 'pending' | 'accepted' | 'rejected' | 'cancelled'; created_at: string; person: Person }

export function FriendsPage() {
  const { user } = useAuth()
  const [query, setQuery] = useState('')
  const [people, setPeople] = useState<Person[]>([])
  const [incoming, setIncoming] = useState<Request[]>([])
  const [outgoing, setOutgoing] = useState<Request[]>([])
  const [friends, setFriends] = useState<Request[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  useDocumentTitle('Friends — ORBITAL')

  const load = useCallback(async () => {
    if (!isSupabaseConfigured() || !user) return
    setError('')
    const { data: requests, error: requestError } = await supabase
      .from('friend_requests')
      .select('id,sender_id,receiver_id,status,created_at')
      .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .order('created_at', { ascending: false })
    if (requestError) {
      setError(requestError.message)
      return
    }
    const rows = requests || []
    const ids = [...new Set(rows.flatMap((request) => [request.sender_id, request.receiver_id]).filter((id) => id !== user.id))]
    const { data: profiles, error: profilesError } = ids.length
      ? await supabase.from('profiles').select('user_id,display_name,handle,avatar_url').in('user_id', ids)
      : { data: [], error: null }
    if (profilesError) {
      setError(profilesError.message)
      return
    }
    const peopleById = new Map((profiles || []).map((person) => [person.user_id, person]))
    const toRequest = (row: typeof rows[number]): Request | null => {
      const person = peopleById.get(row.sender_id === user.id ? row.receiver_id : row.sender_id)
      return person ? { ...row, person } : null
    }
    setIncoming(rows.filter((row) => row.status === 'pending' && row.receiver_id === user.id).map(toRequest).filter((row): row is Request => row !== null))
    setOutgoing(rows.filter((row) => row.status === 'pending' && row.sender_id === user.id).map(toRequest).filter((row): row is Request => row !== null))
    setFriends(rows.filter((row) => row.status === 'accepted').map(toRequest).filter((row): row is Request => row !== null))
  }, [user])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    let active = true
    const searchProfiles = async () => {
      const term = query.trim().replace(/[%,()]/g, '')
      if (!isSupabaseConfigured() || !user || term.length < 2) {
        setPeople([])
        return
      }
      const { data, error: searchError } = await supabase
        .from('profiles')
        .select('user_id,display_name,handle,avatar_url')
        .or(`display_name.ilike.%${term}%,handle.ilike.%${term}%`)
        .neq('user_id', user.id)
        .limit(12)
      if (!active) return
      if (searchError) setError(searchError.message)
      else setPeople(data || [])
    }
    const timeout = window.setTimeout(() => { void searchProfiles() }, 250)
    return () => { active = false; window.clearTimeout(timeout) }
  }, [query, user])

  const sendRequest = async (person: Person) => {
    if (!user) return
    setBusy(person.user_id)
    setError('')
    const { error: sendError } = await supabase.from('friend_requests').insert({ sender_id: user.id, receiver_id: person.user_id })
    if (sendError) setError(sendError.message)
    else await load()
    setBusy('')
  }
  const respond = async (request: Request, status: 'accepted' | 'rejected') => {
    setBusy(request.id)
    setError('')
    const { error: updateError } = await supabase.from('friend_requests').update({ status }).eq('id', request.id)
    if (updateError) setError(updateError.message)
    else await load()
    setBusy('')
  }

  return (
    <section className="mx-auto max-w-4xl">
      <header className="mb-8">
        <p className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan"><Users size={14} /> Community</p>
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">Your people, in one place.</h1>
        <p className="mt-2 text-sm leading-6 text-muted">Find photographers and build your creative circle.</p>
      </header>
      {!user && <div className="mb-6 rounded-2xl border border-line bg-panel p-5 text-sm text-muted">Sign in to find people and manage friend requests. <Link to="/auth" className="font-semibold text-cyan hover:underline">Sign in</Link></div>}
      {error && <p role="alert" className="mb-5 rounded-xl bg-danger/10 p-3 text-sm text-danger">{error}</p>}

      <div className="mb-8 rounded-3xl border border-line bg-panel p-5 sm:p-6">
        <h2 className="font-display text-xl font-semibold">Find people</h2>
        <label className="relative mt-4 block">
          <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} disabled={!user || !isSupabaseConfigured()} placeholder="Search by name or username" className="h-12 w-full rounded-xl border border-line bg-void pl-11 pr-4 text-sm outline-none focus:border-cyan/60 disabled:opacity-50" />
        </label>
        <div className="mt-3 divide-y divide-line">
          {people.map((person) => (
            <PersonRow key={person.user_id} person={person}>
              <button type="button" disabled={busy === person.user_id} onClick={() => void sendRequest(person)} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-semibold hover:border-cyan hover:text-cyan disabled:opacity-50"><UserPlus size={15} /> Add friend</button>
            </PersonRow>
          ))}
          {user && query.trim().length >= 2 && !people.length && !error && <p className="py-4 text-sm text-muted">No profiles found for “{query}”.</p>}
          {!isSupabaseConfigured() && <p className="py-4 text-sm text-muted">Connect Supabase to search persistent community profiles and send requests.</p>}
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <section className="rounded-3xl border border-line bg-panel p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold">Friend requests <span className="text-sm text-muted">({incoming.length})</span></h2>
          {incoming.length ? <div className="mt-3 divide-y divide-line">{incoming.map((request) => (
            <PersonRow key={request.id} person={request.person}>
              <div className="flex gap-2">
                <button type="button" aria-label="Accept request" disabled={busy === request.id} onClick={() => void respond(request, 'accepted')} className="grid h-9 w-9 place-items-center rounded-lg bg-cyan text-[#071119] disabled:opacity-50"><Check size={16} /></button>
                <button type="button" aria-label="Decline request" disabled={busy === request.id} onClick={() => void respond(request, 'rejected')} className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted hover:text-danger disabled:opacity-50"><X size={16} /></button>
              </div>
            </PersonRow>
          ))}</div> : <p className="mt-4 text-sm text-muted">No new requests.</p>}
        </section>
        <section className="rounded-3xl border border-line bg-panel p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold">Sent requests <span className="text-sm text-muted">({outgoing.length})</span></h2>
          {outgoing.length ? <div className="mt-3 divide-y divide-line">{outgoing.map((request) => <PersonRow key={request.id} person={request.person}><span className="text-xs text-muted">Pending</span></PersonRow>)}</div> : <p className="mt-4 text-sm text-muted">Requests you send will appear here.</p>}
        </section>
        <section className="rounded-3xl border border-line bg-panel p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold">Friends <span className="text-sm text-muted">({friends.length})</span></h2>
          {friends.length ? <div className="mt-3 divide-y divide-line">{friends.map((friend) => <PersonRow key={friend.id} person={friend.person} />)}</div> : <p className="mt-4 text-sm text-muted">Your accepted connections will appear here.</p>}
        </section>
      </div>
    </section>
  )
}

function PersonRow({ person, children }: { person: Person; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-cyan/15 text-sm font-bold text-cyan">
        {person.avatar_url ? <img src={person.avatar_url} alt="" className="h-full w-full object-cover" /> : person.display_name.charAt(0).toUpperCase()}
      </span>
      <Link to={`/creators/${person.handle}`} className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold hover:text-cyan">{person.display_name}</span>
        <span className="block truncate text-xs text-muted">@{person.handle}</span>
      </Link>
      {children}
    </div>
  )
}
