import { Navigate } from 'react-router-dom'
import { dashboardFor } from '../../services/auth'
import useSessionCheck from '../../hooks/useSessionCheck'

export default function RequireRole({ role, children }) {
  const result = useSessionCheck()

  if (!result) return <p role="status">Checking your session…</p>
  if (result.status === 401 || result.status === 403) return <Navigate to="/login" replace />
  if (!result.user) return <p role="alert">Could not check your session. Refresh the page to try again.</p>
  if (result.user.role !== role) return <Navigate to={dashboardFor(result.user.role) || '/login'} replace />
  return children
}
