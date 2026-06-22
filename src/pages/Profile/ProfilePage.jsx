import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useData } from '../../context/DataContext'
import CategoryEditRow from '../../components/CategoryEditRow'
import { formatAmountInput, sanitizeAmountInput } from '../../lib/format'

export default function ProfilePage() {
  const { profile, logout, updateIncomeSettings } = useAuth()
  const { categories } = useData()
  const navigate = useNavigate()
  const [income, setIncome] = useState(
    profile?.expected_monthly_income ? String(profile.expected_monthly_income).replace('.', ',') : '',
  )
  const [incomeDay, setIncomeDay] = useState(profile?.income_day ? String(profile.income_day) : '')
  const [savingIncome, setSavingIncome] = useState(false)

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  async function handleSaveIncome() {
    const amount = income ? Number(income.replace(',', '.')) : null
    const day = incomeDay ? Number(incomeDay) : null
    setSavingIncome(true)
    try {
      await updateIncomeSettings(amount, day)
    } finally {
      setSavingIncome(false)
    }
  }

  return (
    <div className="page">
      <h2 className="page-title">Профиль</h2>
      <p className="muted">Имя: {profile?.display_name}</p>

      <h3 className="section-title">Зарплата</h3>
      <p className="muted" style={{ marginTop: -8 }}>
        Используется для рекомендаций и напоминаний — сколько остаётся свободно после обязательных платежей и целей
      </p>
      <div className="filters-row">
        <input
          className="auth-input"
          placeholder="Сумма, например 100 000"
          inputMode="decimal"
          value={formatAmountInput(income)}
          onChange={(e) => setIncome(sanitizeAmountInput(e.target.value))}
        />
        <input
          className="auth-input"
          placeholder="Число поступления (1-31)"
          inputMode="numeric"
          maxLength={2}
          value={incomeDay}
          onChange={(e) => setIncomeDay(e.target.value.replace(/\D/g, '').slice(0, 2))}
        />
      </div>
      <button
        type="button"
        className="quick-add-btn income-save-btn"
        onClick={handleSaveIncome}
        disabled={savingIncome}
      >
        Сохранить
      </button>

      <h3 className="section-title">Категории расходов</h3>
      <ul className="category-list">
        {categories.filter((c) => c.type === 'expense').map((c) => (
          <CategoryEditRow key={c.id} category={c} />
        ))}
      </ul>

      <h3 className="section-title">Категории доходов</h3>
      <ul className="category-list">
        {categories.filter((c) => c.type === 'income').map((c) => (
          <CategoryEditRow key={c.id} category={c} />
        ))}
      </ul>

      <button className="logout-btn" onClick={handleLogout}>
        Выйти
      </button>
    </div>
  )
}
