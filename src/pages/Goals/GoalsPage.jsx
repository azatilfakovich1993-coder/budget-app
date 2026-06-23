import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useData } from '../../context/DataContext'
import { formatAmountInput, formatDate, formatMoney, sanitizeAmountInput, suggestedPace } from '../../lib/format'
import { headroomForNewGoal } from '../../lib/recommendation'
import { ICON_PALETTE } from '../../data/iconPalette'

function GoalCard({ goal, saved }) {
  const navigate = useNavigate()
  const { deleteGoal } = useData()
  const remaining = Math.max(0, goal.target_amount - saved)
  const pct = Math.min(100, Math.round((saved / goal.target_amount) * 100))
  const pace = suggestedPace(remaining, goal.target_date)

  return (
    <div className="goal-card">
      <div className="goal-card-head">
        <span className="goal-card-title">{goal.icon} {goal.title}</span>
        <button type="button" className="goal-card-delete" onClick={() => deleteGoal(goal.id)}>
          ✕
        </button>
      </div>
      <div className="analytics-bar-track goal-progress-track">
        <div className="analytics-bar-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="goal-card-amounts">
        <span>{formatMoney(saved)} из {formatMoney(goal.target_amount)}</span>
        <span className="muted">{pct}%</span>
      </div>
      {remaining > 0 ? (
        <p className="muted goal-card-pace">
          {goal.target_date
            ? `Чтобы успеть к ${formatDate(goal.target_date)}, откладывай ~${formatMoney(pace.monthly)} в месяц (~${formatMoney(pace.weekly)} в неделю)`
            : `Осталось накопить ${formatMoney(remaining)}`}
        </p>
      ) : (
        <p className="goal-card-done">Цель достигнута 🎉</p>
      )}
      <button type="button" className="goal-card-add" onClick={() => navigate(`/goals/${goal.id}/add`)}>
        + Внести
      </button>
    </div>
  )
}

function dateAfterDays(days) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d
}

function dateToInputValue(date) {
  return date.toISOString().slice(0, 10)
}

