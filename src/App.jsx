import { lazy, Suspense, useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { subscribeToCoupleRealtimeNotifications } from './lib/notifications'
import ProtectedRoute from './components/ProtectedRoute'
import Navigation from './components/Navigation'
import KiMiLoader from './components/KiMiLoader'
import OfflineBanner from './components/OfflineBanner'
import './App.css'

const Home = lazy(() => import('./pages/Home'))
const Events = lazy(() => import('./pages/Events'))
const Memories = lazy(() => import('./pages/Memories'))
const WishList = lazy(() => import('./pages/WishList'))
const Chats = lazy(() => import('./pages/Chats'))
const Games = lazy(() => import('./pages/Games'))
const Settings = lazy(() => import('./pages/Settings'))
const SignIn = lazy(() => import('./pages/SignIn'))
const SignUp = lazy(() => import('./pages/SignUp'))

function PageFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <KiMiLoader label="Loading..." />
    </div>
  )
}

function AppRoutes() {
  const { user } = useAuth()

  useEffect(() => {
    if (!user) return
    const unsubAlerts = subscribeToCoupleRealtimeNotifications(user.id)
    const prefetch = () => {
      import('./pages/Events')
      import('./pages/Games')
      import('./pages/Memories')
      import('./pages/WishList')
      import('./pages/Chats')
    }
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(prefetch)
      return () => {
        unsubAlerts()
        window.cancelIdleCallback(id)
      }
    }
    const t = setTimeout(prefetch, 1200)
    return () => {
      unsubAlerts()
      clearTimeout(t)
    }
  }, [user])

  return (
    <div className="bg-mesh min-h-screen text-[#F5EFE6] overflow-x-hidden relative">
      {/* Subtle playful screen-level shapes inspired by 2Gather */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        <div className="absolute -top-10 -right-10 w-36 h-36 rounded-full bg-[#FF6B6B]/15" />
        <div className="absolute top-44 -left-8 w-20 h-20 rounded-[24px] rotate-12 bg-[#FFE066]/35" />
        <div className="absolute top-[52%] -right-6 w-16 h-16 rounded-full bg-[#74D680]/25" />
        <div className="absolute bottom-28 left-4 w-10 h-10 rounded-xl -rotate-12 bg-[#66B2FF]/25" />
        <svg
          viewBox="0 0 80 28"
          className="absolute top-24 right-5 w-16 h-6 text-[#FF6B6B]/25"
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
        >
          <path d="M4 18 Q 20 4, 38 16 T 74 12" />
        </svg>
      </div>

      <div className="max-w-3xl mx-auto relative z-10 safe-area-top">
        <OfflineBanner />
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/signin" element={user ? <Navigate to="/" replace /> : <SignIn />} />
            <Route path="/signup" element={user ? <Navigate to="/" replace /> : <SignUp />} />

            <Route path="/" element={
              <ProtectedRoute>
                <Home />
              </ProtectedRoute>
            } />
            <Route path="/events" element={
              <ProtectedRoute>
                <Events />
              </ProtectedRoute>
            } />
            <Route path="/games" element={
              <ProtectedRoute>
                <Games />
              </ProtectedRoute>
            } />
            <Route path="/memories" element={
              <ProtectedRoute>
                <Memories />
              </ProtectedRoute>
            } />
            <Route path="/wishlist" element={
              <ProtectedRoute>
                <WishList />
              </ProtectedRoute>
            } />
            <Route path="/chats" element={
              <ProtectedRoute>
                <Chats />
              </ProtectedRoute>
            } />
            <Route path="/settings" element={
              <ProtectedRoute>
                <Settings />
              </ProtectedRoute>
            } />
          </Routes>
        </Suspense>
      </div>
      {user && <Navigation />}
    </div>
  )
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
