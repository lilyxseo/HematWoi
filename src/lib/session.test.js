import { beforeEach, describe, expect, it, vi } from 'vitest'

const getUser = vi.hoisted(() => vi.fn())

vi.mock('./supabase', () => ({
  supabase: {
    auth: {
      getUser,
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      getSession: vi.fn(),
    },
  },
}))

import { clearCachedUser, getCurrentUserId } from './session.js'

describe('getCurrentUserId', () => {
  beforeEach(() => {
    clearCachedUser()
    getUser.mockReset()
  })

  it('mengembalikan null untuk tamu tanpa sesi, bukan melempar "Auth session missing!"', async () => {
    const error = new Error('Auth session missing!')
    error.name = 'AuthSessionMissingError'
    getUser.mockResolvedValue({ data: { user: null }, error })

    await expect(getCurrentUserId()).resolves.toBeNull()
  })

  it('mengembalikan id pengguna yang sudah masuk', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null })

    await expect(getCurrentUserId()).resolves.toBe('user-1')
  })

  it('tetap melempar error auth lain', async () => {
    getUser.mockResolvedValue({
      data: { user: null },
      error: new Error('Network request failed'),
    })

    await expect(getCurrentUserId()).rejects.toThrow('Network request failed')
  })
})
