import { DEFAULT_CATEGORIES } from '../data/defaultCategories'

const STORAGE_KEY = 'budget-app-local-db'

function emptyDb() {
  return {
    users: [],
    categoriesByUser: {},
    transactionsByUser: {},
    goalsByUser: {},
    creditsByUser: {},
    currentUserId: null,
  }
}

function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const db = raw ? JSON.parse(raw) : emptyDb()
    if (!db.goalsByUser) db.goalsByUser = {}
    if (!db.creditsByUser) db.creditsByUser = {}
    return db
  } catch {
    return emptyDb()
  }
}

function saveDb(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
}

async function hashPin(pin) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pin))
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function genId() {
  return crypto.randomUUID()
}

function toSession(db, userId) {
  const user = db.users.find((u) => u.id === userId)
  if (!user) return null
  return {
    user: { id: user.id },
    profile: {
      id: user.id,
      display_name: user.name,
      expected_monthly_income: user.expectedMonthlyIncome ?? null,
      income_day: user.incomeDay ?? null,
    },
  }
}

export const localBackend = {
  getSession() {
    const db = loadDb()
    if (!db.currentUserId) return null
    return toSession(db, db.currentUserId)
  },

  async register(name, pin) {
    const db = loadDb()
    const trimmed = name.trim()
    const exists = db.users.some((u) => u.name.toLowerCase() === trimmed.toLowerCase())
    if (exists) throw new Error('Это имя уже занято, выбери другое')
    const id = genId()
    db.users.push({ id, name: trimmed, pinHash: await hashPin(pin) })
    db.categoriesByUser[id] = DEFAULT_CATEGORIES.map((c) => ({ ...c, id: genId(), user_id: id }))
    db.transactionsByUser[id] = []
    db.goalsByUser[id] = []
    db.creditsByUser[id] = []
    db.currentUserId = id
    saveDb(db)
    return toSession(db, id)
  },

  async login(name, pin) {
    const db = loadDb()
    const trimmed = name.trim()
    const user = db.users.find((u) => u.name.toLowerCase() === trimmed.toLowerCase())
    const pinHash = await hashPin(pin)
    if (!user || user.pinHash !== pinHash) throw new Error('Неверное имя или PIN')
    db.currentUserId = user.id
    saveDb(db)
    return toSession(db, user.id)
  },

  setIncomeSettings(userId, { amount, incomeDay }) {
    const db = loadDb()
    const user = db.users.find((u) => u.id === userId)
    if (!user) throw new Error('Пользователь не найден')
    user.expectedMonthlyIncome = amount
    user.incomeDay = incomeDay
    saveDb(db)
    return toSession(db, userId).profile
  },

  logout() {
    const db = loadDb()
    db.currentUserId = null
    saveDb(db)
  },

  fetchData(userId) {
    const db = loadDb()
    const categories = db.categoriesByUser[userId] ?? []
    const goals = db.goalsByUser[userId] ?? []
    const credits = db.creditsByUser[userId] ?? []
    const creditsWithCategory = credits.map((c) => ({
      ...c,
      category: categories.find((cat) => cat.id === c.category_id) ?? null,
    }))
    const transactions = (db.transactionsByUser[userId] ?? [])
      .map((t) => ({
        ...t,
        category: categories.find((c) => c.id === t.category_id) ?? null,
        goal: goals.find((g) => g.id === t.goal_id) ?? null,
        credit: credits.find((c) => c.id === t.credit_id) ?? null,
      }))
      .sort((a, b) => new Date(b.occurred_at) - new Date(a.occurred_at))
    return { categories, goals, credits: creditsWithCategory, transactions }
  },

  addTransaction(userId, { type, amount, categoryId, goalId, creditId, note }) {
    const db = loadDb()
    const categories = db.categoriesByUser[userId] ?? []
    const goals = db.goalsByUser[userId] ?? []
    const credits = db.creditsByUser[userId] ?? []
    const category = categories.find((c) => c.id === categoryId) ?? null
    const goal = goals.find((g) => g.id === goalId) ?? null
    const credit = credits.find((c) => c.id === creditId) ?? null
    const tx = {
      id: genId(),
      user_id: userId,
      type,
      amount,
      category_id: categoryId ?? null,
      goal_id: goalId ?? null,
      credit_id: creditId ?? null,
      note: note || null,
      occurred_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    }
    db.transactionsByUser[userId] = [tx, ...(db.transactionsByUser[userId] ?? [])]
    saveDb(db)
    return { ...tx, category, goal, credit }
  },

  addCategory(userId, { name, type, icon, isEssential }) {
    const db = loadDb()
    const list = db.categoriesByUser[userId] ?? []
    const cat = {
      id: genId(),
      user_id: userId,
      name,
      type,
      icon: icon || '💸',
      is_essential: Boolean(isEssential),
      sort_order: list.filter((c) => c.type === type).length,
    }
    db.categoriesByUser[userId] = [...list, cat]
    saveDb(db)
    return cat
  },

  updateCategory(userId, { id, name, icon, isEssential }) {
    const db = loadDb()
    const list = db.categoriesByUser[userId] ?? []
    const idx = list.findIndex((c) => c.id === id)
    if (idx === -1) throw new Error('Категория не найдена')
    const updated = { ...list[idx], name, icon, is_essential: Boolean(isEssential) }
    list[idx] = updated
    db.categoriesByUser[userId] = list
    saveDb(db)
    return updated
  },

  deleteCategory(userId, id) {
    const db = loadDb()
    db.categoriesByUser[userId] = (db.categoriesByUser[userId] ?? []).filter((c) => c.id !== id)
    db.transactionsByUser[userId] = (db.transactionsByUser[userId] ?? []).map((t) =>
      t.category_id === id ? { ...t, category_id: null } : t,
    )
    saveDb(db)
  },

  addGoal(userId, { title, icon, targetAmount, targetDate }) {
    const db = loadDb()
    const goal = {
      id: genId(),
      user_id: userId,
      title,
      icon: icon || '🎯',
      target_amount: targetAmount,
      target_date: targetDate || null,
      created_at: new Date().toISOString(),
    }
    db.goalsByUser[userId] = [...(db.goalsByUser[userId] ?? []), goal]
    saveDb(db)
    return goal
  },

  deleteGoal(userId, id) {
    const db = loadDb()
    db.goalsByUser[userId] = (db.goalsByUser[userId] ?? []).filter((g) => g.id !== id)
    db.transactionsByUser[userId] = (db.transactionsByUser[userId] ?? []).map((t) =>
      t.goal_id === id ? { ...t, goal_id: null } : t,
    )
    saveDb(db)
  },

  addCredit(userId, { title, icon, monthlyPayment, paymentDay, totalAmount, categoryId }) {
    const db = loadDb()
    const credit = {
      id: genId(),
      user_id: userId,
      title,
      icon: icon || '💳',
      monthly_payment: monthlyPayment,
      payment_day: paymentDay,
      total_amount: totalAmount || null,
      category_id: categoryId || null,
      settled_month: null,
      created_at: new Date().toISOString(),
    }
    db.creditsByUser[userId] = [...(db.creditsByUser[userId] ?? []), credit]
    saveDb(db)
    return credit
  },

  deleteCredit(userId, id) {
    const db = loadDb()
    db.creditsByUser[userId] = (db.creditsByUser[userId] ?? []).filter((c) => c.id !== id)
    db.transactionsByUser[userId] = (db.transactionsByUser[userId] ?? []).map((t) =>
      t.credit_id === id ? { ...t, credit_id: null } : t,
    )
    saveDb(db)
  },

  markCreditSettled(userId, id, monthKey) {
    const db = loadDb()
    const list = db.creditsByUser[userId] ?? []
    const idx = list.findIndex((c) => c.id === id)
    if (idx === -1) throw new Error('Платёж не найден')
    list[idx] = { ...list[idx], settled_month: monthKey }
    db.creditsByUser[userId] = list
    saveDb(db)
    return list[idx]
  },
}
