import { Navigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import KiMiLoader from './KiMiLoader'

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen bg-mesh flex items-center justify-center">
        <KiMiLoader label="Opening KiMi..." />
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/signin" replace />
  }

  return children
}

export default ProtectedRoute
