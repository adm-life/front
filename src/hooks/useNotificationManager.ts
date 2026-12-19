import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { budgetProgress } from '@/lib/finance'
import { currentMonth, daysUntil, todayISO } from '@/lib/format'
import { notificationsSupported, useNotifications } from '@/stores/notifications'
import { usePlanAccess } from '@/hooks/usePlanAccess'

function readSent(): Record<string, string> {
  try {
    const raw = localStorage.getItem('kalisto.notify.sent')
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {}
  } catch {
    return {}
  }
}

function writeSent(sent: Record<string, string>): void {
  try {
    localStorage.setItem('kalisto.notify.sent', JSON.stringify(sent))
  } catch {
    // Sem localStorage: evita repetir só nesta sessão.
  }
}

/**
 * Lembretes opt-in no navegador: contas vencendo hoje/amanhã e teto em 80%.
 * Sem notificações de marketing e sem expor valores na tela de bloqueio.
 */
export function useNotificationManager(): void {
  const { enabled, dueReminders, budgetAlerts } = useNotifications()
  const { data: planAccess } = usePlanAccess()
  const supported = notificationsSupported()
  const granted = supported && Notification.permission === 'granted'
  const ready = enabled && granted
  const month = currentMonth()
  const budgetsAllowed = planAccess ? planAccess.resources.budgets === true : false

  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions', month],
    queryFn: () => api.transactions.list({ month }),
    enabled: ready,
  })

  const { data: budgets = [] } = useQuery({
    queryKey: ['budgets', month],
    queryFn: () => api.budgets.list(month),
    enabled: ready && budgetsAllowed,
  })

  useEffect(() => {
    if (!ready) return
    const today = todayISO()
    const sent = readSent()
    let changed = false
    const notify = (key: string, title: string, body: string) => {
      if (sent[key] === today) return
      try {
        new Notification(title, { body, icon: '/icon-192.png', tag: key })
        sent[key] = today
        changed = true
      } catch {
        // Alguns navegadores bloqueiam o construtor; tenta pelo service worker.
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.ready
            .then((registration) => registration.showNotification(title, { body, icon: '/icon-192.png', tag: key }))
            .then(() => {
              sent[key] = today
              writeSent(sent)
            })
            .catch(() => undefined)
        }
      }
    }

    if (dueReminders) {
      for (const transaction of transactions) {
        if (transaction.type !== 'expense' || transaction.status !== 'pending') continue
        const days = daysUntil(transaction.date)
        if (days === 0) {
          notify(`due-today-${transaction.id}`, 'Conta vence hoje', `${transaction.title} está pendente hoje.`)
        } else if (days === 1) {
          notify(`due-tomorrow-${transaction.id}`, 'Conta vence amanhã', `${transaction.title} vence amanhã.`)
        }
      }
    }

    if (budgetAlerts) {
      for (const budget of budgetProgress(budgets, transactions)) {
        if (budget.percent < 80) continue
        const key = `budget-${budget.categoryId}-${month}-${budget.percent >= 100 ? 'over' : '80'}`
        if (budget.percent >= 100) {
          notify(key, `Teto de ${budget.categoryName} estourado`, `Você passou do teto de ${budget.categoryName} neste mês.`)
        } else {
          notify(key, `Você passou de 80% do teto de ${budget.categoryName}`, `Já são ${budget.percent.toFixed(0)}% do teto de ${budget.categoryName} neste mês.`)
        }
      }
    }

    if (changed) writeSent(sent)
  }, [ready, dueReminders, budgetAlerts, transactions, budgets, month])
}
