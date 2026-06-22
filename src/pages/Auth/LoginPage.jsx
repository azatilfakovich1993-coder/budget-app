import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { SB_ENABLED } from '../../supabase/client'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await login(name, pin)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-screen">
      <h1>Бюджет</h1>
      <p className="auth-subtitle">Вход в свой учёт</p>
      {!SB_ENABLED && (
        <p className="auth-subtitle" style={{ marginTop: -16, fontSize: 12 }}>
          Локальный режим: данные хранятся только в этом браузере
        </p>
      )}
      <form className="auth-form" onSubmit={handleSubmit}>
        <input
          className="auth-input"
          placeholder="Имя"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <input
          className="auth-input"
          placeholder="PIN (6 цифр)"
          inputMode="numeric"
          maxLength={6}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
        />
        {error && <div className="auth-error">{error}</div>}
        <button className="auth-submit" disabled={busy || !name || pin.length !== 6}>
          Войти
        </button>
      </form>
      <Link className="auth-link" to="/register">
        Нет аккаунта? Зарегистрироваться
      </Link>
    </div>
  )
}
