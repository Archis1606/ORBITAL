import { Compass, Search, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { fetchFeed, type FeedPost } from '@/services/socialService'

export function DiscoverPage() {
  const { user } = useAuth()
  const [posts, setPosts] = useState<FeedPost[]>([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [warning, setWarning] = useState('')
  useDocumentTitle('Discover — ORBITAL')

  useEffect(() => {
    let active = true
    void fetchFeed(user?.id).then((result) => {
      if (active) {
        setPosts(result.posts)
        setWarning(result.warning || '')
      }
    })
      .catch((result: unknown) => { if (active) setError(result instanceof Error ? result.message : 'Could not load discovery.') })
    return () => { active = false }
  }, [user?.id])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return posts
    return posts.filter(({ photo, author }) =>
      [photo.title, photo.caption, photo.categoryTag, ...photo.tags, author.displayName, author.handle]
        .some((value) => value?.toLowerCase().includes(query)),
    )
  }, [posts, search])

  return (
    <section>
      <header className="mx-auto mb-8 max-w-3xl text-center">
        <p className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan"><Compass size={14} /> Explore</p>
        <h1 className="font-display text-3xl font-semibold sm:text-5xl">Find your next point of view.</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-muted">Explore photography and creators from across the ORBITAL community.</p>
        <label className="relative mt-6 block">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search photographs, tags, or creators" className="h-12 w-full rounded-2xl border border-line bg-panel pl-11 pr-4 text-sm outline-none transition focus:border-cyan/60" />
        </label>
      </header>
      {error && <p role="alert" className="mb-5 text-center text-sm text-danger">{error}</p>}
      {warning && <p role="status" className="mb-5 rounded-xl border border-line bg-panel px-4 py-3 text-sm text-muted">{warning}</p>}
      {filtered.length ? (
        <div className="social-discover-grid">
          {filtered.map(({ photo, author }) => {
            const image = photo.customImageUrl || photo.thumbnailUrl
            return (
              <Link key={photo.id} to={`/photos/${photo.id}`} className="social-discover-card group relative block overflow-hidden rounded-2xl bg-panel">
                {image && <img src={image} alt={photo.imageAlt || photo.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-90" />
                <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                  <p className="truncate text-sm font-semibold">{photo.title}</p>
                  <p className="mt-1 truncate text-xs text-white/75">{author.displayName} · {photo.categoryTag || 'Photography'}</p>
                </div>
              </Link>
            )
          })}
        </div>
      ) : (
        <div className="rounded-3xl border border-dashed border-line bg-panel/50 px-6 py-16 text-center">
          <Sparkles size={26} className="mx-auto mb-4 text-cyan" />
          <h2 className="font-display text-xl font-semibold">{search ? 'Nothing found yet' : 'The community gallery is ready for its first post'}</h2>
          <p className="mt-2 text-sm text-muted">{search ? 'Try another name, title, or tag.' : 'Share a photograph to start the discovery feed.'}</p>
        </div>
      )}
    </section>
  )
}
