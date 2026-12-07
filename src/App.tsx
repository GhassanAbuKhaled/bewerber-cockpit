import { lazy, Suspense } from 'react'
import { HashRouter, Route, Routes } from 'react-router'
import { PageLoading } from '@/components/page-loading'
import { PublicLayout } from '@/components/public-layout'
import { RequireAuth } from '@/components/require-auth'
import { ScrollToTop } from '@/components/scroll-to-top'
import { ApplyPage } from '@/pages/apply-page'
import { JobsPage } from '@/pages/jobs-page'
import { LoginPage } from '@/pages/login-page'
import { NotFoundPage } from '@/pages/not-found-page'
import { PrivacyPage } from '@/pages/privacy-page'

// Applicants open the short form on their phone, often on mobile data.
// The dashboard is loaded only for people who log in.
const DashboardLayout = lazy(() =>
  import('@/components/dashboard-layout').then((module) => ({ default: module.DashboardLayout })),
)
const DashboardHome = lazy(() =>
  import('@/pages/dashboard-home').then((module) => ({ default: module.DashboardHome })),
)
const LeadsPage = lazy(() => import('@/pages/leads-page').then((module) => ({ default: module.LeadsPage })))
const ApplicationDetailPage = lazy(() =>
  import('@/pages/application-detail-page').then((module) => ({ default: module.ApplicationDetailPage })),
)

/**
 * HashRouter: GitHub Pages serves static files only, so the route lives after
 * the "#" and every deep link works without server configuration.
 */
export default function App() {
  return (
    <HashRouter>
      <ScrollToTop />
      <Suspense fallback={<PageLoading />}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route index element={<JobsPage />} />
            <Route path="stellen" element={<JobsPage />} />
            <Route path="bewerben/:jobId" element={<ApplyPage />} />
            <Route path="datenschutz" element={<PrivacyPage />} />
            <Route path="login" element={<LoginPage />} />
          </Route>

          <Route
            path="dashboard"
            element={
              <RequireAuth>
                <DashboardLayout />
              </RequireAuth>
            }
          >
            <Route index element={<DashboardHome />} />
            <Route path="bewerbung/:id" element={<ApplicationDetailPage />} />
            <Route path="leads" element={<LeadsPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </HashRouter>
  )
}
