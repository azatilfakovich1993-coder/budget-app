import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { supabase, SB_ENABLED } from '../supabase/client'
import { nameToLoginEmail } from '../lib/translit'
import { DEFAULT_CATEGORIES } from '../data/defaultCategories'
import { localBackend } from '../local/localBackend'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!SB_ENABLED) {
      const local = localBackend.getSession()
      setSession(local ? { user: local.user } : null)
      setProfile(local ? local.profile : null)
      setLoading(false)
      return
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!SB_ENABLED) return
    if (!session) {
      setProfile(null)
      return
    }
    supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .maybeSingle()
      .then(({ data }) => setProfile(data))
  }, [session])

  async function register(name, pin) {
    if (!SB_ENABLED) {
      const local = await localBackend.register(name, pin)
      setSession({ user: local.user })
      setProfile(local.profile)
      return local
    }
    const email = nameToLoginEmail(name)
    const { data, error } = await supabase.auth.signUp({
      email,
      password: pin,
      options: { data: { display_name: name.trim() } },
    })
    if (error) {
      if (error.message?.toLowerCase().includes('already')) {
        throw new Error('Это имя уже занято, выбери другое')
      }
      throw error
    }
    const userId = data.user.id
    await supabase.from('profiles').insert({ id: userId, display_name: name.trim() })
    await supabase
      .from('categories')
      .insert(DEFAULT_CATEGORIES.map((c) => ({ ...c, user_id: userId })))
    setSession(data.session)
    return data
  }

  async function login(name, pin) {
    if (!SB_ENABLED) {
      const local = await localBackend.login(name, pin)
      setSession({ user: local.user })
      setProfile(local.profile)
      return local
    }
    const email = nameToLoginEmail(name)
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: pin })
    if (error) {
      throw new Error('Неверное имя или PIN')
    }
    setSession(data.session)
    return data
  }

  async function updateIncomeSettings(amount, incomeDay) {
    if (!SB_ENABLED) {
      const updated = localBackend.setIncomeSettings(session.user.id, { amount, incomeDay })
      setProfile(updated)
      return updated
    }
    const { data, error } = await supabase
      .from('profiles')
      .update({ expected_monthly_income: amount, income_day: incomeDay })
      .eq('id', session.user.id)
      .select()
      .single()
    if (error) throw error
    setProfile(data)
    return data
  }

  async function logout() {
    if (!SB_ENABLED) {
      localBackend.logout()
      setSession(null)
      setProfile(null)
      return
    }
    await supabase.auth.signOut()
    setSession(null)
  }

  const value = useMemo(
    () => ({ session, profile, loading, register, login, logout, updateIncomeSettings }),
    [session, profile, loading],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
