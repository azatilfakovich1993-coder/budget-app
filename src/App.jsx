import { HashRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { DataProvider } from './context/DataContext'
import { SB_ENABLED } from './supabase/client'
import BottomNav from './components/BottomNav'
import LoginPage from './pages/Auth/LoginPage'
import RegisterPage from './pages/Auth/RegisterPage'
import QuickEntryPage from './pages/Entry/QuickEntryPage'
import CategoryPickPage from './pages/Entry/CategoryPickPage'
import DashboardPage from './pages/Dashboard/DashboardPage'
import HistoryPage from './pages/History/HistoryPage'
import AnalyticsPage from './pages/Analytics/AnalyticsPage'
import ProfilePage from './pages/Profile/ProfilePage'
import GoalsPage from './pages/Goals/GoalsPage'
import GoalContributePage from './pages/Goals/GoalContributePage'
import CreditsPage from './pages/Credits/CreditsPage'
import CreditPayPage from './pages/Credits/CreditPayPage'

function AppLayout() {
  const { session, loading } = useAuth()

  if (loading) return <div className="splash">Загрузка…</div>
  if (!session) return <Navigate to="/login" replace />

  return (
    <DataProvider>
      <div className="app-shell">
        {!SB_ENABLED && (
          <div className="local-mode-banner">
            Локальный режим: данные хранятся только в этом браузере
          </div>
        )}
        <div className="app-content">
          <Outlet />
        </div>
        <BottomNav />
      </div>
    </DataProvider>
  )
}

function PublicOnly({ children }) {
  const { session, loading } = useAuth()
  if (loading) return <div className="splash">Загрузка…</div>
  if (session) return <Navigate to="/" replace />
  return children
}

export default function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <Routes>
          <Route
            path="/login"
            element={(
              <PublicOnly>
                <LoginPage />
              </PublicOnly>
            )}
          />
          <Route
            path="/register"
            element={(
              <PublicOnly>
                <RegisterPage />
              </PublicOnly>
            )}
          />
          <Route element={<AppLayout />}>
            <Route path="/" element={<QuickEntryPage />} />
            <Route path="/category" element={<CategoryPickPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/goals" element={<GoalsPage />} />
            <Route path="/goals/:id/add" element={<GoalContributePage />} />
            <Route path="/credits" element={<CreditsPage />} />
            <Route path="/credits/:id/pay" element={<CreditPayPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </HashRouter>
  )
}
