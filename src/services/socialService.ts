import { creators } from '@/data/creators'
import { photos } from '@/data/photos'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'
import { getLocalUserPhotos } from '@/services/photoService'
import type { Database } from '@/types/database'
import type { Photo } from '@/types/models'

const LOCAL_LIKES_KEY = 'orbital.social.likes'
const LOCAL_SAVES_KEY = 'orbital.social.saves'
const LOCAL_COMMENTS_KEY = 'orbital.social.comments'

type PhotoRow = Database['public']['Tables']['photos']['Row']
export type FeedComment = {
  id: string
  photoId: string
  userId: string
  displayName: string
  avatarUrl?: string | null
  content: string
  createdAt: string
}
export type FeedPost = {
  photo: Photo
  author: { userId: string; displayName: string; handle: string; avatarUrl?: string | null }
  isLiked: boolean
  isSaved: boolean
  commentsCount: number
}
export type FeedResult = { posts: FeedPost[]; warning?: string }

function getLocalSet(key: string): string[] {
  try {
    const stored = localStorage.getItem(key)
    const parsed: unknown = stored ? JSON.parse(stored) : []
    return Array.isArray(parsed) && parsed.every((value) => typeof value === 'string') ? parsed : []
  } catch {
    return []
  }
}

function setLocalSet(key: string, values: string[]) {
  localStorage.setItem(key, JSON.stringify(values))
}

function mapRow(row: PhotoRow): Photo {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    discipline: row.discipline,
    caption: row.caption || '',
    categoryTag: row.category || row.category_tag || undefined,
    tags: row.tags || [],
    location: row.allow_location_sharing ? row.location_name || '' : '',
    capturedAt: row.captured_at || '',
    camera: row.camera || '',
    optics: row.optics || '',
    exposure: row.exposure || '',
    creatorId: row.user_id,
    unsplashId: '',
    customImageUrl: row.image_url,
    storagePath: row.storage_path || undefined,
    storageBucket: row.storage_bucket || 'photos',
    thumbnailUrl: row.thumbnail_url || undefined,
    imageAlt: row.title,
    width: row.width || 1600,
    height: row.height || 1200,
    featured: row.featured,
    sample: 'USER',
    likesCount: row.likes_count,
    viewsCount: row.views_count,
    status: row.status,
    license: row.license,
  }
}

export async function fetchFeed(viewerId?: string): Promise<FeedResult> {
  if (isSupabaseConfigured()) {
    const { data: rows, error } = await supabase
      .from('photos')
      .select('*')
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(40)
    if (error) throw new Error(error.message)

    const photoRows = (rows || []) as PhotoRow[]
    const userIds = [...new Set(photoRows.map((row) => row.user_id))]
    const photoIds = photoRows.map((row) => row.id)
    const [profileResult, likeResult, saveResult, commentResult] = await Promise.all([
      userIds.length
        ? supabase.from('profiles').select('user_id,display_name,handle,avatar_url').in('user_id', userIds)
        : Promise.resolve({ data: [], error: null }),
      photoIds.length ? supabase.from('photo_likes').select('photo_id,user_id').in('photo_id', photoIds) : Promise.resolve({ data: [], error: null }),
      viewerId && photoIds.length
        ? supabase.from('favorites').select('photo_id').eq('user_id', viewerId).in('photo_id', photoIds)
        : Promise.resolve({ data: [], error: null }),
      photoIds.length
        ? supabase.from('comments').select('photo_id').in('photo_id', photoIds)
        : Promise.resolve({ data: [], error: null }),
    ])
    const warnings = [
      profileResult.error && 'Profile details',
      likeResult.error && 'Likes',
      saveResult.error && 'Saved status',
      commentResult.error && 'Comments',
    ].filter(Boolean)

    const profileById = new Map((profileResult.data || []).map((profile) => [profile.user_id, profile]))
    const likedIds = new Set((likeResult.data || []).filter((like) => like.user_id === viewerId).map((like) => like.photo_id))
    const savedIds = new Set((saveResult.data || []).map((saved) => saved.photo_id))
    const likeCounts = new Map<string, number>()
    for (const like of likeResult.data || []) likeCounts.set(like.photo_id, (likeCounts.get(like.photo_id) || 0) + 1)
    const commentCounts = new Map<string, number>()
    for (const comment of commentResult.data || []) {
      commentCounts.set(comment.photo_id, (commentCounts.get(comment.photo_id) || 0) + 1)
    }

    const posts = await Promise.all(photoRows.map(async (row) => {
      const profile = profileById.get(row.user_id)
      const photo = mapRow(row)
      if (photo.storageBucket === 'private-photos' && photo.storagePath) {
        const { data, error } = await supabase.storage.from('private-photos').createSignedUrl(photo.storagePath, 60 * 60)
        if (error) throw new Error(error.message)
        photo.customImageUrl = data.signedUrl
      }
      photo.likesCount = Math.max(row.likes_count || 0, likeCounts.get(row.id) || 0)
      return {
        photo,
        author: {
          userId: row.user_id,
          displayName: profile?.display_name || 'ORBITAL member',
          handle: profile?.handle || 'member',
          avatarUrl: profile?.avatar_url,
        },
        isLiked: likedIds.has(row.id),
        isSaved: savedIds.has(row.id),
        commentsCount: commentCounts.get(row.id) || 0,
      }
    }))
    return {
      posts,
      warning: warnings.length
        ? `${warnings.join(', ')} could not be loaded. Photographs are still shown.`
        : undefined,
    }
  }

  const fixtureCreators = new Map(creators.map((creator) => [creator.id, creator]))
  const entries = [...getLocalUserPhotos(), ...photos].filter((photo) => photo.status === 'published' || photo.status === undefined)
  const comments = getLocalComments()
  return { posts: entries.map((photo) => {
    const author = fixtureCreators.get(photo.creatorId)
    return {
      photo,
      author: {
        userId: photo.userId || photo.creatorId,
        displayName: author?.displayName || 'Your photography',
        handle: author?.handle || 'you',
        avatarUrl: author?.avatarUrl,
      },
      isLiked: getLocalSet(LOCAL_LIKES_KEY).includes(photo.id),
      isSaved: getLocalSet(LOCAL_SAVES_KEY).includes(photo.id),
      commentsCount: comments.filter((comment) => comment.photoId === photo.id).length,
    }
  }) }
}

