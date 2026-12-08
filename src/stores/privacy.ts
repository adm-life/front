import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface PrivacyState {
  hidden: boolean
  toggle: () => void
  setHidden: (hidden: boolean) => void
}

/**
 * Modo privacidade: esconde os valores em reais na tela inteira (útil para usar
 * o app em público). É só visual — exportações e cálculos seguem normais.
 */
export const usePrivacy = create<PrivacyState>()(
  persist(
    (set) => ({
      hidden: false,
      toggle: () => set((state) => ({ hidden: !state.hidden })),
      setHidden: (hidden) => set({ hidden }),
    }),
    { name: 'kalisto.privacy' },
  ),
)

/** Usado pelos formatadores (funções puras, fora do React). */
export function valuesHidden(): boolean {
  return usePrivacy.getState().hidden
}
