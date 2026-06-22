import { Link, useLocation } from 'react-router-dom'

const TABS = [
  { to: '/', label: 'Ввод', icon: '➕', match: ['/'] },
  { to: '/dashboard', label: 'Главная', icon: '🏠', match: ['/dashboard'] },
  { to: '/history', label: 'История', icon: '📜', match: ['/history'] },
  { to: '/goals', label: 'Цели', icon: '🎯', match: ['/goals'] },
  { to: '/credits', label: 'Платежи', icon: '💳', match: ['/credits'] },
  { to: '/analytics', label: 'Анализ', icon: '📊', match: ['/analytics'] },
  { to: '/profile', label: 'Профиль', icon: '👤', match: ['/profile'] },
]

export default function BottomNav() {
  const location = useLocation()

  return (
    <nav className="bottom-nav">
      {TABS.map((tab) => {
        const isActive = tab.match.some((m) =>
          m === '/' ? location.pathname === '/' : location.pathname.startsWith(m),
        )
        return (
          <Link key={tab.to} to={tab.to} className={`bottom-nav-item ${isActive ? 'active' : ''}`}>
            <span className="bottom-nav-icon">{tab.icon}</span>
            <span className="bottom-nav-label">{tab.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
