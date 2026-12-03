import { Bell, Bookmark, Compass, Home, LogOut, MessageCircle, Moon, Plus, Search, Sun, Users, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ProfileSearch } from '@/components/layout/ProfileSearch'
import { useAuth } from '@/context/AuthContext'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/lib/cn'

const navigation = [
  { label: 'Home', to: '/', icon: Home, end: true },
  { label: 'Discover', to: '/discover', icon: Compass },
  { label: 'Friends', to: '/friends', icon: Users },
  { label: 'Messages', to: '/messages', icon: MessageCircle },
  { label: 'Saved', to: '/saved', icon: Bookmark },
  { label: 'Notifications', to: '/notifications', icon: Bell },
]

function getTheme() {
  try {
    return localStorage.getItem('orbital.theme') === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

export function AppShell() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user, profile, signOut } = useAuth()
  const [theme, setTheme] = useState<'dark' | 'light'>(getTheme)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [sidebarMenuOpen, setSidebarMenuOpen] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
  const topProfileRef = useRef<HTMLDivElement>(null)
  const sidebarProfileRef = useRef<HTMLDivElement>(null)
  useDocumentTitle('ORBITAL — Photography, shared')

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('orbital.theme', theme)
    } catch {
      // The selected theme remains active for this page view.
    }
  }, [theme])

  useEffect(() => {
    setProfileMenuOpen(false)
    setSidebarMenuOpen(false)
    setMobileSearchOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!profileMenuOpen && !sidebarMenuOpen) return
    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target as Node
      if (!topProfileRef.current?.contains(target)) setProfileMenuOpen(false)
      if (!sidebarProfileRef.current?.contains(target)) setSidebarMenuOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick)
  }, [profileMenuOpen, sidebarMenuOpen])

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false)
        setSidebarMenuOpen(false)
        setMobileSearchOpen(false)
      }
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [])

  const toggleTheme = () => setTheme((current) => current === 'dark' ? 'light' : 'dark')
  const handleSignOut = async () => {
    const result = await signOut()
    if (result.error) {
      setSignOutError(result.error)
      return
    }
    setProfileMenuOpen(false)
    setSidebarMenuOpen(false)
    navigate('/')
  }

  const avatar = profile?.avatar_url
  const displayName = profile?.display_name || user?.email?.split('@')[0] || 'Your profile'
  const profilePath = profile?.handle ? `/creators/${profile.handle}` : '/auth'

  return (
    <div className="social-shell min-h-dvh bg-void text-ivory">
      <aside className="social-sidebar fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-line bg-void px-5 py-7 lg:flex">
        <NavLink to="/" end className="mb-10 inline-flex items-center gap-3 px-2">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-cyan text-[#071119]">
            <span className="font-display text-sm font-bold tracking-tighter">OR</span>
          </span>
          <span>
            <span className="block font-display text-xl font-bold tracking-[0.12em]">ORBITAL</span>
            <span className="block text-[10px] tracking-[0.18em] text-muted">PHOTOGRAPHY, SHARED</span>
          </span>
        </NavLink>

        <NavLink to="/studio" className="mb-8 flex h-12 items-center justify-center gap-2 rounded-xl bg-cyan px-4 font-semibold text-[#071119] transition-transform hover:-translate-y-0.5">
          <Plus size={18} />
          Create post
        </NavLink>

        <nav className="space-y-1" aria-label="Main navigation">
          {navigation.map(({ label, to, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => cn(
                'flex h-12 items-center gap-3 rounded-xl px-4 text-sm font-medium transition-colors',
                isActive ? 'bg-panel text-ivory' : 'text-muted hover:bg-panel/70 hover:text-ivory',
              )}
            >
              {({ isActive }) => (
                <>
                  <Icon size={19} className={isActive ? 'text-cyan' : ''} />
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto space-y-3">
          <button type="button" onClick={toggleTheme} className="flex h-11 w-full items-center gap-3 rounded-xl px-4 text-sm text-muted transition-colors hover:bg-panel hover:text-ivory">
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            {theme === 'dark' ? 'Light appearance' : 'Dark appearance'}
          </button>
          {user ? (
            <div ref={sidebarProfileRef} className="relative border-t border-line pt-4">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={sidebarMenuOpen}
                onClick={() => setSidebarMenuOpen((open) => !open)}
                className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-panel"
              >
                <Avatar name={displayName} src={avatar} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{displayName}</span>
                  <span className="block truncate text-xs text-muted">@{profile?.handle || 'member'}</span>
                </span>
                {sidebarMenuOpen ? <X size={15} className="text-muted" /> : <span className="text-muted">···</span>}
              </button>
              {sidebarMenuOpen && (
                <div role="menu" className="absolute bottom-full left-0 mb-2 w-full rounded-xl border border-line bg-panel p-2 shadow-glass">
                  {signOutError && <p role="alert" className="px-3 py-2 text-xs text-danger">{signOutError}</p>}
                  <NavLink role="menuitem" to={profilePath} onClick={() => setSidebarMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm hover:bg-void">View profile</NavLink>
                  <button type="button" role="menuitem" onClick={() => void handleSignOut()} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-danger hover:bg-void">
                    <LogOut size={15} /> Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <NavLink to="/auth" className="flex h-12 items-center justify-center rounded-xl border border-line text-sm font-semibold hover:border-cyan/50">Sign in</NavLink>
          )}
        </div>
      </aside>

      <div className="min-h-dvh lg:pl-[248px]">
        <header className="social-topbar sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-line bg-void/90 px-4 backdrop-blur-xl sm:px-7 lg:px-10">
          <NavLink to="/" className="flex items-center gap-2 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-cyan font-display text-xs font-bold text-[#071119]">OR</span>
            <span className="font-display font-bold tracking-[0.12em]">ORBITAL</span>
          </NavLink>
          <div className="hidden max-w-xl flex-1 lg:block">
            <ProfileSearch wide />
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <button type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} className="grid h-10 w-10 place-items-center rounded-xl text-muted transition-colors hover:bg-panel hover:text-ivory">
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button type="button" onClick={() => setMobileSearchOpen((open) => !open)} aria-label="Search profiles" className="grid h-10 w-10 place-items-center rounded-xl text-muted hover:bg-panel hover:text-ivory lg:hidden">
              {mobileSearchOpen ? <X size={18} /> : <Search size={18} />}
            </button>
            {user ? (
              <div ref={topProfileRef} className="relative">
                <button type="button" aria-haspopup="menu" aria-expanded={profileMenuOpen} onClick={() => setProfileMenuOpen((open) => !open)} className="rounded-full ring-offset-2 ring-offset-void transition hover:ring-2 hover:ring-cyan">
                  <Avatar name={displayName} src={avatar} />
                </button>
                {profileMenuOpen && (
                  <div role="menu" className="absolute right-0 top-full mt-3 w-56 rounded-2xl border border-line bg-panel p-2 shadow-glass">
                    <div className="border-b border-line px-3 py-2">
                      <p className="truncate text-sm font-semibold">{displayName}</p>
                      <p className="truncate text-xs text-muted">{user.email}</p>
                    </div>
                    {signOutError && <p role="alert" className="px-3 py-2 text-xs text-danger">{signOutError}</p>}
                    <NavLink role="menuitem" to={profilePath} onClick={() => setProfileMenuOpen(false)} className="mt-1 block rounded-lg px-3 py-2 text-sm hover:bg-void">View profile</NavLink>
                    <button type="button" role="menuitem" onClick={() => void handleSignOut()} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-danger hover:bg-void">
                      <LogOut size={15} /> Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <NavLink to="/auth" className="rounded-xl bg-cyan px-4 py-2 text-sm font-semibold text-[#071119]">Sign in</NavLink>
            )}
          </div>
          {mobileSearchOpen && <div className="absolute inset-x-0 top-full border-b border-line bg-void px-4 py-3 lg:hidden"><ProfileSearch compact /></div>}
        </header>

        <main id="main-content" className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-7 sm:px-7 lg:px-10 lg:pb-10">
          <Outlet />
        </main>
      </div>

      <nav className="social-mobile-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-line bg-void/95 px-1 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2 backdrop-blur-xl lg:hidden" aria-label="Mobile navigation">
        {navigation.map(({ label, to, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => cn('flex flex-col items-center gap-1 py-1 text-[10px]', isActive ? 'text-cyan' : 'text-muted')}>
            <Icon size={20} />{label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

function Avatar({ name, src }: { name: string; src?: string | null }) {
  return src
    ? <img src={src} alt="" className="h-10 w-10 rounded-full border border-line object-cover" />
    : <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-cyan/15 text-sm font-bold text-cyan">{name.charAt(0).toUpperCase()}</span>
}
