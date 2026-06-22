import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Numpad from '../../components/Numpad'

const MAX_INT_DIGITS = 9
const MAX_DECIMALS = 2

export default function QuickEntryPage() {
  const navigate = useNavigate()
  const [type, setType] = useState('expense')
  const [buffer, setBuffer] = useState('')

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

  function handleNext() {
    if (amount <= 0) return
    navigate('/category', { state: { type, amount } })
  }

  return (
    <div className="entry-screen">
      <div className="entry-type-toggle">
        <button
          type="button"
          className={`entry-type-btn ${type === 'expense' ? 'active expense' : ''}`}
          onClick={() => setType('expense')}
        >
          Расход
        </button>
        <button
          type="button"
          className={`entry-type-btn ${type === 'income' ? 'active income' : ''}`}
          onClick={() => setType('income')}
        >
          Доход
        </button>
      </div>

      <div className="entry-amount">
        <span>{buffer || '0'}</span>
        <span className="entry-amount-currency">₽</span>
      </div>

      <Numpad onKey={handleKey} />

      <button
        type="button"
        className={`entry-next ${type}`}
        disabled={amount <= 0}
        onClick={handleNext}
      >
        Далее
      </button>
    </div>
  )
}
