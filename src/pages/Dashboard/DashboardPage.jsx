import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useData } from '../../context/DataContext'
import { daysUntil, formatMoney, isSameMonth, nextPaymentDate } from '../../lib/format'
import { buildRecommendation } from '../../lib/recommendation'
import TransactionListItem from '../../components/TransactionListItem'

export default function DashboardPage() {
  const { profile } = useAuth()
  const { transactions, categories, goals, credits, loading } = useData()
  const navigate = useNavigate()

  const stats = useMemo(() => {
    const monthTx = transactions.filter((t) => isSameMonth(t.occurred_at))
    const income = monthTx.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0)
    const expense = monthTx.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0)
    const saving = monthTx.filter((t) => t.type === 'saving').reduce((s, t) => s + Number(t.amount), 0)
    const credit = monthTx.filter((t) => t.type === 'credit').reduce((s, t) => s + Number(t.amount), 0)
    return { income, expense, saving, credit, balance: income - expense - saving - credit }
  }, [transactions])

  const upcomingPayments = useMemo(() => {
    return credits
      .map((c) => {
        const due = nextPaymentDate(c.payment_day)
        const paidThisMonth = transactions
          .filter((t) => t.type === 'credit' && t.credit_id === c.id && isSameMonth(t.occurred_at))
          .reduce((s, t) => s + Number(t.amount), 0)
        return { credit: c, due, paid: paidThisMonth >= c.monthly_payment }
      })
      .filter((p) => !p.paid && daysUntil(p.due) <= 7)
      .sort((a, b) => a.due - b.due)
  }, [credits, transactions])

  const incomeStatus = useMemo(() => {
    if (!profile?.income_day) return null
    const due = nextPaymentDate(profile.income_day)
    const received = stats.income > 0
    return { due, received }
  }, [profile, stats.income])

  const recommendation = useMemo(() => {
    const expectedIncome = profile?.expected_monthly_income || stats.income
    return buildRecommendation({ expectedIncome, categories, credits, goals, transactions })
  }, [profile, categories, credits, goals, transactions, stats.income])

  const recent = transactions.slice(0, 8)

  return (
    <div className="page dashboard-page">
      <h2 className="page-title">Привет, {profile?.display_name ?? '...'}</h2>

      <div className="balance-card">
        <span className="balance-label">Баланс за месяц</span>
        <span className={`balance-value ${stats.balance >= 0 ? 'positive' : 'negative'}`}>
          {formatMoney(stats.balance)}
        </span>
        <div className="balance-row">
          <span className="balance-income">+ {formatMoney(stats.income)}</span>
          <span className="balance-expense">− {formatMoney(stats.expense)}</span>
          {stats.saving > 0 && <span className="balance-saving">🎯 {formatMoney(stats.saving)}</span>}
          {stats.credit > 0 && <span className="balance-credit">💳 {formatMoney(stats.credit)}</span>}
        </div>
      </div>

      <button className="quick-add-btn" onClick={() => navigate('/')}>
        + Новая операция
      </button>

      <div className="quick-links-grid">
        <button type="button" className="quick-link-card" onClick={() => navigate('/history')}>
          <span className="quick-link-icon">📜</span>
          <span>История</span>
        </button>
        <button type="button" className="quick-link-card" onClick={() => navigate('/goals')}>
          <span className="quick-link-icon">🎯</span>
          <span>Цели{goals.length > 0 ? ` · ${goals.length}` : ''}</span>
        </button>
        <button type="button" className="quick-link-card" onClick={() => navigate('/credits')}>
          <span className="quick-link-icon">💳</span>
          <span>Платежи{credits.length > 0 ? ` · ${credits.length}` : ''}</span>
        </button>
        <button type="button" className="quick-link-card" onClick={() => navigate('/analytics')}>
          <span className="quick-link-icon">📊</span>
          <span>Аналитика</span>
        </button>
      </div>

      {incomeStatus && (
        <div className={`reminder-item income-status ${incomeStatus.received ? 'received' : ''}`}>
          <span>💰 Зарплата</span>
          <span className="reminder-due">
            {incomeStatus.received
              ? `получена ✓ ${formatMoney(stats.income)}`
              : daysUntil(incomeStatus.due) <= 0
                ? 'ожидается сегодня'
                : `ожидается через ${daysUntil(incomeStatus.due)} ${daysUntil(incomeStatus.due) === 1 ? 'день' : 'дн.'}`}
          </span>
        </div>
      )}

      {upcomingPayments.length > 0 && (
        <>
          <h3 className="section-title">🔔 Скоро платежи</h3>
          <div className="reminder-list">
            {upcomingPayments.map(({ credit, due }) => {
              const days = daysUntil(due)
              const urgent = days <= 2
              return (
                <button
                  key={credit.id}
                  type="button"
                  className={`reminder-item ${urgent ? 'urgent' : ''}`}
                  onClick={() => navigate(`/credits/${credit.id}/pay`)}
                >
                  <span>{credit.icon} {credit.title}</span>
                  <span className="reminder-due">
                    {days <= 0 ? 'сегодня' : `через ${days} ${days === 1 ? 'день' : 'дн.'}`} · {formatMoney(credit.monthly_payment)}
                  </span>
                </button>
              )
            })}
          </div>
        </>
      )}

      <h3 className="section-title">💡 Рекомендация</h3>
      <div className={`recommendation-card ${recommendation.status}`}>
        {recommendation.messages.map((msg, i) => (
          <p key={i} className="recommendation-line">{msg}</p>
        ))}
        {recommendation.status === 'no-income' && (
          <button type="button" className="recommendation-action" onClick={() => navigate('/profile')}>
            Указать доход
          </button>
        )}
      </div>

      {recommendation.discretionary?.length > 0 && (
        <>
          <h3 className="section-title">✂️ Можно сократить</h3>
          <div className="discretionary-list">
            {recommendation.discretionary.slice(0, 4).map((row) => (
              <div className="discretionary-row" key={row.category?.id ?? row.category?.name}>
                <span>{row.category?.icon} {row.category?.name ?? 'Без категории'}</span>
                <span className="muted">~{formatMoney(Math.round(row.avgMonthly))}/мес</span>
              </div>
            ))}
          </div>
        </>
      )}

      <h3 className="section-title">Последние операции</h3>
      {loading && <p className="muted">Загрузка…</p>}
      {!loading && recent.length === 0 && <p className="muted">Пока нет операций</p>}
      <div className="transaction-list">
        {recent.map((t) => (
          <TransactionListItem key={t.id} tx={t} />
        ))}
      </div>
    </div>
  )
}
