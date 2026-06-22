import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anon = import.meta.env.VITE_SUPABASE_ANON

export const SB_ENABLED = Boolean(url && anon)

export const supabase = SB_ENABLED
  ? createClient(url, anon, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        storageKey: 'budget-app-auth',
      },
    })
  : null
