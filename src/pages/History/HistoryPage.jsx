import { useMemo, useState } from 'react'
import { useData } from '../../context/DataContext'
import TransactionListItem from '../../components/TransactionListItem'
import { getPeriodRange, isWithinRange } from '../../lib/format'

export default function HistoryPage() {
  const { transactions, categories } = useData()
  const [typeFilter, setTypeFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [periodFilter, setPeriodFilter] = useState('all')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')

  const [rangeFrom, rangeTo] = useMemo(
    () => getPeriodRange(periodFilter, customFrom, customTo),
    [periodFilter, customFrom, customTo],
  )

  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      if (typeFilter !== 'all' && t.type !== typeFilter) return false
      if (categoryFilter !== 'all' && t.category_id !== categoryFilter) return false
      if (!isWithinRange(t.occurred_at, rangeFrom, rangeTo)) return false
      return true
    })
  }, [transactions, typeFilter, categoryFilter, rangeFrom, rangeTo])

  const visibleCategories = categories.filter(
    (c) => typeFilter === 'all' || c.type === typeFilter,
  )

  return (
    <div className="page">
      <h2 className="page-title">История</h2>

      <div className="filters-row">
        <select
          className="filter-select"
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value)
            setCategoryFilter('all')
          }}
        >
          <option value="all">Все операции</option>
          <option value="expense">Расходы</option>
          <option value="income">Доходы</option>
          <option value="saving">Отложено в цели</option>
          <option value="credit">Платежи по кредитам</option>
        </select>
        <select
          className="filter-select"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="all">Все категории</option>
          {visibleCategories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.icon} {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="filters-row">
        <select
          className="filter-select"
          value={periodFilter}
          onChange={(e) => setPeriodFilter(e.target.value)}
        >
          <option value="all">Всё время</option>
          <option value="month">Этот месяц</option>
          <option value="lastMonth">Прошлый месяц</option>
          <option value="7days">Последние 7 дней</option>
          <option value="custom">Свой период</option>
        </select>
      </div>

      {periodFilter === 'custom' && (
        <div className="filters-row">
          <input
            type="date"
            className="filter-select"
            value={customFrom}
            onChange={(e) => setCustomFrom(e.target.value)}
            onClick={(e) => e.currentTarget.showPicker?.()}
          />
          <input
            type="date"
            className="filter-select"
            value={customTo}
            onChange={(e) => setCustomTo(e.target.value)}
            onClick={(e) => e.currentTarget.showPicker?.()}
          />
        </div>
      )}

      {filtered.length === 0 && <p className="muted">Ничего не найдено</p>}
      <div className="transaction-list">
        {filtered.map((t) => (
          <TransactionListItem key={t.id} tx={t} />
        ))}
      </div>
    </div>
  )
}
