import { Bookmark, Camera, Heart, MessageCircle, MoreHorizontal, Plus, Send, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { addComment, fetchComments, fetchFeed, toggleLike, toggleSave, type FeedComment, type FeedPost } from '@/services/socialService'

export function HomePage() {
  const { user, profile } = useAuth()
  const [posts, setPosts] = useState<FeedPost[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [feedWarning, setFeedWarning] = useState('')
  const [activeComments, setActiveComments] = useState<string | null>(null)
  const [topic, setTopic] = useState('For you')
  useDocumentTitle('Home — ORBITAL')

  const loadFeed = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    setFeedWarning('')
    try {
      const feed = await fetchFeed(user?.id)
      setPosts(feed.posts)
      setFeedWarning(feed.warning || '')
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'The photo feed could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [user?.id])

  useEffect(() => { void loadFeed() }, [loadFeed])
  const visiblePosts = useMemo(() => {
    if (topic === 'For you') return posts
    if (topic === 'Latest') return [...posts].sort((a, b) => Date.parse(b.photo.capturedAt || '') - Date.parse(a.photo.capturedAt || ''))
    const term = topic.toLowerCase()
    return posts.filter(({ photo }) => [photo.categoryTag, ...photo.tags, photo.caption, photo.title]
      .some((value) => value?.toLowerCase().includes(term)))
  }, [posts, topic])

  const updatePost = (photoId: string, update: (post: FeedPost) => FeedPost) => {
    setPosts((current) => current.map((post) => post.photo.id === photoId ? update(post) : post))
  }
  const updateCommentCount = useCallback((photoId: string, count: number) => {
    setPosts((current) => current.map((post) => post.photo.id === photoId ? { ...post, commentsCount: count } : post))
  }, [])
  const onLike = async (post: FeedPost) => {
    try {
      const isLiked = await toggleLike(post.photo.id, user?.id)
      updatePost(post.photo.id, (current) => ({
        ...current,
        isLiked,
        photo: { ...current.photo, likesCount: Math.max(0, current.photo.likesCount + (isLiked ? 1 : -1)) },
      }))
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not update like.')
    }
  }
  const onSave = async (post: FeedPost) => {
    try {
      const isSaved = await toggleSave(post.photo.id, user?.id)
      updatePost(post.photo.id, (current) => ({ ...current, isSaved }))
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not save this photo.')
    }
  }

  return (
    <div className="social-feed-layout">
      <section className="min-w-0">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan"><Sparkles size={14} /> Your orbit</p>
            <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">A little more perspective.</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted">Discover photographs from the community and share what you see.</p>
          </div>
          <Link to="/studio" className="inline-flex h-11 items-center gap-2 rounded-xl bg-cyan px-4 text-sm font-semibold text-[#071119] transition-transform hover:-translate-y-0.5">
            <Plus size={17} /> Create post
          </Link>
        </div>

        <div className="mb-6 flex items-center gap-2 overflow-x-auto pb-2">
          {['For you', 'Latest', 'Nature', 'Portraits', 'Travel'].map((option) => (
            <button key={option} type="button" aria-pressed={topic === option} onClick={() => setTopic(option)} className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${topic === option ? 'bg-ivory text-void' : 'border border-line text-muted hover:text-ivory'}`}>
              {option}
            </button>
          ))}
        </div>

        {loadError && <p role="alert" className="mb-4 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{loadError}</p>}
        {feedWarning && <p role="status" className="mb-4 rounded-xl border border-line bg-panel px-4 py-3 text-sm text-muted">{feedWarning}</p>}
        {loading ? (
          <div className="space-y-5" aria-label="Loading photography feed">
            {[1, 2].map((item) => <div key={item} className="h-[520px] animate-pulse rounded-3xl bg-panel" />)}
          </div>
        ) : visiblePosts.length ? (
          <div className="space-y-6">
            {visiblePosts.map((post) => (
              <FeedPostCard
                key={post.photo.id}
                post={post}
                viewerId={user?.id}
                displayName={profile?.display_name || 'You'}
                onLike={() => void onLike(post)}
                onSave={() => void onSave(post)}
                commentsOpen={activeComments === post.photo.id}
                onToggleComments={() => setActiveComments((current) => current === post.photo.id ? null : post.photo.id)}
                onCommentCount={updateCommentCount}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-line bg-panel/50 px-6 py-16 text-center">
            <Camera size={28} className="mx-auto mb-4 text-cyan" />
            <h2 className="font-display text-xl font-semibold">{posts.length ? 'No photographs in this collection yet' : 'Your feed starts here'}</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">{posts.length ? `Try another topic or return to For you.` : 'Share your first photograph or find creators to follow. New posts will appear here as your community grows.'}</p>
            <Link to="/studio" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-cyan px-4 py-2.5 text-sm font-semibold text-[#071119]"><Plus size={16} /> Share a photograph</Link>
          </div>
        )}
      </section>

      <aside className="social-feed-aside hidden space-y-5 xl:block">
        <div className="rounded-3xl border border-line bg-panel p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted">Make something today</p>
          <h2 className="mt-3 font-display text-xl font-semibold">The details others miss.</h2>
          <p className="mt-2 text-sm leading-6 text-muted">Take one familiar scene and photograph it from a new point of view.</p>
          <Link to="/studio" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-cyan hover:underline"><Camera size={16} /> Start creating</Link>
        </div>
        <div className="rounded-3xl border border-line bg-panel p-5">
          <h2 className="font-display text-lg font-semibold">A community for seeing</h2>
          <p className="mt-2 text-sm leading-6 text-muted">Follow photographers, collect the work you love, and have conversations around every frame.</p>
          <Link to="/discover" className="mt-4 inline-flex text-sm font-semibold text-cyan hover:underline">Explore ORBITAL</Link>
        </div>
        <p className="px-2 text-xs leading-5 text-muted">Your photographs stay yours. Share only the location details you choose.</p>
      </aside>
    </div>
  )
}

function FeedPostCard({
  post, viewerId, displayName, onLike, onSave, commentsOpen, onToggleComments, onCommentCount,
}: {
  post: FeedPost
  viewerId?: string
  displayName: string
  onLike: () => void
  onSave: () => void
  commentsOpen: boolean
  onToggleComments: () => void
  onCommentCount: (photoId: string, count: number) => void
}) {
  const { photo, author } = post
  const image = photo.customImageUrl || photo.thumbnailUrl
  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-panel">
      <div className="flex items-center gap-3 px-4 py-4 sm:px-5">
        <Link to={`/creators/${author.handle}`} className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-cyan/15 text-sm font-bold text-cyan">
          {author.avatarUrl ? <img src={author.avatarUrl} alt="" className="h-full w-full object-cover" /> : author.displayName.charAt(0).toUpperCase()}
        </Link>
        <div className="min-w-0 flex-1">
          <Link to={`/creators/${author.handle}`} className="block truncate text-sm font-semibold hover:text-cyan">{author.displayName}</Link>
          <p className="truncate text-xs text-muted">@{author.handle} · {formatDate(photo.capturedAt)}</p>
        </div>
        <button type="button" aria-label="More post options" className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-void"><MoreHorizontal size={19} /></button>
      </div>

      {image ? (
        <Link to={`/photos/${photo.id}`} aria-label={`Open ${photo.title}`} className="group relative block bg-void">
          <img src={image} alt={photo.imageAlt || photo.title} loading="lazy" className="mx-auto max-h-[780px] w-full object-contain transition-transform duration-500 group-hover:scale-[1.01]" />
        </Link>
      ) : (
        <div className="grid aspect-[4/3] place-items-center bg-void text-muted">Photograph unavailable</div>
      )}

      <div className="px-4 pb-4 pt-3 sm:px-5">
        <div className="flex items-center gap-1">
          <button type="button" aria-pressed={post.isLiked} onClick={onLike} aria-label={post.isLiked ? 'Unlike photograph' : 'Like photograph'} className={`grid h-10 w-10 place-items-center rounded-full transition-colors ${post.isLiked ? 'text-rose-500' : 'text-ivory hover:bg-void hover:text-rose-500'}`}>
            <Heart size={21} fill={post.isLiked ? 'currentColor' : 'none'} />
          </button>
          <button type="button" onClick={onToggleComments} aria-expanded={commentsOpen} aria-label="Show comments" className="grid h-10 w-10 place-items-center rounded-full text-ivory hover:bg-void hover:text-cyan"><MessageCircle size={20} /></button>
          <button type="button" aria-label="Share photograph" onClick={() => void navigator.clipboard?.writeText(`${window.location.origin}/photos/${photo.id}`)} className="grid h-10 w-10 place-items-center rounded-full text-ivory hover:bg-void hover:text-cyan"><Send size={19} /></button>
          <button type="button" aria-pressed={post.isSaved} onClick={onSave} aria-label={post.isSaved ? 'Remove from saved' : 'Save photograph'} className={`ml-auto grid h-10 w-10 place-items-center rounded-full transition-colors ${post.isSaved ? 'text-cyan' : 'text-ivory hover:bg-void hover:text-cyan'}`}>
            <Bookmark size={20} fill={post.isSaved ? 'currentColor' : 'none'} />
          </button>
        </div>
        <p className="mt-1 text-sm font-semibold">{photo.likesCount.toLocaleString()} {photo.likesCount === 1 ? 'like' : 'likes'}</p>
        <p className="mt-2 text-sm leading-6">
          <span className="mr-2 font-semibold">{photo.title}</span>
          {photo.caption && <span className="text-muted">{photo.caption}</span>}
        </p>
        {(photo.categoryTag || photo.tags.length > 0) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {[photo.categoryTag, ...photo.tags].filter(Boolean).slice(0, 5).map((tag) => <span key={tag} className="rounded-full bg-void px-3 py-1 text-[11px] text-muted">#{tag}</span>)}
          </div>
        )}
        {post.commentsCount > 0 && !commentsOpen && <button type="button" onClick={onToggleComments} className="mt-3 text-sm text-muted hover:text-ivory">View all {post.commentsCount} comments</button>}
        {commentsOpen && <CommentsPanel photoId={photo.id} viewerId={viewerId} displayName={displayName} onCount={onCommentCount} />}
      </div>
    </article>
  )
}

function CommentsPanel({ photoId, viewerId, displayName, onCount }: { photoId: string; viewerId?: string; displayName: string; onCount: (photoId: string, count: number) => void }) {
  const [comments, setComments] = useState<FeedComment[]>([])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    void fetchComments(photoId).then((result) => {
      if (active) {
        setComments(result)
        onCount(photoId, result.length)
      }
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load comments.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [photoId, viewerId, onCount])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    try {
      const comment = await addComment(photoId, draft, viewerId, displayName)
      const next = [...comments, comment]
      setComments(next)
      setDraft('')
      onCount(photoId, next.length)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not post comment.')
    }
  }

  return (
    <div className="mt-4 border-t border-line pt-3">
      {loading ? <p className="py-2 text-xs text-muted">Loading comments…</p> : comments.slice(-5).map((comment) => (
        <p key={comment.id} className="py-1.5 text-sm leading-5"><span className="mr-2 font-semibold">{comment.displayName}</span><span className="text-muted">{comment.content}</span></p>
      ))}
      {error && <p role="alert" className="py-2 text-xs text-danger">{error}</p>}
      <form onSubmit={(event) => void submit(event)} className="mt-2 flex items-center gap-2">
        <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={2000} placeholder="Add a comment…" className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-muted" aria-label="Write a comment" />
        <button type="submit" disabled={!draft.trim()} className="text-sm font-semibold text-cyan disabled:opacity-40">Post</button>
      </form>
    </div>
  )
}

function formatDate(value: string) {
  if (!value) return 'Photography'
  const date = new Date(value)
  if (Number.isNaN(date.valueOf())) return value
  const days = Math.floor((Date.now() - date.valueOf()) / 86_400_000)
  return days < 1 ? 'Today' : days < 7 ? `${days}d ago` : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
