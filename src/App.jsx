
import { useState, useEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { useMode } from './context/ModeContext'

import MainLayout from './layouts/MainLayout'
import Header from './components/Header'
import SplashScreen from './components/SplashScreen'

import Auth from './pages/Auth'
import Register from './pages/Register'
import CrearPassword from './pages/CrearPassword'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'

import Inicio from './pages/Inicio'
import MiDinero from './pages/MiDinero'
import Presupuestos from './pages/Presupuestos'
import Historial from './pages/Historial'
import ResumenSemanal from './pages/ResumenSemanal'
import BalanceMensual from './pages/BalanceMensual'
import MetasAhorro from './pages/MetasAhorro'
import ExportarExcel from './pages/ExportarExcel'
import ModoLite from './pages/ModoLite'
import Ajustes from './pages/Ajustes'

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950">
      <span className="w-8 h-8 rounded-full border-[3px] border-brand-200 dark:border-brand-900 border-t-brand-600 dark:border-t-brand-400 animate-spin" />
    </div>
  )
}

function ProtectedRoute({ children }) {
  const {
    user,
    loading,
    necesitaPassword
  } = useAuth()

  if (loading) {
    return <LoadingScreen />
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (necesitaPassword) {
    return <Navigate to="/crear-password" replace />
  }

  return children
}

function AuthenticatedRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return <LoadingScreen />
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return children
}

function AppShell() {
  const { mode } = useMode()
  const { pathname } = useLocation()

  // Modo Express

  if (mode === 'lite') {
    if (pathname === '/ajustes') {
      return (
        <>
          <Header />

          <main className="p-4">
            <Ajustes />
          </main>
        </>
      )
    }

    return <ModoLite />
  }

  // Modo Estándar

  return (
    <MainLayout>
      <Routes>

        <Route
          path="/"
          element={<Inicio />}
        />

        <Route
          path="/mi-dinero"
          element={<MiDinero />}
        />

        <Route
          path="/presupuestos"
          element={<Presupuestos />}
        />

        <Route
          path="/historial"
          element={<Historial />}
        />

        <Route
          path="/resumen-semanal"
          element={<ResumenSemanal />}
        />

        <Route
          path="/balance-mensual"
          element={<BalanceMensual />}
        />

        <Route
          path="/metas-ahorro"
          element={<MetasAhorro />}
        />

        <Route
          path="/exportar"
          element={<ExportarExcel />}
        />

        <Route
          path="/ajustes"
          element={<Ajustes />}
        />

        {/* Evitar páginas vacías */}

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>
    </MainLayout>
  )
}

const SPLASH_MIN_MS = 2200

export default function App() {
  const { loading: authLoading } = useAuth()

  const [minTimeElapsed, setMinTimeElapsed] = useState(false)

  useEffect(() => {
    const timer = setTimeout(
      () => setMinTimeElapsed(true),
      SPLASH_MIN_MS
    )

    return () => clearTimeout(timer)
  }, [])

  if (!minTimeElapsed || authLoading) {
    return <SplashScreen />
  }

  return (
    <Routes>

      <Route
        path="/login"
        element={<Auth />}
      />

      <Route
        path="/register"
        element={<Register />}
      />

      <Route
        path="/crear-password"
        element={
          <AuthenticatedRoute>
            <CrearPassword />
          </AuthenticatedRoute>
        }
      />

      <Route
        path="/forgot-password"
        element={<ForgotPassword />}
      />

      <Route
        path="/reset-password"
        element={<ResetPassword />}
      />

      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      />

    </Routes>
  )
}
