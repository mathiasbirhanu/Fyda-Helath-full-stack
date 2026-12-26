import {
  createRootRoute,
  Link,
  Outlet,
  useLocation,
  useNavigate,
} from '@tanstack/react-router'
import { Home, LogIn } from 'lucide-react'
import { useTranslation } from '@fyda/i18n'
import { AppShell } from '@fyda/ui/components/app-shell'
import { NotFoundPage, RouteErrorPage } from '@fyda/ui/components/error-page'
import { PageSkeleton } from '@fyda/ui/components/loading-states'
import { useEffect } from 'react'
import {
  clearPortalSession,
  getPortalSession,
  restorePortalSession,
  usePortalSession,
} from '../lib/portal-api'

function RootLayout() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const pathname = useLocation({ select: (location) => location.pathname })
  const session = usePortalSession()

  useEffect(() => {
    void restorePortalSession()
  }, [])

  useEffect(() => {
    if (pathname === '/login' && getPortalSession()) {
      void navigate({ to: '/', replace: true })
    }
  }, [navigate, pathname, session])

  if (pathname === '/login') {
    return <Outlet />
  }

  return (
    <AppShell
      appName="Fyda Portal"
      appTagline="Patient access"
      title="Patient portal"
      user={
        session
          ? {
              name: session.fullName ?? session.phoneNumber ?? 'Patient',
              detail: 'Patient',
            }
          : undefined
      }
      onSignOut={
        session
          ? () => {
              clearPortalSession()
              void navigate({ to: '/login', replace: true })
            }
          : undefined
      }
      navItems={[
        {
          title: t('common.home'),
          isActive: pathname === '/',
          node: (
            <Link to="/">
              <Home className="size-4" />
              <span>{t('common.home')}</span>
            </Link>
          ),
        },
        {
          title: t('common.login'),
          isActive: pathname === '/login',
          node: (
            <Link to="/login">
              <LogIn className="size-4" />
              <span>{t('common.login')}</span>
            </Link>
          ),
        },
      ]}
    >
      <Outlet />
    </AppShell>
  )
}

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: () => <NotFoundPage />,
  errorComponent: RouteErrorPage,
  pendingComponent: PageSkeleton,
})
