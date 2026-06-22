export default function CategoryGrid({ categories, onSelect, onAddNew }) {
  return (
    <div className="category-grid">
      {categories.map((cat) => (
        <button
          key={cat.id}
          type="button"
          className="category-tile"
          onClick={() => onSelect(cat)}
        >
          <span className="category-icon">{cat.icon}</span>
          <span className="category-name">{cat.name}</span>
        </button>
      ))}
      <button type="button" className="category-tile category-tile-add" onClick={onAddNew}>
        <span className="category-icon">➕</span>
        <span className="category-name">Своя</span>
      </button>
    </div>
  )
}
