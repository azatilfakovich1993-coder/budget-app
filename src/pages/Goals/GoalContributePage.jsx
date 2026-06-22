import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Numpad from '../../components/Numpad'
import { useData } from '../../context/DataContext'
import { formatMoney, suggestedPace } from '../../lib/format'

const MAX_INT_DIGITS = 9
const MAX_DECIMALS = 2

function amountToBuffer(amount) {
  if (!amount) return ''
  return String(Math.round(amount * 100) / 100).replace('.', ',')
}

export default function GoalContributePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { goals, transactions, addTransaction } = useData()
  const [buffer, setBuffer] = useState('')
  const [saving, setSaving] = useState(false)

  const goal = goals.find((g) => g.id === id)

  if (!goal) {
    navigate('/goals', { replace: true })
    return null
  }

  const saved = transactions
    .filter((t) => t.type === 'saving' && t.goal_id === goal.id)
    .reduce((s, t) => s + Number(t.amount), 0)
  const remaining = Math.max(0, goal.target_amount - saved)
  const pace = suggestedPace(remaining, goal.target_date)

  const amount = buffer ? Number(buffer.replace(',', '.')) : 0

  function handleKey(key) {
    if (key === '⌫') {
      setBuffer((b) => b.slice(0, -1))
      return
    }
    setBuffer((b) => {
      if (key === ',') {
        if (b.includes(',')) return b
        return b === '' ? '0,' : b + ','
      }
      const [intPart, decPart] = b.split(',')
      if (decPart !== undefined) {
        if (decPart.length >= MAX_DECIMALS) return b
        return b + key
      }
      const nextInt = (intPart ?? '') + key
      if (nextInt.replace(/^0+/, '').length > MAX_INT_DIGITS) return b
      return b + key
    })
  }

  async function handleSave() {
    if (amount <= 0) return
    setSaving(true)
    try {
      await addTransaction({ type: 'saving', amount, goalId: goal.id })
      navigate('/goals', { replace: true })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="entry-screen">
      <p className="category-subtitle">Внести в «{goal.icon} {goal.title}»</p>

      <div className="entry-amount">
        <span>{buffer || '0'}</span>
        <span className="entry-amount-currency">₽</span>
      </div>

      {remaining > 0 && pace.monthly > 0 && (
        <button
          type="button"
          className="quick-fill-chip"
          onClick={() => setBuffer(amountToBuffer(pace.monthly))}
        >
          Рекомендуемо: {formatMoney(pace.monthly)}
        </button>
      )}

      <Numpad onKey={handleKey} />

      <button type="button" className="entry-next goal" disabled={amount <= 0 || saving} onClick={handleSave}>
        Внести
      </button>
    </div>
  )
}
