import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AuthSession, User } from '@/types'

const STORAGE_KEY = 'kalisto.auth'
const LEGACY_KEY = 'orbesaldo.auth'

// Migra a sessão salva antes da troca de marca, para ninguém precisar entrar de novo.
try {
  if (typeof localStorage !== 'undefined' && !localStorage.getItem(STORAGE_KEY)) {
    const legacy = localStorage.getItem(LEGACY_KEY)
    if (legacy) {
      localStorage.setItem(STORAGE_KEY, legacy)
      localStorage.removeItem(LEGACY_KEY)
    }
  }
} catch {
  // Sem localStorage (modo privado): a sessão apenas não persiste.
}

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
    { name: 'kalisto.auth' },
  ),
)
