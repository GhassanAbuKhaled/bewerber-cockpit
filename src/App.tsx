import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { PageLoading } from '@/components/page-loading'
import { PublicLayout } from '@/components/public-layout'
import { RequireAuth } from '@/components/require-auth'
import { ScrollToTop } from '@/components/scroll-to-top'
import { ApplyPage } from '@/pages/apply-page'
import { JobsPage } from '@/pages/jobs-page'
import { NotFoundPage } from '@/pages/not-found-page'

// Applicants open the short form on their phone, often on mobile data.
// Everything they do not need there (cockpit, live demo, login, privacy text) is loaded on demand.
const LivePage = lazy(() => import('@/pages/live-page').then((module) => ({ default: module.LivePage })))
const DashboardLayout = lazy(() =>
  import('@/components/dashboard-layout').then((module) => ({ default: module.DashboardLayout })),
)
const DashboardHome = lazy(() => import('@/pages/dashboard-home').then((module) => ({ default: module.DashboardHome })))
const LeadsPage = lazy(() => import('@/pages/leads-page').then((module) => ({ default: module.LeadsPage })))
const OnboardingPage = lazy(() =>
  import('@/pages/onboarding-page').then((module) => ({ default: module.OnboardingPage })),
)
const LoginPage = lazy(() => import('@/pages/login-page').then((module) => ({ default: module.LoginPage })))
const PrivacyPage = lazy(() => import('@/pages/privacy-page').then((module) => ({ default: module.PrivacyPage })))
const CampaignPage = lazy(() => import('@/pages/campaign-page').then((module) => ({ default: module.CampaignPage })))
const CreativeRenderPage = lazy(() =>
  import('@/pages/creative-render-page').then((module) => ({ default: module.CreativeRenderPage })),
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
            {/* Start page: the login with the demo accounts. */}
            <Route index element={<LoginPage />} />
            {/* The login used to live here; old links and bookmarks keep working. */}
            <Route path="login" element={<Navigate to="/" replace />} />
            <Route path="stellen" element={<JobsPage />} />
            <Route path="bewerben/:jobId" element={<ApplyPage />} />
            <Route path="datenschutz" element={<PrivacyPage />} />
          </Route>

          {/* One ad creative at its real size, for the PNG export. No page chrome. */}
          <Route path="creative/:angle/:format" element={<CreativeRenderPage />} />

          {/* Live demo: the short application and the cockpit side by side. */}
          <Route path="live" element={<LivePage />} />

          <Route
            path="dashboard"
            element={
              <RequireAuth>
                <DashboardLayout />
              </RequireAuth>
            }
          >
            {/* One page for the list and for an opened applicant: the drawer slides over the list. */}
            <Route element={<DashboardHome />}>
              <Route index element={null} />
              <Route path="bewerbung/:id" element={null} />
            </Route>
            <Route path="leads" element={<LeadsPage />} />
            <Route path="onboarding" element={<OnboardingPage />} />
            {/* Steps 4 and 5: landing page, creatives, approval. Without an id: the newest campaign. */}
            <Route path="kampagne" element={<CampaignPage />} />
            <Route path="kampagne/:id" element={<CampaignPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </HashRouter>
  )
}
