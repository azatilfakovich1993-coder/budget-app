import { formatDate, monthKey, suggestedPace } from './format'

function essentialCategoryIds(categories, credits) {
  const linkedToCredit = new Set(credits.map((c) => c.category_id).filter(Boolean))
  return categories
    .filter((c) => c.type === 'expense' && c.is_essential && !linkedToCredit.has(c.id))
    .map((c) => c.id)
}

function essentialMonthlyEstimate(transactions, categoryIds) {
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
  const essential = essentialMonthlyEstimate(transactions, essentialIds)
  const obligatoryMonthly = credits.reduce((s, c) => s + Number(c.monthly_payment), 0)
  const datedGoals = activeDatedGoalsWithPace(goals, transactions)
  const goalMonthlyTotal = datedGoals.reduce((s, g) => s + g.pace.monthly, 0)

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
  }

  if (!expectedIncome) {
    return { ...base, status: 'no-income', messages: ['Укажи ожидаемый доход в Профиле, чтобы получить рекомендацию'] }
  }

  if (surplus >= 0) {
    return { ...base, status: 'ok', messages: [`Всё укладывается в доход — свободно остаётся ~${Math.round(surplus).toLocaleString('ru-RU')} ₽ в месяц`] }
  }

  const deficit = Math.round(-surplus)
  const messages = [`Не укладывается в доход — не хватает ~${deficit.toLocaleString('ru-RU')} ₽ в месяц`]
  messages.push(`Вариант 1: найти дополнительный доход ~${deficit.toLocaleString('ru-RU')} ₽ в месяц`)

  const affordableForGoals = Math.max(0, expectedIncome - obligatoryMonthly - essential.amount)
  if (datedGoals.length === 1 && affordableForGoals > 0) {
    const { goal, remaining } = datedGoals[0]
    const newMonths = Math.max(1, Math.ceil(remaining / affordableForGoals))
    const newDate = new Date()
    newDate.setDate(newDate.getDate() + newMonths * 30)
    messages.push(
      `Вариант 2: продлить цель «${goal.title}» — при ~${Math.round(affordableForGoals).toLocaleString('ru-RU')} ₽ в месяц она будет достигнута к ${formatDate(newDate)}`,
    )
  } else if (datedGoals.length > 1 && affordableForGoals > 0) {
    messages.push(
      `Вариант 2: распредели на цели не больше ~${Math.round(affordableForGoals).toLocaleString('ru-RU')} ₽ в месяц суммарно — продли сроки целей`,
    )
  } else if (affordableForGoals <= 0) {
    messages.push('Даже без взносов в цели обязательные платежи и питание превышают доход — сначала нужно увеличить доход или сократить обязательные платежи')
  }

  return { ...base, status: 'deficit', messages }
}

export function headroomForNewGoal({ expectedIncome, categories, credits, goals, transactions, excludeGoalId }) {
  const essentialIds = essentialCategoryIds(categories, credits)
  const essential = essentialMonthlyEstimate(transactions, essentialIds)
  const obligatoryMonthly = credits.reduce((s, c) => s + Number(c.monthly_payment), 0)
  const otherGoalsMonthly = activeDatedGoalsWithPace(goals, transactions, excludeGoalId).reduce(
    (s, g) => s + g.pace.monthly,
    0,
  )
  const headroom = Math.max(0, (expectedIncome ?? 0) - obligatoryMonthly - essential.amount - otherGoalsMonthly)
  return { headroom, obligatoryMonthly, essentialAmount: essential.amount, otherGoalsMonthly }
}
