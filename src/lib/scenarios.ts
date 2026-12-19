import type { Scenario } from '@/types'

function storageKey(userId: string | undefined): string {
  return `kalisto.scenarios.${userId ?? 'anon'}`
}

export function loadScenarios(userId: string | undefined): Scenario[] {
  try {
    const raw = localStorage.getItem(storageKey(userId))
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is Scenario => Boolean(item && typeof item === 'object' && 'id' in item && 'name' in item))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  } catch {
    return []
  }
}

export function saveScenario(
  userId: string | undefined,
  input: Omit<Scenario, 'id' | 'createdAt'>,
): Scenario {
  const scenario: Scenario = {
    ...input,
    id: `cen-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  }
  const next = [scenario, ...loadScenarios(userId)].slice(0, 30)
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(next))
  } catch {
    // Sem localStorage: o cenário vale só nesta tela.
  }
  return scenario
}

export function removeScenario(userId: string | undefined, id: string): Scenario[] {
  const next = loadScenarios(userId).filter((item) => item.id !== id)
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(next))
  } catch {
    // ignore
  }
  return next
}

export const SCENARIO_TYPE_LABELS: Record<Scenario['type'], string> = {
  financing: 'Financiamento',
  installments: 'Parcelar x à vista',
  buy: 'Posso comprar?',
  value: 'Valor real',
  projection: 'Projeção',
}
