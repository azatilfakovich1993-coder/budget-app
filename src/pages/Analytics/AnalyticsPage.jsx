import { useMemo } from 'react'
import { useData } from '../../context/DataContext'
import { formatMoney, isSameMonth } from '../../lib/format'

export default function AnalyticsPage() {
  const { transactions } = useData()

  const breakdown = useMemo(() => {
    const monthExpenses = transactions.filter(
      (t) => t.type === 'expense' && isSameMonth(t.occurred_at),
    )
    const total = monthExpenses.reduce((s, t) => s + Number(t.amount), 0)
    const byCategory = new Map()
    for (const t of monthExpenses) {
      const key = t.category?.name ?? 'Без категории'
      const icon = t.category?.icon ?? '💸'
      const prev = byCategory.get(key) ?? { name: key, icon, sum: 0 }
      prev.sum += Number(t.amount)
      byCategory.set(key, prev)
    }
    const rows = [...byCategory.values()].sort((a, b) => b.sum - a.sum)
    return { total, rows }
  }, [transactions])

  return (
    <div className="page">
      <h2 className="page-title">Аналитика за месяц</h2>
      <p className="muted">Расходы по категориям: {formatMoney(breakdown.total)}</p>

      {breakdown.rows.length === 0 && <p className="muted">Пока нет расходов в этом месяце</p>}

      <div className="analytics-bars">
        {breakdown.rows.map((row) => {
          const pct = breakdown.total ? Math.round((row.sum / breakdown.total) * 100) : 0
          return (
            <div className="analytics-row" key={row.name}>
              <div className="analytics-row-head">
                <span>{row.icon} {row.name}</span>
                <span>{formatMoney(row.sum)} · {pct}%</span>
              </div>
              <div className="analytics-bar-track">
                <div className="analytics-bar-fill" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
