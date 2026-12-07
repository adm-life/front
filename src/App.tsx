import { lazy, Suspense } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AppShell } from '@/components/AppShell'
import { useAuth } from '@/stores/auth'
import { Login } from '@/pages/Login'
import { Register } from '@/pages/Register'

const Onboarding = lazy(() => import('@/pages/Onboarding').then((module) => ({ default: module.Onboarding })))
const Dashboard = lazy(() => import('@/pages/Dashboard').then((module) => ({ default: module.Dashboard })))
const Flows = lazy(() => import('@/pages/Flows').then((module) => ({ default: module.Flows })))
const FlowEditor = lazy(() => import('@/pages/FlowEditor').then((module) => ({ default: module.FlowEditor })))
const Inbox = lazy(() => import('@/pages/Inbox').then((module) => ({ default: module.Inbox })))
const Contacts = lazy(() => import('@/pages/Contacts').then((module) => ({ default: module.Contacts })))
const Analytics = lazy(() => import('@/pages/Analytics').then((module) => ({ default: module.Analytics })))
const Settings = lazy(() => import('@/pages/Settings').then((module) => ({ default: module.Settings })))
const NotFound = lazy(() => import('@/pages/NotFound').then((module) => ({ default: module.NotFound })))

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
  },
})

function PageLoader() {
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <div className="flex items-center gap-2 text-sm text-ink-500">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
        Carregando…
      </div>
    </div>
  )
}

function RequireAuth() {
  const token = useAuth((state) => state.token)
  if (!token) return <Navigate to="/login" replace />
  return <Outlet />
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/onboarding" element={<Onboarding />} />

            <Route element={<RequireAuth />}>
              <Route element={<AppShell />}>
                <Route index element={<Dashboard />} />
                <Route path="flows" element={<Flows />} />
                <Route path="flows/:flowId" element={<FlowEditor />} />
                <Route path="inbox" element={<Inbox />} />
                <Route path="inbox/:conversationId" element={<Inbox />} />
                <Route path="contacts" element={<Contacts />} />
                <Route path="analytics" element={<Analytics />} />
                <Route path="settings/*" element={<Settings />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
      <Toaster position="top-right" richColors closeButton />
    </QueryClientProvider>
  )
}
