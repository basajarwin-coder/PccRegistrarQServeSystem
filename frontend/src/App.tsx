import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './styles/theme.css'
import './styles/tv.css'
import './styles/cards.css'
import './styles/admin.css'
import './styles/reports.css'
import { AdminPage } from './pages/AdminPage'
import { CardsPage } from './pages/CardsPage'
import { DisplayPage } from './pages/DisplayPage'
import { LoginPage } from './pages/LoginPage'
import { MenuPage } from './pages/MenuPage'
import { ReportsPage } from './pages/ReportsPage'
import { WindowPage } from './pages/WindowPage'
import { supabaseConfigured } from './supabase'

function SetupWarning() {
  return (
    <main style={{ padding: 20 }}>
      <div className="card" style={{ maxWidth: 620, margin: '10vh auto' }}>
        <h2>Supabase setup required</h2>
        <p>
          Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to{' '}
          <code>frontend/.env.local</code>, then run the SQL migration in Supabase.
        </p>
      </div>
    </main>
  )
}

function App() {
  if (!supabaseConfigured) return <SetupWarning />
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<MenuPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/window/:id" element={<WindowPage />} />
        <Route path="/display" element={<DisplayPage />} />
        <Route path="/cards" element={<CardsPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