export async function toggleLike(photoId: string, viewerId?: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    if (!viewerId) throw new Error('Sign in to like photographs.')
    const { data: existing, error: lookupError } = await supabase
      .from('photo_likes')
      .select('photo_id')
      .eq('photo_id', photoId)
      .eq('user_id', viewerId)
      .maybeSingle()
    if (lookupError) throw new Error(lookupError.message)
    if (existing) {
      const { error } = await supabase.from('photo_likes').delete().eq('photo_id', photoId).eq('user_id', viewerId)
      if (error) throw new Error(error.message)
      return false
    }
    const { error } = await supabase.from('photo_likes').insert({ photo_id: photoId, user_id: viewerId })
    if (error) throw new Error(error.message)
    return true
  }

  const liked = getLocalSet(LOCAL_LIKES_KEY)
  const next = liked.includes(photoId) ? liked.filter((id) => id !== photoId) : [...liked, photoId]
  setLocalSet(LOCAL_LIKES_KEY, next)
  return next.includes(photoId)
}

export async function toggleSave(photoId: string, viewerId?: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    if (!viewerId) throw new Error('Sign in to save photographs.')
    const { data: existing, error: lookupError } = await supabase
      .from('favorites')
      .select('id')
      .eq('photo_id', photoId)
      .eq('user_id', viewerId)
      .maybeSingle()
    if (lookupError) throw new Error(lookupError.message)
    if (existing) {
      const { error } = await supabase.from('favorites').delete().eq('id', existing.id)
      if (error) throw new Error(error.message)
      return false
    }
    const { error } = await supabase.from('favorites').insert({ photo_id: photoId, user_id: viewerId })
    if (error) throw new Error(error.message)
    return true
  }

  const saved = getLocalSet(LOCAL_SAVES_KEY)
  const next = saved.includes(photoId) ? saved.filter((id) => id !== photoId) : [...saved, photoId]
  setLocalSet(LOCAL_SAVES_KEY, next)
  return next.includes(photoId)
}

export async function fetchComments(photoId: string): Promise<FeedComment[]> {
  if (isSupabaseConfigured()) {
    const { data, error } = await supabase
      .from('comments')
      .select('id,photo_id,user_id,content,created_at')
      .eq('photo_id', photoId)
      .order('created_at', { ascending: true })
    if (error) throw new Error(error.message)
    const comments = data || []
    const userIds = [...new Set(comments.map((comment) => comment.user_id))]
    const profiles = userIds.length
      ? await supabase.from('profiles').select('user_id,display_name,avatar_url').in('user_id', userIds)
      : { data: [], error: null }
    if (profiles.error) throw new Error(profiles.error.message)
    const profileById = new Map((profiles.data || []).map((profile) => [profile.user_id, profile]))
    return comments.map((comment) => ({
      id: comment.id,
      photoId: comment.photo_id,
      userId: comment.user_id,
      displayName: profileById.get(comment.user_id)?.display_name || 'ORBITAL member',
      avatarUrl: profileById.get(comment.user_id)?.avatar_url,
      content: comment.content,
      createdAt: comment.created_at,
    }))
  }
  return getLocalComments().filter((comment) => comment.photoId === photoId)
}

export async function addComment(photoId: string, content: string, viewerId?: string, displayName = 'You'): Promise<FeedComment> {
  const trimmed = content.trim()
  if (!trimmed) throw new Error('Write a comment before posting.')
  if (isSupabaseConfigured()) {
    if (!viewerId) throw new Error('Sign in to comment.')
    const { data, error } = await supabase
      .from('comments')
      .insert({ photo_id: photoId, user_id: viewerId, content: trimmed })
      .select('id,photo_id,user_id,content,created_at')
      .single()
    if (error) throw new Error(error.message)
    return {
      id: data.id,
      photoId: data.photo_id,
      userId: data.user_id,
      displayName,
      content: data.content,
      createdAt: data.created_at,
    }
  }

  const comment: FeedComment = {
    id: crypto.randomUUID(),
    photoId,
    userId: viewerId || 'local-visitor',
    displayName,
    content: trimmed,
    createdAt: new Date().toISOString(),
  }
  localStorage.setItem(LOCAL_COMMENTS_KEY, JSON.stringify([...getLocalComments(), comment]))
  return comment
}

function getLocalComments(): FeedComment[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(LOCAL_COMMENTS_KEY) || '[]')
    return Array.isArray(parsed) ? parsed as FeedComment[] : []
  } catch {
    return []
  }
}
