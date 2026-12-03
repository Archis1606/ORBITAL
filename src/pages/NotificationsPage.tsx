import { Bell, Heart, MessageCircle, UserPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'

type Notification = {
  id: string
  actor_id: string | null
  type: 'like' | 'comment' | 'friend_request' | 'friend_accepted' | 'message'
  reference_id: string | null
  read_at: string | null
  created_at: string
  actor?: { display_name: string; handle: string; avatar_url: string | null }
}

export function NotificationsPage() {
  const { user } = useAuth()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [error, setError] = useState('')
  useDocumentTitle('Notifications — ORBITAL')

  useEffect(() => {
    let active = true
    const load = async () => {
      if (!user || !isSupabaseConfigured()) return
      const { data, error: loadError } = await supabase.from('notifications').select('id,actor_id,type,reference_id,read_at,created_at')
        .order('created_at', { ascending: false }).limit(50)
      if (!active) return
      if (loadError) { setError(loadError.message); return }
      const rows = data || []
      const actorIds = [...new Set(rows.map((item) => item.actor_id).filter((id): id is string => Boolean(id)))]
      const profiles = actorIds.length ? await supabase.from('profiles').select('user_id,display_name,handle,avatar_url').in('user_id', actorIds) : { data: [], error: null }
      if (!active) return
      if (profiles.error) { setError(profiles.error.message); return }
      const byId = new Map((profiles.data || []).map((profile) => [profile.user_id, profile]))
      setNotifications(rows.map((item) => ({
        ...item,
        actor: item.actor_id ? byId.get(item.actor_id) : undefined,
      })))
    }
    void load()
    return () => { active = false }
  }, [user])

  const markRead = async (item: Notification) => {
    if (item.read_at || !user) return
    const now = new Date().toISOString()
    setNotifications((current) => current.map((notification) => notification.id === item.id ? { ...notification, read_at: now } : notification))
    const { error: updateError } = await supabase.from('notifications').update({ read_at: now }).eq('id', item.id)
    if (updateError) {
      setNotifications((current) => current.map((notification) => notification.id === item.id ? { ...notification, read_at: null } : notification))
      setError(updateError.message)
    }
  }

  return (
    <section className="mx-auto max-w-3xl">
      <header className="mb-7">
        <p className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan"><Bell size={14} /> Updates</p>
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">Notifications</h1>
      </header>
      {!user && <div className="rounded-2xl border border-line bg-panel p-6 text-sm text-muted">Sign in to see likes, comments, friend requests, and messages. <Link to="/auth" className="font-semibold text-cyan">Sign in</Link></div>}
      {user && !isSupabaseConfigured() && <div className="rounded-2xl border border-line bg-panel p-6 text-sm text-muted">Connect Supabase to receive notifications from your community.</div>}
      {error && <p role="alert" className="mb-4 rounded-xl bg-danger/10 p-3 text-sm text-danger">{error}</p>}
      {user && isSupabaseConfigured() && (
        <div className="overflow-hidden rounded-3xl border border-line bg-panel">
          {notifications.map((item) => {
            const { label, href, icon: Icon } = notificationPresentation(item)
            return (
              <Link key={item.id} to={href} onClick={() => void markRead(item)} className={`flex items-center gap-4 border-b border-line px-4 py-4 transition-colors last:border-b-0 hover:bg-void/60 sm:px-5 ${item.read_at ? '' : 'bg-cyan/[0.04]'}`}>
                <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-cyan/10 text-cyan">
                  {item.actor?.avatar_url ? <img src={item.actor.avatar_url} alt="" className="h-full w-full object-cover" /> : <Icon size={18} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm leading-5"><strong>{item.actor?.display_name || 'Someone'}</strong> {label}</span>
                  <span className="mt-1 block text-xs text-muted">{new Date(item.created_at).toLocaleString()}</span>
                </span>
                {!item.read_at && <span aria-label="Unread" className="h-2 w-2 rounded-full bg-cyan" />}
              </Link>
            )
          })}
          {!notifications.length && <div className="px-6 py-16 text-center"><Bell size={24} className="mx-auto mb-4 text-muted" /><p className="font-semibold">You’re all caught up</p><p className="mt-2 text-sm text-muted">New community activity will show up here.</p></div>}
        </div>
      )}
    </section>
  )
}

function notificationPresentation(item: Notification) {
  if (item.type === 'like') return { label: 'liked your photograph.', href: item.reference_id ? `/photos/${item.reference_id}` : '/', icon: Heart }
  if (item.type === 'comment') return { label: 'commented on your photograph.', href: item.reference_id ? `/photos/${item.reference_id}` : '/', icon: MessageCircle }
  if (item.type === 'friend_request') return { label: 'sent you a friend request.', href: '/friends', icon: UserPlus }
  if (item.type === 'friend_accepted') return { label: 'accepted your friend request.', href: '/friends', icon: UserPlus }
  return { label: 'sent you a message.', href: '/messages', icon: MessageCircle }
}
