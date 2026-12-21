import { Navigate, useLocation } from 'react-router-dom'
import { Loader } from './Feedback'
import { useAuth } from '../../hooks/useAuth'

export const ProtectedRoute = ({ children, requireAdmin = false }) => {
  const { isAuthenticated, isAdmin, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <Loader label="Checking session..." />
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/matches" replace />
  }

  return children
}
