import { formatDate, formatMoney, monthKey, suggestedPace } from './format'

function linkedCategoryIds(credits) {
  return new Set(credits.map((c) => c.category_id).filter(Boolean))
}

function essentialCategoryIds(categories, credits) {
  const linked = linkedCategoryIds(credits)
  return categories
    .filter((c) => c.type === 'expense' && c.is_essential && !linked.has(c.id))
    .map((c) => c.id)
}

function monthlyAverageForCategories(transactions, categoryIds) {
  const currentMonth = monthKey(new Date().toISOString())
  const byMonth = new Map()
  for (const t of transactions) {
    if (t.type !== 'expense' || !categoryIds.includes(t.category_id)) continue
    const key = monthKey(t.occurred_at)
    byMonth.set(key, (byMonth.get(key) ?? 0) + Number(t.amount))
  }
  const pastMonths = [...byMonth.entries()].filter(([key]) => key !== currentMonth)
  if (pastMonths.length > 0) {
    const total = pastMonths.reduce((s, [, v]) => s + v, 0)
    return { amount: total / pastMonths.length, isEstimate: false }
  }
  return { amount: byMonth.get(currentMonth) ?? 0, isEstimate: true }
}

function discretionaryBreakdown(transactions, categories, credits) {
  const linked = linkedCategoryIds(credits)
  const discretionaryIds = categories
    .filter((c) => c.type === 'expense' && !c.is_essential && !linked.has(c.id))
    .map((c) => c.id)
  const currentMonth = monthKey(new Date().toISOString())
  const byCategory = new Map()
  for (const t of transactions) {
    if (t.type !== 'expense' || !discretionaryIds.includes(t.category_id)) continue
    const monthMap = byCategory.get(t.category_id) ?? new Map()
    const key = monthKey(t.occurred_at)
    monthMap.set(key, (monthMap.get(key) ?? 0) + Number(t.amount))
    byCategory.set(t.category_id, monthMap)
  }
  const rows = []
  for (const [categoryId, monthMap] of byCategory) {
    const category = categories.find((c) => c.id === categoryId)
    const pastMonths = [...monthMap.entries()].filter(([key]) => key !== currentMonth)
    const avgMonthly =
      pastMonths.length > 0
        ? pastMonths.reduce((s, [, v]) => s + v, 0) / pastMonths.length
        : monthMap.get(currentMonth) ?? 0
    if (avgMonthly > 0) rows.push({ category, avgMonthly })
  }
  return rows.sort((a, b) => b.avgMonthly - a.avgMonthly)
}

function activeDatedGoalsWithPace(goals, transactions, excludeGoalId) {
  return goals
    .filter((g) => g.id !== excludeGoalId)
    .map((g) => {
      const saved = transactions
        .filter((t) => t.type === 'saving' && t.goal_id === g.id)
        .reduce((s, t) => s + Number(t.amount), 0)
      const remaining = Math.max(0, g.target_amount - saved)
      return { goal: g, remaining, saved }
    })
    .filter((g) => g.remaining > 0 && g.goal.target_date)
    .map((g) => ({ ...g, pace: suggestedPace(g.remaining, g.goal.target_date) }))
}

