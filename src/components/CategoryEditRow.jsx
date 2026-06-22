import { useState } from 'react'
import { ICON_PALETTE } from '../data/iconPalette'
import { useData } from '../context/DataContext'

export default function CategoryEditRow({ category }) {
  const { updateCategory, deleteCategory } = useData()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(category.name)
  const [icon, setIcon] = useState(category.icon)
  const [isEssential, setIsEssential] = useState(Boolean(category.is_essential))
  const [busy, setBusy] = useState(false)

  if (!editing) {
    return (
      <li className="category-list-item" onClick={() => setEditing(true)}>
        <span>
          {category.icon} {category.name}
          {category.is_essential && <span className="category-essential-badge">обязательная</span>}
        </span>
        <span className="category-edit-hint">Изменить</span>
      </li>
    )
  }

  async function handleSave() {
    if (!name.trim()) return
    setBusy(true)
    try {
      await updateCategory({ id: category.id, name: name.trim(), icon, isEssential })
      setEditing(false)
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    setBusy(true)
    try {
      await deleteCategory(category.id)
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="category-list-item category-list-item-editing">
      <input
        className="auth-input"
        value={name}
        onChange={(e) => setName(e.target.value)}
        autoFocus
      />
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
      <label className="essential-checkbox">
        <input
          type="checkbox"
          checked={isEssential}
          onChange={(e) => setIsEssential(e.target.checked)}
        />
        Обязательная категория (питание, ЖКХ и т.п.)
      </label>
      <div className="category-edit-actions">
        <button type="button" className="category-edit-cancel" onClick={() => setEditing(false)} disabled={busy}>
          Отмена
        </button>
        <button type="button" className="category-edit-delete" onClick={handleDelete} disabled={busy}>
          Удалить
        </button>
        <button type="button" className="category-edit-save" onClick={handleSave} disabled={busy || !name.trim()}>
          Сохранить
        </button>
      </div>
    </li>
  )
}
