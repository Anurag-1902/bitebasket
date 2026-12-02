import { Navigate, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'

import { useAuth } from '../store/auth'
import { LoadingBlock } from './ui'

/**
 * Route guard.
 *
 * Worth being clear about what this is and is not: it hides a page from
 * someone who should not see it. It is not security. The real enforcement
 * is `require_admin` inside each service, which a browser cannot reach
 * around. This only stops the UI from rendering a page that would fail.
 */
export default function ProtectedRoute({
  children,
  adminOnly = false,
}: {
  children: ReactNode
  adminOnly?: boolean
}) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <LoadingBlock label="Checking your session" />

  if (!user) {
    // Remember where they were headed, so signing in returns them there.
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (adminOnly && user.role !== 'ADMIN') {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}
