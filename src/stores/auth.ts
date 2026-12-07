import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Session } from '@/lib/api'

interface AuthState {
  user: Session['user'] | null
  workspace: Session['workspace'] | null
  token: string | null
  onboardingDone: boolean
  setSession: (session: Session) => void
  finishOnboarding: () => void
  logout: () => void
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      workspace: null,
      token: null,
      onboardingDone: false,
      setSession: (session) =>
        set({ user: session.user, workspace: session.workspace, token: session.token }),
      finishOnboarding: () => set({ onboardingDone: true }),
      logout: () => set({ user: null, workspace: null, token: null, onboardingDone: false }),
    }),
    { name: 'df.auth' },
  ),
)
