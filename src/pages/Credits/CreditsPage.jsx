import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../../context/DataContext'
import {
  formatAmountInput,
  formatDate,
  formatMoney,
  isSameMonth,
  monthKey,
  nextPaymentDate,
  sanitizeAmountInput,
} from '../../lib/format'
import { ICON_PALETTE } from '../../data/iconPalette'

const currentMonthKey = monthKey(new Date().toISOString())

function CreditCard({ credit, paidThisMonth, paidTotal }) {
  const navigate = useNavigate()
  const { deleteCredit, markCreditSettled } = useData()
  const due = nextPaymentDate(credit.payment_day)
  const settledThisMonth = credit.settled_month === currentMonthKey
  const fullyPaid = paidThisMonth >= credit.monthly_payment || settledThisMonth
  const partiallyPaid = paidThisMonth > 0 && !fullyPaid
  const hasTotal = credit.total_amount != null
  const remainingTotal = hasTotal ? Math.max(0, credit.total_amount - paidTotal) : null
  const pct = hasTotal ? Math.min(100, Math.round((paidTotal / credit.total_amount) * 100)) : null

  const cardClass = fullyPaid ? 'payment-full' : partiallyPaid ? 'payment-partial' : ''

  return (
    <div className={`goal-card ${cardClass}`}>
      <div className="goal-card-head">
        <span className="goal-card-title">{credit.icon} {credit.title}</span>
        <button type="button" className="goal-card-delete" onClick={() => deleteCredit(credit.id)}>
          ✕
        </button>
      </div>

      {hasTotal && (
        <>
          <div className="analytics-bar-track goal-progress-track">
            <div className="analytics-bar-fill credit-fill" style={{ width: `${pct}%` }} />
          </div>
          <div className="goal-card-amounts">
            <span>Выплачено {formatMoney(paidTotal)} из {formatMoney(credit.total_amount)}</span>
            <span className="muted">{pct}%</span>
          </div>
          {remainingTotal === 0 && <p className="goal-card-done">Кредит выплачен 🎉</p>}
        </>
      )}

      <p className="muted goal-card-pace">
        Платёж ~{formatMoney(credit.monthly_payment)} в месяц, {fullyPaid
          ? `за этот месяц оплачено ✓ ${formatMoney(paidThisMonth)}`
          : partiallyPaid
            ? `оплачено частично: ${formatMoney(paidThisMonth)} из ~${formatMoney(credit.monthly_payment)}`
            : `следующий — ${formatDate(due)}`}
      </p>

      {credit.category && (
        <p className="muted goal-card-pace credit-link-hint">
          Засчитывается автоматически при расходе по категории «{credit.category.icon} {credit.category.name}»
        </p>
      )}

      {!fullyPaid && (
        <div className="credit-actions-row">
          <button type="button" className="goal-card-add credit-add" onClick={() => navigate(`/credits/${credit.id}/pay`)}>
            + Оплатить
          </button>
          {partiallyPaid && (
            <button
              type="button"
              className="credit-settle-btn"
              onClick={() => markCreditSettled(credit.id, currentMonthKey)}
            >
              Доплаты не будет
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default function CreditsPage() {
  const { credits, categories, transactions, addCredit, addCategory, updateCategory } = useData()
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [icon, setIcon] = useState(ICON_PALETTE[0])
  const [monthlyPayment, setMonthlyPayment] = useState('')
  const [paymentDay, setPaymentDay] = useState('')
  const [totalAmount, setTotalAmount] = useState('')
  const [linkedCategoryId, setLinkedCategoryId] = useState('')
  const [newCategoryId, setNewCategoryId] = useState('')
  const [busy, setBusy] = useState(false)

  const expenseCategories = categories.filter((c) => c.type === 'expense')
  const matchingCategory = expenseCategories.find(
    (c) => c.name.trim().toLowerCase() === title.trim().toLowerCase(),
  )

  const { paidThisMonthByCredit, paidTotalByCredit, reserveThisMonth, paidReserveThisMonth } = useMemo(() => {
    const thisMonthMap = new Map()
    const totalMap = new Map()
    for (const t of transactions) {
      let creditId = null
      if (t.type === 'credit' && t.credit_id) creditId = t.credit_id
      else if (t.type === 'expense' && t.category_id) {
        const linked = credits.find((c) => c.category_id === t.category_id)
        if (linked) creditId = linked.id
      }
      if (!creditId) continue
      totalMap.set(creditId, (totalMap.get(creditId) ?? 0) + Number(t.amount))
      if (isSameMonth(t.occurred_at)) {
        thisMonthMap.set(creditId, (thisMonthMap.get(creditId) ?? 0) + Number(t.amount))
      }
    }
    const reserve = credits.reduce((s, c) => s + Number(c.monthly_payment), 0)
    const paidReserve = credits.reduce((s, c) => s + Math.min(Number(c.monthly_payment), thisMonthMap.get(c.id) ?? 0), 0)
    return {
      paidThisMonthByCredit: thisMonthMap,
      paidTotalByCredit: totalMap,
      reserveThisMonth: reserve,
      paidReserveThisMonth: paidReserve,
    }
  }, [transactions, credits])

  function resetForm() {
    setTitle('')
    setMonthlyPayment('')
    setPaymentDay('')
    setTotalAmount('')
    setLinkedCategoryId('')
    setNewCategoryId('')
    setShowForm(false)
  }

  async function handleCreate(e) {
    e.preventDefault()
    const monthly = Number(monthlyPayment.replace(',', '.'))
    const day = Number(paymentDay)
    const total = totalAmount ? Number(totalAmount.replace(',', '.')) : null
    if (!title.trim() || !monthly || monthly <= 0 || !day || day < 1 || day > 31) return
    setBusy(true)
    try {
      if (newCategoryId && linkedCategoryId === newCategoryId) {
        await updateCategory({ id: newCategoryId, name: title.trim(), icon })
      }
      await addCredit({
        title: title.trim(),
        icon,
        monthlyPayment: monthly,
        paymentDay: day,
        totalAmount: total,
        categoryId: linkedCategoryId || null,
      })
      resetForm()
    } finally {
      setBusy(false)
    }
  }

  async function handleCreateLinkedCategory() {
    const cat = await addCategory({ name: title.trim(), type: 'expense', icon })
    setLinkedCategoryId(cat.id)
    setNewCategoryId(cat.id)
  }

  return (
    <div className="page">
      <h2 className="page-title">Обязательные платежи</h2>
      <p className="muted" style={{ marginTop: -12, marginBottom: 16 }}>
        Кредиты, ЖКХ, садик и другие платежи с суммой и датой — приложение заранее напомнит и учтёт их в рекомендациях
      </p>

      {credits.length > 0 && (
        <div className="balance-card credit-summary">
          <span className="balance-label">Резерв на обязательные платежи в этом месяце</span>
          <span className="balance-value credit-reserve">{formatMoney(reserveThisMonth)}</span>
          <div className="balance-row">
            <span className="balance-saving">Оплачено: {formatMoney(paidReserveThisMonth)}</span>
            <span className="balance-expense">Осталось: {formatMoney(Math.max(0, reserveThisMonth - paidReserveThisMonth))}</span>
          </div>
        </div>
      )}

      {credits.length === 0 && !showForm && <p className="muted">Пока нет обязательных платежей на учёте</p>}

      <div className="goal-list">
        {credits.map((c) => (
          <CreditCard
            key={c.id}
            credit={c}
            paidThisMonth={paidThisMonthByCredit.get(c.id) ?? 0}
            paidTotal={paidTotalByCredit.get(c.id) ?? 0}
          />
        ))}
      </div>

      {!showForm ? (
        <button type="button" className="quick-add-btn" onClick={() => setShowForm(true)}>
          + Новый платёж
        </button>
      ) : (
        <form className="category-new-form goal-new-form" onSubmit={handleCreate}>
          <input
            className="auth-input"
            placeholder="Название (ЖКХ, Садик, Ипотека...)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
          />
          <input
            className="auth-input"
            placeholder="Сумма платежа"
            inputMode="decimal"
            value={formatAmountInput(monthlyPayment)}
            onChange={(e) => setMonthlyPayment(sanitizeAmountInput(e.target.value))}
          />
          <input
            className="auth-input"
            placeholder="Число месяца для оплаты (1-31)"
            inputMode="numeric"
            maxLength={2}
            value={paymentDay}
            onChange={(e) => setPaymentDay(e.target.value.replace(/\D/g, '').slice(0, 2))}
          />
          <input
            className="auth-input"
            placeholder="Общая сумма к погашению (необязательно, для кредитов)"
            inputMode="decimal"
            value={formatAmountInput(totalAmount)}
            onChange={(e) => setTotalAmount(sanitizeAmountInput(e.target.value))}
          />

          <span className="muted">
            Автоучёт: если потом внесёшь обычный расход по выбранной категории — он сам засчитается как оплата
          </span>
          <div className="category-grid">
            <button
              type="button"
              className={`category-tile ${!linkedCategoryId ? 'active-tile' : ''}`}
              onClick={() => setLinkedCategoryId('')}
            >
              <span className="category-icon">🚫</span>
              <span className="category-name">Без привязки</span>
            </button>
            {expenseCategories.map((c) => (
              <button
                type="button"
                key={c.id}
                className={`category-tile ${linkedCategoryId === c.id ? 'active-tile' : ''}`}
                onClick={() => setLinkedCategoryId(c.id)}
              >
                <span className="category-icon">{c.icon}</span>
                <span className="category-name">{c.name}</span>
              </button>
            ))}
            {title.trim() && !matchingCategory && (
              <button type="button" className="category-tile category-tile-add" onClick={handleCreateLinkedCategory}>
                <span className="category-icon">➕</span>
                <span className="category-name">«{title.trim()}»</span>
              </button>
            )}
          </div>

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
            <button type="button" className="category-edit-cancel" onClick={resetForm}>
              Отмена
            </button>
            <button className="category-edit-save" disabled={busy || !title.trim() || !monthlyPayment || !paymentDay}>
              Создать
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
