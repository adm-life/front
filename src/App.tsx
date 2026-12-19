import { lazy, Suspense, useEffect } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AppShell } from '@/components/AppShell'
import { OrbitRing } from '@/components/Orbit'
import { RequirePlanResource } from '@/components/PlanGate'
import { useAuth } from '@/stores/auth'
import { usePrivacy } from '@/stores/privacy'
import { api, ApiError } from '@/lib/api'
import { Login } from '@/pages/Login'
import { Register } from '@/pages/Register'
import { ForgotPassword } from '@/pages/ForgotPassword'
import { ResetPassword } from '@/pages/ResetPassword'
import { ValidateEmail } from '@/pages/ValidateEmail'

const Dashboard = lazy(() => import('@/pages/Dashboard').then((module) => ({ default: module.Dashboard })))
const Transactions = lazy(() => import('@/pages/Transactions').then((module) => ({ default: module.Transactions })))
const Budgets = lazy(() => import('@/pages/Budgets').then((module) => ({ default: module.Budgets })))
const Goals = lazy(() => import('@/pages/Goals').then((module) => ({ default: module.Goals })))
const Simulators = lazy(() => import('@/pages/Simulators').then((module) => ({ default: module.Simulators })))
const Projections = lazy(() => import('@/pages/Projections').then((module) => ({ default: module.Projections })))
const Projects = lazy(() => import('@/pages/Projects').then((module) => ({ default: module.Projects })))
const Library = lazy(() => import('@/pages/Library').then((module) => ({ default: module.Library })))
const Videos = lazy(() => import('@/pages/Videos').then((module) => ({ default: module.Videos })))
const Curatorship = lazy(() => import('@/pages/Curatorship').then((module) => ({ default: module.Curatorship })))
const Plans = lazy(() => import('@/pages/Plans').then((module) => ({ default: module.Plans })))
const Export = lazy(() => import('@/pages/Export').then((module) => ({ default: module.Export })))
const Admin = lazy(() => import('@/pages/Admin').then((module) => ({ default: module.Admin })))
const Settings = lazy(() => import('@/pages/Settings').then((module) => ({ default: module.Settings })))
const NotFound = lazy(() => import('@/pages/NotFound').then((module) => ({ default: module.NotFound })))
const Subscribe = lazy(() => import('@/pages/Subscribe').then((module) => ({ default: module.Subscribe })))
const Privacy = lazy(() => import('@/pages/Privacy').then((module) => ({ default: module.Privacy })))
const SharedGoal = lazy(() => import('@/pages/SharedGoal').then((module) => ({ default: module.SharedGoal })))

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
  },
})

function PageLoader() {
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <div className="flex flex-col items-center gap-2 text-sm text-ink-500">
        <OrbitRing size={52} className="text-brand-600" />
        Carregando…
      </div>
    </div>
  )
}

function SessionBootstrap() {
  const token = useAuth((state) => state.token)
  const updateUser = useAuth((state) => state.updateUser)
  const logout = useAuth((state) => state.logout)

  useEffect(() => {
    if (!token) return
    api.users
      .me()
      .then(updateUser)
      .catch((error: unknown) => {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) logout()
      })
  }, [token, updateUser, logout])

  return null
}

function RequireAuth() {
  const token = useAuth((state) => state.token)
  if (!token) return <Navigate to="/login" replace />
  return <Outlet />
}

function RequireAdmin() {
  const user = useAuth((state) => state.user)
  if ((user?.type ?? user?.role) !== 'admin') return <Navigate to="/" replace />
  return <Outlet />
}

export default function App() {
  // Assinatura única: quando o modo privacidade muda, a árvore toda redesenha
  // e os formatadores de moeda aplicam a máscara.
  usePrivacy((state) => state.hidden)

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <SessionBootstrap />
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/cadastro" element={<Register />} />
            <Route path="/esqueci-senha" element={<ForgotPassword />} />
            <Route path="/redefinir-senha" element={<ResetPassword />} />
            <Route path="/validate" element={<ValidateEmail />} />
            <Route path="/assinar" element={<Subscribe />} />
            <Route path="/privacidade" element={<Privacy />} />
            <Route path="/meta/:token" element={<SharedGoal />} />

            <Route element={<RequireAuth />}>
              <Route element={<AppShell />}>
                <Route index element={<Dashboard />} />
                <Route
                  path="lancamentos"
                  element={
                    <RequirePlanResource resource="transactions">
                      <Transactions />
                    </RequirePlanResource>
                  }
                />
                <Route
                  path="orcamentos"
                  element={
                    <RequirePlanResource resource="budgets">
                      <Budgets />
                    </RequirePlanResource>
                  }
                />
                <Route
                  path="metas"
                  element={
                    <RequirePlanResource resource="goals">
                      <Goals />
                    </RequirePlanResource>
                  }
                />
                <Route
                  path="simuladores"
                  element={
                    <RequirePlanResource resource="simulators">
                      <Simulators />
                    </RequirePlanResource>
                  }
                />
                <Route
                  path="projecoes"
                  element={
                    <RequirePlanResource resource="projections">
                      <Projections />
                    </RequirePlanResource>
                  }
                />
                <Route
                  path="projetos"
                  element={
                    <RequirePlanResource resource="projects">
                      <Projects />
                    </RequirePlanResource>
                  }
                />
                <Route
                  path="biblioteca"
                  element={
                    <RequirePlanResource resource="library">
                      <Library />
                    </RequirePlanResource>
                  }
                />
                <Route
                  path="videos"
                  element={
                    <RequirePlanResource resource="videos">
                      <Videos />
                    </RequirePlanResource>
                  }
                />
                <Route path="loja" element={<Navigate to="/planos" replace />} />
                <Route path="planos" element={<Plans />} />
                <Route
                  path="exportar"
                  element={
                    <RequirePlanResource resource="exportData">
                      <Export />
                    </RequirePlanResource>
                  }
                />
                <Route path="configuracoes" element={<Settings />} />
                <Route element={<RequireAdmin />}>
                  <Route path="curadoria" element={<Curatorship />} />
                  <Route path="gestao" element={<Admin />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
      <Toaster position="bottom-right" richColors closeButton />
    </QueryClientProvider>
  )
}
