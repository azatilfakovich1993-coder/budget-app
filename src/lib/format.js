const currencyFormatter = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

export function formatAmount(value) {
  return currencyFormatter.format(value)
}

export function formatMoney(value) {
  return `${formatAmount(value)} ₽`
}

export function sanitizeAmountInput(raw) {
  const noSpaces = raw.replace(/\s/g, '').replace(/[^0-9,]/g, '')
  const [intPart, ...rest] = noSpaces.split(',')
  return rest.length ? `${intPart},${rest.join('')}` : noSpaces
}

export function formatAmountInput(buffer) {
  if (!buffer) return ''
  const [intPart, decPart] = buffer.split(',')
  const grouped = (intPart || '').replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return decPart !== undefined ? `${grouped},${decPart}` : grouped
}

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
})

const dateTimeFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatDate(isoString) {
  return dateFormatter.format(new Date(isoString))
}

export function formatDateTime(isoString) {
  return dateTimeFormatter.format(new Date(isoString))
}

export function monthKey(isoString) {
  return new Date(isoString).toISOString().slice(0, 7)
}

export function isSameMonth(isoString, reference = new Date()) {
  const d = new Date(isoString)
  return (
    d.getFullYear() === reference.getFullYear() &&
    d.getMonth() === reference.getMonth()
  )
}

export function getPeriodRange(period, customFrom, customTo) {
  const now = new Date()
  if (period === 'month') {
    return [new Date(now.getFullYear(), now.getMonth(), 1), new Date(now.getFullYear(), now.getMonth() + 1, 1)]
  }
  if (period === 'lastMonth') {
    return [new Date(now.getFullYear(), now.getMonth() - 1, 1), new Date(now.getFullYear(), now.getMonth(), 1)]
  }
  if (period === '7days') {
    const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    const from = new Date(to)
    from.setDate(from.getDate() - 7)
    return [from, to]
  }
  if (period === 'custom') {
    const from = customFrom ? new Date(customFrom) : null
    const to = customTo ? new Date(new Date(customTo).getTime() + 24 * 60 * 60 * 1000) : null
    return [from, to]
  }
  return [null, null]
}

export function isWithinRange(isoString, from, to) {
  const d = new Date(isoString)
  if (from && d < from) return false
  if (to && d >= to) return false
  return true
}

export function daysUntil(dateString) {
  if (!dateString) return null
  const target = new Date(dateString)
  target.setHours(0, 0, 0, 0)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((target - today) / (1000 * 60 * 60 * 24))
}

export function suggestedPace(remainingAmount, targetDate) {
  const days = daysUntil(targetDate)
  if (remainingAmount <= 0) return { monthly: 0, weekly: 0, days }
  if (days === null || days <= 0) return { monthly: remainingAmount, weekly: remainingAmount, days }
  const months = Math.max(1, Math.ceil(days / 30))
  const weeks = Math.max(1, Math.ceil(days / 7))
  return { monthly: remainingAmount / months, weekly: remainingAmount / weeks, days }
}

function clampDayInMonth(year, month, day) {
  const lastDay = new Date(year, month + 1, 0).getDate()
  return Math.min(day, lastDay)
}

export function nextPaymentDate(paymentDay) {
  const now = new Date()
  const todayClamped = new Date(now.getFullYear(), now.getMonth(), clampDayInMonth(now.getFullYear(), now.getMonth(), paymentDay))
  todayClamped.setHours(0, 0, 0, 0)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  if (todayClamped >= today) return todayClamped
  const nextMonth = now.getMonth() + 1
  const year = now.getFullYear() + (nextMonth > 11 ? 1 : 0)
  const month = nextMonth % 12
  return new Date(year, month, clampDayInMonth(year, month, paymentDay))
}
