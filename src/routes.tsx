import { lazy, Suspense, type ComponentType } from 'react'
import { createBrowserRouter, isRouteErrorResponse, Link, Navigate, Outlet, ScrollRestoration, useRouteError } from 'react-router'
import { PublicLayout } from '@/components/layout/PublicLayout'
import { RequireAuth, RequireRole } from '@/components/layout/AppShell'
import { Loading } from '@/components/ui/misc'
import Landing from '@/pages/public/Landing'
import type { Role } from '@/types/db'

const L = (f: () => Promise<{ default: ComponentType }>) => {
  const C = lazy(f)
  return <C />
}
const Guard = (roles: Role[], f: () => Promise<{ default: ComponentType }>) => <RequireRole roles={roles}>{L(f)}</RequireRole>

function Root() {
  return (
    <>
      <ScrollRestoration />
      <Suspense fallback={<Loading />}>
        <Outlet />
      </Suspense>
    </>
  )
}

function RouteError() {
  const err = useRouteError()
  const msg = isRouteErrorResponse(err) ? `${err.status} ${err.statusText}` : err instanceof Error ? err.message : 'Unknown error'
  return (
    <div className="mx-auto max-w-lg px-6 py-24 text-center">
      <p className="font-display text-3xl text-ink">Алдаа гарлаа</p>
      <p className="mt-2 text-sm text-muted">Something went wrong: {msg}</p>
      <Link to="/" className="mt-6 inline-block text-sm font-semibold text-brand">Нүүр хуудас руу буцах</Link>
    </div>
  )
}

const STAFF: Role[] = ['teacher', 'head', 'admin']

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Root />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Landing /> },
      {
        element: <PublicLayout />,
        children: [
          { path: 'login', element: L(() => import('@/pages/public/Login')) },
          { path: 'join', element: L(() => import('@/pages/public/Join')) },
          { path: 'about', element: L(() => import('@/pages/public/About')) },
          { path: 'privacy', element: L(() => import('@/pages/public/Privacy')) },
          { path: 'verify', element: L(() => import('@/pages/public/VerifyCertificate')) },
          { path: 'verify/:code', element: L(() => import('@/pages/public/VerifyCertificate')) },
          { path: 'u/:publicId', element: L(() => import('@/pages/public/PublicProfile')) },
          { path: 'plant/:code', element: L(() => import('@/pages/public/PlantQR')) },
          { path: 'news', element: L(() => import('@/pages/modules/News')) },
          { path: 'news/:id', element: L(() => import('@/pages/modules/NewsDetail')) },
          { path: 'opportunities', element: L(() => import('@/pages/modules/Opportunities')) },
          { path: 'community', element: L(() => import('@/pages/modules/Community')) },
          { path: 'community/:id', element: L(() => import('@/pages/modules/PostDetail')) },
          { path: 'clubs', element: L(() => import('@/pages/modules/Clubs')) },
          { path: 'clubs/:slug', element: L(() => import('@/pages/modules/ClubDetail')) },
          { path: '*', element: L(() => import('@/pages/public/NotFound')) },
        ],
      },
      {
        path: 'app',
        element: <RequireAuth />,
        children: [
          { index: true, element: L(() => import('@/pages/app/Dashboard')) },
          { path: 'news', element: L(() => import('@/pages/modules/News')) },
          { path: 'news/:id', element: L(() => import('@/pages/modules/NewsDetail')) },
          { path: 'radar', element: L(() => import('@/pages/app/Radar')) },
          { path: 'opportunities', element: L(() => import('@/pages/modules/Opportunities')) },
          { path: 'absd', element: L(() => import('@/pages/app/Absd')) },
          { path: 'applications', element: <Navigate to="/app/absd?tab=mine" replace /> },
          { path: 'review', element: Guard(['org', 'admin', 'head'], () => import('@/pages/app/Review')) },
          { path: 'projects', element: L(() => import('@/pages/app/Projects')) },
          { path: 'projects/:id', element: L(() => import('@/pages/app/ProjectDetail')) },
          { path: 'community', element: L(() => import('@/pages/modules/Community')) },
          { path: 'community/:id', element: L(() => import('@/pages/modules/PostDetail')) },
          { path: 'clubs', element: L(() => import('@/pages/modules/Clubs')) },
          { path: 'clubs/:slug', element: L(() => import('@/pages/modules/ClubDetail')) },
          { path: 'green', element: L(() => import('@/pages/app/Green')) },
          { path: 'portfolio', element: L(() => import('@/pages/app/Portfolio')) },
          { path: 'portfolio/cv', element: L(() => import('@/pages/app/CvPrint')) },
          { path: 'verify', element: Guard(STAFF, () => import('@/pages/app/VerifyQueue')) },
          { path: 'seminars', element: L(() => import('@/pages/app/Seminars')) },
          { path: 'mentoring', element: L(() => import('@/pages/app/Mentoring')) },
          { path: 'faculty', element: L(() => import('@/pages/app/Faculty')) },
          { path: 'career', element: L(() => import('@/pages/app/Career')) },
          { path: 'wellbeing', element: L(() => import('@/pages/app/Wellbeing')) },
          { path: 'tickets', element: L(() => import('@/pages/app/Tickets')) },
          { path: 'thesis', element: L(() => import('@/pages/app/Thesis')) },
          { path: 'admin', element: Guard(['admin', 'head'], () => import('@/pages/app/Admin')) },
          { path: 'settings', element: L(() => import('@/pages/app/Settings')) },
          { path: 'settings/character', element: L(() => import('@/pages/app/CharacterSettings')) },
          { path: '*', element: L(() => import('@/pages/public/NotFound')) },
        ],
      },
    ],
  },
])
