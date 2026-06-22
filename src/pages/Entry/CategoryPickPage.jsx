import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import CategoryGrid from '../../components/CategoryGrid'
import { useData } from '../../context/DataContext'
import { formatMoney } from '../../lib/format'
import { ICON_PALETTE } from '../../data/iconPalette'

export default function CategoryPickPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { categories, addTransaction, addCategory } = useData()
  const [saving, setSaving] = useState(false)
  const [newName, setNewName] = useState('')
  const [newIcon, setNewIcon] = useState(ICON_PALETTE[0])
  const [showNewForm, setShowNewForm] = useState(false)

  const entry = location.state

  if (!entry) {
    navigate('/', { replace: true })
    return null
  }

  const { type, amount } = entry
  const list = categories.filter((c) => c.type === type)

  async function save(categoryId) {
    setSaving(true)
    try {
      await addTransaction({ type, amount, categoryId })
      navigate('/dashboard', { replace: true })
    } finally {
      setSaving(false)
    }
  }

  async function handleAddNew(e) {
    e.preventDefault()
    if (!newName.trim()) return
    const cat = await addCategory({ name: newName.trim(), type, icon: newIcon })
    await save(cat.id)
  }

  return (
    <div className="category-screen">
      <div className="category-header">
        <span className={`category-amount ${type}`}>{formatMoney(amount)}</span>
        <span className="category-subtitle">
          {type === 'expense' ? 'Куда потратил?' : 'Откуда доход?'}
        </span>
      </div>

      {!showNewForm ? (
        <CategoryGrid
          categories={list}
          onSelect={(cat) => save(cat.id)}
          onAddNew={() => setShowNewForm(true)}
        />
      ) : (
        <form className="category-new-form" onSubmit={handleAddNew}>
          <input
            className="auth-input"
            placeholder="Название категории"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            autoFocus
          />
          <span className="muted">Значок</span>
          <div className="icon-palette">
            {ICON_PALETTE.map((icon) => (
              <button
                type="button"
                key={icon}
                className={`icon-palette-item ${icon === newIcon ? 'active' : ''}`}
                onClick={() => setNewIcon(icon)}
              >
                {icon}
              </button>
            ))}
          </div>
          <button className="auth-submit" disabled={!newName.trim() || saving}>
            Создать и сохранить
          </button>
        </form>
      )}

      {saving && <div className="category-saving">Сохраняю…</div>}
    </div>
  )
}
