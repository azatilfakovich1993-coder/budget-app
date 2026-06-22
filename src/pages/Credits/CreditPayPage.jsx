import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Numpad from '../../components/Numpad'
import { useData } from '../../context/DataContext'
import { formatMoney } from '../../lib/format'

const MAX_INT_DIGITS = 9
const MAX_DECIMALS = 2

function amountToBuffer(amount) {
  if (!amount) return ''
  return String(amount).replace('.', ',')
}

export default function CreditPayPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { credits, addTransaction } = useData()
  const credit = credits.find((c) => c.id === id)
  const [buffer, setBuffer] = useState('')
  const [saving, setSaving] = useState(false)

  if (!credit) {
    navigate('/credits', { replace: true })
    return null
  }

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
      await addTransaction({ type: 'credit', amount, creditId: credit.id })
      navigate('/credits', { replace: true })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="entry-screen">
      <p className="category-subtitle">Оплата «{credit.icon} {credit.title}»</p>

      <div className="entry-amount">
        <span>{buffer || '0'}</span>
        <span className="entry-amount-currency">₽</span>
      </div>

      <button
        type="button"
        className="quick-fill-chip"
        onClick={() => setBuffer(amountToBuffer(credit.monthly_payment))}
      >
        Платёж: {formatMoney(credit.monthly_payment)}
      </button>

      <Numpad onKey={handleKey} />

      <button type="button" className="entry-next credit" disabled={amount <= 0 || saving} onClick={handleSave}>
        Оплатить
      </button>
    </div>
  )
}