export function buildRecommendation({ expectedIncome, categories, credits, goals, transactions }) {
  const essentialIds = essentialCategoryIds(categories, credits)
  const essential = monthlyAverageForCategories(transactions, essentialIds)
  const obligatoryMonthly = credits.reduce((s, c) => s + Number(c.monthly_payment), 0)
  const datedGoals = activeDatedGoalsWithPace(goals, transactions)
  const goalMonthlyTotal = datedGoals.reduce((s, g) => s + g.pace.monthly, 0)
  const discretionary = discretionaryBreakdown(transactions, categories, credits)

  const required = obligatoryMonthly + essential.amount + goalMonthlyTotal
  const surplus = (expectedIncome ?? 0) - required

  const base = {
    expectedIncome: expectedIncome ?? 0,
    obligatoryMonthly,
    essentialAmount: essential.amount,
    essentialIsEstimate: essential.isEstimate,
    goalMonthlyTotal,
    required,
    surplus,
    discretionary,
  }

  if (!expectedIncome) {
    return { ...base, status: 'no-income', messages: ['Укажи ожидаемый доход в Профиле, чтобы получить рекомендацию'] }
  }

  if (surplus >= 0) {
    const messages = [`Всё укладывается в доход — свободно остаётся ~${formatMoney(Math.round(surplus))} в месяц`]
    if (surplus > 0 && datedGoals.length === 1) {
      const { goal, remaining, pace } = datedGoals[0]
      const boosted = pace.monthly + surplus
      const newMonths = Math.max(1, Math.ceil(remaining / boosted))
      const newDate = new Date()
      newDate.setDate(newDate.getDate() + newMonths * 30)
      if (newMonths * 30 < (daysUntilSafe(goal.target_date) ?? Infinity)) {
        messages.push(
          `Можешь направить свободные ~${formatMoney(Math.round(surplus))} в цель «${goal.title}» — тогда она будет достигнута раньше, к ${formatDate(newDate)}`,
        )
      }
    }
    return { ...base, status: 'ok', messages }
  }

  const deficit = Math.round(-surplus)
  const messages = [`Не укладывается в доход — не хватает ~${formatMoney(deficit)} в месяц`]

  if (discretionary.length > 0) {
    const picked = []
    let covered = 0
    for (const row of discretionary) {
      picked.push(row)
      covered += row.avgMonthly
      if (covered >= deficit) break
    }
    const names = picked.map((r) => `«${r.category?.name ?? 'Без категории'}»`).join(' + ')
    if (covered >= deficit) {
      messages.push(`Вариант 1: сократить ${names} — там уходит ~${formatMoney(Math.round(covered))} в месяц, этого хватит, чтобы закрыть дефицит`)
    } else {
      messages.push(
        `Вариант 1: сократить ${names} (~${formatMoney(Math.round(covered))} в месяц) — прикроет часть дефицита, остальные ~${formatMoney(deficit - Math.round(covered))} нужно найти ещё откуда-то`,
      )
    }
  }

  messages.push(`Вариант 2: найти дополнительный доход ~${formatMoney(deficit)} в месяц`)

  const affordableForGoals = Math.max(0, expectedIncome - obligatoryMonthly - essential.amount)
  if (datedGoals.length === 1 && affordableForGoals > 0) {
    const { goal, remaining } = datedGoals[0]
    const newMonths = Math.max(1, Math.ceil(remaining / affordableForGoals))
    const newDate = new Date()
    newDate.setDate(newDate.getDate() + newMonths * 30)
    messages.push(
      `Вариант 3: продлить цель «${goal.title}» — при ~${formatMoney(Math.round(affordableForGoals))} в месяц она будет достигнута к ${formatDate(newDate)}`,
    )
  } else if (datedGoals.length > 1 && affordableForGoals > 0) {
    messages.push(
      `Вариант 3: распредели на цели не больше ~${formatMoney(Math.round(affordableForGoals))} в месяц суммарно — продли сроки целей`,
    )
  } else if (affordableForGoals <= 0) {
    messages.push('Даже без взносов в цели обязательные платежи и питание превышают доход — сначала нужно увеличить доход или сократить обязательные платежи')
  }

  return { ...base, status: 'deficit', messages }
}

function daysUntilSafe(dateString) {
  if (!dateString) return null
  const target = new Date(dateString)
  const today = new Date()
  return Math.round((target - today) / (1000 * 60 * 60 * 24))
}

export function headroomForNewGoal({ expectedIncome, categories, credits, goals, transactions, excludeGoalId }) {
  const essentialIds = essentialCategoryIds(categories, credits)
  const essential = monthlyAverageForCategories(transactions, essentialIds)
  const obligatoryMonthly = credits.reduce((s, c) => s + Number(c.monthly_payment), 0)
  const otherGoalsMonthly = activeDatedGoalsWithPace(goals, transactions, excludeGoalId).reduce(
    (s, g) => s + g.pace.monthly,
    0,
  )
  const headroom = Math.max(0, (expectedIncome ?? 0) - obligatoryMonthly - essential.amount - otherGoalsMonthly)
  return {
    headroom,
    obligatoryMonthly,
    essentialAmount: essential.amount,
    essentialIsEstimate: essential.isEstimate,
    otherGoalsMonthly,
  }
}
