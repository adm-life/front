import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AuthSession, User } from '@/types'

interface AuthState {
  user: User | null
  token: string | null
  setSession: (session: AuthSession) => void
  updateUser: (user: User) => void
  logout: () => void
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      setSession: (session) => set({ user: session.user, token: session.token }),
      updateUser: (user) => set({ user }),
      logout: () => set({ user: null, token: null }),
    }),
    { name: 'orbesaldo.auth' },
  ),
)
