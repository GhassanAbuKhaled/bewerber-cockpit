import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { PageLoading } from '@/components/page-loading'
import { useAuth } from '@/lib/auth-context'

/** Sends visitors without a session to the login (the start page) and back afterwards. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth()
  const location = useLocation()

  if (loading) return <PageLoading />

  if (!session) {
    return <Navigate to="/" replace state={{ from: location.pathname }} />
  }

  return children
}
