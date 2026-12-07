import { Navigate } from 'react-router'
import { PageLoading } from '@/components/page-loading'
import { useAuth } from '@/lib/auth-context'
import { useProfile } from '@/lib/queries'
import { ApplicationsPage } from '@/pages/applications-page'

/** Start page after login: a client sees its applications, the agency its leads. */
export function DashboardHome() {
  const { session } = useAuth()
  const profile = useProfile(session?.user.id)

  if (profile.isPending) return <PageLoading />
  if (profile.data?.role === 'agentur') return <Navigate to="/dashboard/leads" replace />

  return <ApplicationsPage />
}
