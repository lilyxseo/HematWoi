import process from 'node:process'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'

describe('supabase client env handling', () => {
  const originalWarn = console.warn

  beforeEach(() => {
    vi.resetModules()
    vi.doUnmock('@supabase/supabase-js')
    console.warn = vi.fn()
    const env = globalThis.process?.env
    if (env) {
      delete env.VITE_SUPABASE_URL
      delete env.VITE_SUPABASE_PUBLISHABLE_KEY
      delete env.VITE_SUPABASE_ANON_KEY
    }
  })

  afterEach(() => {
    vi.resetModules()
    vi.doUnmock('@supabase/supabase-js')
    console.warn = originalWarn
    vi.restoreAllMocks()
  })

  it('falls back to VITE_SUPABASE_ANON_KEY when publishable key is missing', async () => {
    const env = globalThis.process?.env
    if (!env) throw new Error('process.env tidak tersedia dalam lingkungan pengujian')
    env.VITE_SUPABASE_URL = 'http://localhost'
    env.VITE_SUPABASE_ANON_KEY = 'anon-key'

    const createClient = vi.fn(() => ({}))
    vi.doMock('@supabase/supabase-js', () => ({ createClient }))

    await import('./supabase.js')

    expect(createClient).toHaveBeenCalledWith('http://localhost', 'anon-key', {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
        flowType: 'pkce',
      },
    })
    expect(console.warn).not.toHaveBeenCalled()
  })
  it('rejects a service_role key in the frontend bundle', async () => {
    const payload = Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url')
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co'
    process.env.VITE_SUPABASE_ANON_KEY = `eyJhbGciOiJIUzI1NiJ9.${payload}.signature`
    const client = await import('./supabase.js')
    expect(client.isSupabaseConfigured).toBe(false)
    expect(client.SUPABASE_ANON_KEY).toBeUndefined()
    expect(console.warn).toHaveBeenCalled()
  })

  it('rejects a secret key in the frontend bundle', async () => {
    process.env.VITE_SUPABASE_URL = 'https://example.supabase.co'
    process.env.VITE_SUPABASE_ANON_KEY = 'sb_secret_example'
    const client = await import('./supabase.js')
    expect(client.isSupabaseConfigured).toBe(false)
  })

  it.each([undefined, 'https://<project>.supabase.co', 'not-a-url', 'javascript:alert(1)'])(
    'keeps local startup available with invalid URL %s', async (url) => {
      if (url) process.env.VITE_SUPABASE_URL = url
      process.env.VITE_SUPABASE_ANON_KEY = 'test-key'
      const client = await import('./supabase.js')
      expect(client.isSupabaseConfigured).toBe(false)
      expect(client.supabase).toBeDefined()
      expect(client.SUPABASE_URL).toBeUndefined()
      expect(console.warn).toHaveBeenCalled()
    },
  )

})
