import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase, SB_ENABLED } from '../supabase/client'
import { useAuth } from './AuthContext'
import { localBackend } from '../local/localBackend'

const DataContext = createContext(null)

export function DataProvider({ children }) {
  const { session } = useAuth()
  const [categories, setCategories] = useState([])
  const [transactions, setTransactions] = useState([])
  const [goals, setGoals] = useState([])
  const [credits, setCredits] = useState([])
  const [loading, setLoading] = useState(true)

  const refetch = useCallback(async () => {
    if (!session) return
    setLoading(true)
    if (!SB_ENABLED) {
      const { categories: cats, transactions: txs, goals: gls, credits: crs } = localBackend.fetchData(
        session.user.id,
      )
      setCategories(cats)
      setTransactions(txs)
      setGoals(gls)
      setCredits(crs)
      setLoading(false)
      return
    }
    const [categoriesRes, transactionsRes, goalsRes, creditsRes] = await Promise.all([
      supabase
        .from('categories')
        .select('*')
        .order('type')
        .order('sort_order'),
      supabase
        .from('transactions')
        .select('*, category:categories(*), goal:goals(*), credit:credits(*)')
        .order('occurred_at', { ascending: false })
        .limit(500),
      supabase.from('goals').select('*').order('created_at'),
      supabase.from('credits').select('*, category:categories(*)').order('created_at'),
    ])
    setCategories(categoriesRes.data ?? [])
    setTransactions(transactionsRes.data ?? [])
    setGoals(goalsRes.data ?? [])
    setCredits(creditsRes.data ?? [])
    setLoading(false)
  }, [session])

  useEffect(() => {
    if (session) refetch()
    else {
      setCategories([])
      setTransactions([])
      setGoals([])
      setCredits([])
    }
  }, [session, refetch])

  const addTransaction = useCallback(
    async ({ type, amount, categoryId, goalId, creditId, note }) => {
      if (!SB_ENABLED) {
        const tx = localBackend.addTransaction(session.user.id, {
          type,
          amount,
          categoryId,
          goalId,
          creditId,
          note,
        })
        setTransactions((prev) => [tx, ...prev])
        return tx
      }
      const { data, error } = await supabase
        .from('transactions')
        .insert({
          user_id: session.user.id,
          type,
          amount,
          category_id: categoryId ?? null,
          goal_id: goalId ?? null,
          credit_id: creditId ?? null,
          note: note || null,
        })
        .select('*, category:categories(*), goal:goals(*), credit:credits(*)')
        .single()
      if (error) throw error
      setTransactions((prev) => [data, ...prev])
      return data
    },
    [session],
  )

  const addCategory = useCallback(
    async ({ name, type, icon, isEssential }) => {
      if (!SB_ENABLED) {
        const cat = localBackend.addCategory(session.user.id, { name, type, icon, isEssential })
        setCategories((prev) => [...prev, cat])
        return cat
      }
      const sortOrder = categories.filter((c) => c.type === type).length
      const { data, error } = await supabase
        .from('categories')
        .insert({
          user_id: session.user.id,
          name,
          type,
          icon: icon || '💸',
          is_essential: Boolean(isEssential),
          sort_order: sortOrder,
        })
        .select()
        .single()
      if (error) throw error
      setCategories((prev) => [...prev, data])
      return data
    },
    [session, categories],
  )

  const updateCategory = useCallback(
    async ({ id, name, icon, isEssential }) => {
      if (!SB_ENABLED) {
        const cat = localBackend.updateCategory(session.user.id, { id, name, icon, isEssential })
        setCategories((prev) => prev.map((c) => (c.id === id ? cat : c)))
        await refetch()
        return cat
      }
      const { data, error } = await supabase
        .from('categories')
        .update({ name, icon, is_essential: Boolean(isEssential) })
        .eq('id', id)
        .select()
        .single()
      if (error) throw error
      setCategories((prev) => prev.map((c) => (c.id === id ? data : c)))
      await refetch()
      return data
    },
    [session, refetch],
  )

  const deleteCategory = useCallback(
    async (id) => {
      if (!SB_ENABLED) {
        localBackend.deleteCategory(session.user.id, id)
        await refetch()
        return
      }
      const { error } = await supabase.from('categories').delete().eq('id', id)
      if (error) throw error
      await refetch()
    },
    [session, refetch],
  )

  const addGoal = useCallback(
    async ({ title, icon, targetAmount, targetDate }) => {
      if (!SB_ENABLED) {
        const goal = localBackend.addGoal(session.user.id, { title, icon, targetAmount, targetDate })
        setGoals((prev) => [...prev, goal])
        return goal
      }
      const { data, error } = await supabase
        .from('goals')
        .insert({
          user_id: session.user.id,
          title,
          icon: icon || '🎯',
          target_amount: targetAmount,
          target_date: targetDate || null,
        })
        .select()
        .single()
      if (error) throw error
      setGoals((prev) => [...prev, data])
      return data
    },
    [session],
  )

  const deleteGoal = useCallback(
    async (id) => {
      if (!SB_ENABLED) {
        localBackend.deleteGoal(session.user.id, id)
        await refetch()
        return
      }
      const { error } = await supabase.from('goals').delete().eq('id', id)
      if (error) throw error
      await refetch()
    },
    [session, refetch],
  )

  const addCredit = useCallback(
    async ({ title, icon, monthlyPayment, paymentDay, totalAmount, categoryId }) => {
      if (!SB_ENABLED) {
        const credit = localBackend.addCredit(session.user.id, {
          title,
          icon,
          monthlyPayment,
          paymentDay,
          totalAmount,
          categoryId,
        })
        await refetch()
        return credit
      }
      const { data, error } = await supabase
        .from('credits')
        .insert({
          user_id: session.user.id,
          title,
          icon: icon || '💳',
          monthly_payment: monthlyPayment,
          payment_day: paymentDay,
          total_amount: totalAmount || null,
          category_id: categoryId || null,
        })
        .select()
        .single()
      if (error) throw error
      await refetch()
      return data
    },
    [session, refetch],
  )

  const deleteCredit = useCallback(
    async (id) => {
      if (!SB_ENABLED) {
        localBackend.deleteCredit(session.user.id, id)
        await refetch()
        return
      }
      const { error } = await supabase.from('credits').delete().eq('id', id)
      if (error) throw error
      await refetch()
    },
    [session, refetch],
  )

  const markCreditSettled = useCallback(
    async (id, monthKey) => {
      if (!SB_ENABLED) {
        localBackend.markCreditSettled(session.user.id, id, monthKey)
        await refetch()
        return
      }
      const { error } = await supabase.from('credits').update({ settled_month: monthKey }).eq('id', id)
      if (error) throw error
      await refetch()
    },
    [session, refetch],
  )

  const value = useMemo(
    () => ({
      categories,
      transactions,
      goals,
      credits,
      loading,
      refetch,
      addTransaction,
      addCategory,
      updateCategory,
      deleteCategory,
      addGoal,
      deleteGoal,
      addCredit,
      deleteCredit,
      markCreditSettled,
    }),
    [
      categories,
      transactions,
      goals,
      credits,
      loading,
      refetch,
      addTransaction,
      addCategory,
      updateCategory,
      deleteCategory,
      addGoal,
      deleteGoal,
      addCredit,
      deleteCredit,
      markCreditSettled,
    ],
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData must be used within DataProvider')
  return ctx
}
