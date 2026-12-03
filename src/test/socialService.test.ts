import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: () => false,
  supabase: {},
}))

import { addComment, fetchComments, toggleLike, toggleSave } from '@/services/socialService'

describe('local social interactions', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('crypto', { randomUUID: () => 'comment-test-id' })
  })

  it('persists and toggles likes and saved photos', async () => {
    expect(await toggleLike('photo-1')).toBe(true)
    expect(await toggleLike('photo-1')).toBe(false)
    expect(await toggleSave('photo-1')).toBe(true)
    expect(await toggleSave('photo-1')).toBe(false)
    expect(JSON.parse(localStorage.getItem('orbital.social.likes') || '[]')).toEqual([])
    expect(JSON.parse(localStorage.getItem('orbital.social.saves') || '[]')).toEqual([])
  })

  it('stores comments and rejects blank submissions', async () => {
    await expect(addComment('photo-1', '   ')).rejects.toThrow('Write a comment before posting.')
    await addComment('photo-1', 'Love this light.', 'member-1', 'Alex')
    await expect(fetchComments('photo-1')).resolves.toMatchObject([
      { photoId: 'photo-1', content: 'Love this light.', displayName: 'Alex' },
    ])
  })
})
