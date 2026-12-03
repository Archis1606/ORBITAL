import { createBrowserRouter } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, lazy: async () => ({ Component: (await import('@/pages/HomePage')).HomePage }) },
      { path: 'archive', lazy: async () => ({ Component: (await import('@/pages/ArchivePage')).ArchivePage }) },
      { path: 'astrophotography', lazy: async () => ({ Component: (await import('@/pages/AstrophotographyPage')).AstrophotographyPage }) },
      { path: 'aviation', lazy: async () => ({ Component: (await import('@/pages/AviationPage')).AviationPage }) },
      { path: 'photos/:photoId', lazy: async () => ({ Component: (await import('@/pages/PhotoDetailPage')).PhotoDetailPage }) },
      { path: 'auth', lazy: async () => ({ Component: (await import('@/pages/AuthPage')).AuthPage }) },
      { path: 'creators/:handle', lazy: async () => ({ Component: (await import('@/pages/ProfilePage')).ProfilePage }) },
      { path: 'studio', lazy: async () => ({ Component: (await import('@/pages/UploadStudioPage')).UploadStudioPage }) },
      { path: 'favorites', lazy: async () => ({ Component: (await import('@/pages/FavoritesPage')).FavoritesPage }) },
      { path: 'saved', lazy: async () => ({ Component: (await import('@/pages/FavoritesPage')).FavoritesPage }) },
      { path: 'discover', lazy: async () => ({ Component: (await import('@/pages/DiscoverPage')).DiscoverPage }) },
      { path: 'friends', lazy: async () => ({ Component: (await import('@/pages/FriendsPage')).FriendsPage }) },
      { path: 'messages', lazy: async () => ({ Component: (await import('@/pages/MessagesPage')).MessagesPage }) },
      { path: 'notifications', lazy: async () => ({ Component: (await import('@/pages/NotificationsPage')).NotificationsPage }) },
      { path: '*', lazy: async () => ({ Component: (await import('@/pages/NotFoundPage')).NotFoundPage }) },
    ],
  },
])
