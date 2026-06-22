import { formatDateTime, formatMoney } from '../lib/format'

export default function TransactionListItem({ tx }) {
  const isSaving = tx.type === 'saving'
  const isCredit = tx.type === 'credit'
  const sign = tx.type === 'income' ? '+' : '−'

  let icon = tx.category?.icon ?? '💸'
  let label = tx.category?.name ?? 'Без категории'
  if (isSaving) {
    icon = tx.goal?.icon ?? '🎯'
    label = tx.goal?.title ?? 'Цель'
  } else if (isCredit) {
    icon = tx.credit?.icon ?? '💳'
    label = tx.credit?.title ?? 'Кредит'
  }

  return (
    <div className={`transaction-item ${tx.type}`}>
      <span className={`transaction-icon-wrap ${tx.type}`}>{icon}</span>
      <div className="transaction-info">
        <span className="transaction-category">{label}</span>
        <span className="transaction-date">{formatDateTime(tx.occurred_at)}</span>
      </div>
      <span className={`transaction-amount ${tx.type}`}>
        {sign} {formatMoney(tx.amount)}
      </span>
    </div>
  )
}