export default function GoalsPage() {
  const { profile } = useAuth()
  const { goals, credits, categories, transactions, addGoal } = useData()
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [icon, setIcon] = useState(ICON_PALETTE[0])
  const [targetAmount, setTargetAmount] = useState('')
  const [targetDate, setTargetDate] = useState('')
  const [busy, setBusy] = useState(false)

  const savedByGoal = useMemo(() => {
    const map = new Map()
    for (const t of transactions) {
      if (t.type !== 'saving' || !t.goal_id) continue
      map.set(t.goal_id, (map.get(t.goal_id) ?? 0) + Number(t.amount))
    }
    return map
  }, [transactions])

  const headroom = useMemo(
    () =>
      headroomForNewGoal({
        expectedIncome: profile?.expected_monthly_income,
        categories,
        credits,
        goals,
        transactions,
      }),
    [profile, categories, credits, goals, transactions],
  )

  const amount = targetAmount ? Number(targetAmount.replace(',', '.')) : 0

  const breakdownText = useMemo(() => {
    if (!amount || amount <= 0 || !profile?.expected_monthly_income) return null
    const parts = []
    if (headroom.obligatoryMonthly > 0) {
      parts.push(`обязательные платежи ~${formatMoney(Math.round(headroom.obligatoryMonthly))}`)
    }
    if (headroom.essentialAmount > 0) {
      parts.push(
        `продукты/ЖКХ и другие обязательные категории ~${formatMoney(Math.round(headroom.essentialAmount))}${
          headroom.essentialIsEstimate ? ' (по тратам этого месяца, истории пока мало)' : ' (по средним тратам за прошлые месяцы)'
        }`,
      )
    }
    if (headroom.otherGoalsMonthly > 0) {
      parts.push(`другие цели ~${formatMoney(Math.round(headroom.otherGoalsMonthly))}`)
    }
    if (parts.length === 0) return null
    return `С учётом дохода ~${formatMoney(profile.expected_monthly_income)}: ${parts.join(', ')}.`
  }, [amount, headroom, profile])

  const suggestion = useMemo(() => {
    if (!amount || amount <= 0) return null
    if (!profile?.expected_monthly_income) {
      return { text: 'Укажи ожидаемый доход в Профиле, чтобы получить рекомендацию по сумме' }
    }
    if (targetDate) {
      const pace = suggestedPace(amount, targetDate)
      if (pace.monthly <= headroom.headroom) {
        return { text: `Эта дата укладывается в бюджет: нужно ~${formatMoney(pace.monthly)} в месяц, свободно ~${formatMoney(headroom.headroom)}` }
      }
      if (headroom.headroom > 0) {
        const months = Math.max(1, Math.ceil(amount / headroom.headroom))
        const altDate = dateAfterDays(months * 30)
        return {
          text: `На эту дату нужно ~${formatMoney(pace.monthly)} в месяц, но свободно только ~${formatMoney(headroom.headroom)}. Либо найди доп. доход ~${formatMoney(pace.monthly - headroom.headroom)}, либо продли до ${formatDate(altDate)}`,
          fillDate: dateToInputValue(altDate),
        }
      }
      return { text: 'Свободного бюджета на эту цель сейчас нет — весь доход уже занят обязательными платежами и тратами' }
    }
    if (headroom.headroom <= 0) {
      return { text: 'После обязательных платежей и трат свободного бюджета на новую цель сейчас нет' }
    }
    if (headroom.headroom >= amount) {
      return { text: `Можешь накопить всю сумму уже в этом месяце — свободно ~${formatMoney(headroom.headroom)}` }
    }
    const months = Math.max(1, Math.ceil(amount / headroom.headroom))
    const suggestedDate = dateAfterDays(months * 30)
    return {
      text: `После обязательных платежей и трат свободно ~${formatMoney(headroom.headroom)} в месяц. Рекомендуем откладывать эту сумму — тогда цель будет достигнута к ${formatDate(suggestedDate)}`,
      fillDate: dateToInputValue(suggestedDate),
    }
  }, [amount, targetDate, headroom, profile])

  async function handleCreate(e) {
    e.preventDefault()
    if (!title.trim() || !amount || amount <= 0) return
    setBusy(true)
    try {
      await addGoal({ title: title.trim(), icon, targetAmount: amount, targetDate })
      setTitle('')
      setTargetAmount('')
      setTargetDate('')
      setShowForm(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page">
      <h2 className="page-title">Цели</h2>

      {goals.length === 0 && !showForm && <p className="muted">Пока нет целей накоплений</p>}

      <div className="goal-list">
        {goals.map((g) => (
          <GoalCard key={g.id} goal={g} saved={savedByGoal.get(g.id) ?? 0} />
        ))}
      </div>

      {!showForm ? (
        <button type="button" className="quick-add-btn" onClick={() => setShowForm(true)}>
          + Новая цель
        </button>
      ) : (
        <form className="category-new-form goal-new-form" onSubmit={handleCreate}>
          <input
            className="auth-input"
            placeholder="Название цели (например, Отпуск)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
          />
          <input
            className="auth-input"
            placeholder="Сумма цели"
            inputMode="decimal"
            value={formatAmountInput(targetAmount)}
            onChange={(e) => setTargetAmount(sanitizeAmountInput(e.target.value))}
          />
          <input
            type="date"
            className="auth-input"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            onClick={(e) => e.currentTarget.showPicker?.()}
          />

          {suggestion && (
            <div className="goal-suggestion">
              {breakdownText && <span className="muted goal-suggestion-breakdown">{breakdownText}</span>}
              <span>💡 {suggestion.text}</span>
              {suggestion.fillDate && (
                <button type="button" className="quick-fill-chip" onClick={() => setTargetDate(suggestion.fillDate)}>
                  Использовать эту дату
                </button>
              )}
            </div>
          )}

          <span className="muted">Значок</span>
          <div className="icon-palette">
            {ICON_PALETTE.map((opt) => (
              <button
                type="button"
                key={opt}
                className={`icon-palette-item ${opt === icon ? 'active' : ''}`}
                onClick={() => setIcon(opt)}
              >
                {opt}
              </button>
            ))}
          </div>
          <div className="category-edit-actions">
            <button type="button" className="category-edit-cancel" onClick={() => setShowForm(false)}>
              Отмена
            </button>
            <button className="category-edit-save" disabled={busy || !title.trim() || !targetAmount}>
              Создать
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
