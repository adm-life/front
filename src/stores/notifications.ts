import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface NotificationSettings {
  enabled: boolean
  dueReminders: boolean
  budgetAlerts: boolean
  setEnabled: (enabled: boolean) => void
  setDueReminders: (value: boolean) => void
  setBudgetAlerts: (value: boolean) => void
}

/**
 * Notificações do navegador (opt-in, sem marketing no padrão).
 * As preferências ficam locais; o conteúdo é calculado sobre dados já carregados.
 */
export const useNotifications = create<NotificationSettings>()(
  persist(
    (set) => ({
      enabled: false,
      dueReminders: true,
      budgetAlerts: true,
      setEnabled: (enabled) => set({ enabled }),
      setDueReminders: (dueReminders) => set({ dueReminders }),
      setBudgetAlerts: (budgetAlerts) => set({ budgetAlerts }),
    }),
    { name: 'kalisto.notifications' },
  ),
)

export function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function notificationPermission(): NotificationPermission | 'unsupported' {
  if (!notificationsSupported()) return 'unsupported'
  return Notification.permission
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!notificationsSupported()) return 'unsupported'
  if (Notification.permission === 'granted') return 'granted'
  if (Notification.permission === 'denied') return 'denied'
  return Notification.requestPermission()
}
