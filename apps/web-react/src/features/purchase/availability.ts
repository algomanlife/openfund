/** Presentation only. Checkout and the backend retain all purchase controls. */
export type PlanAvailability = 'checking' | 'unknown' | 'blocked' | 'payments-disabled' | 'available'
export function planAvailability(catalog: unknown, slug: string): PlanAvailability {
  if (catalog === undefined) return 'checking'
  if (!catalog || typeof catalog !== 'object' || !('plans' in catalog) || !Array.isArray(catalog.plans)) return 'unknown'
  const plan: unknown = catalog.plans.find((p: unknown) => p && typeof p === 'object' && 'slug' in p && p.slug === slug)
  if (!plan || typeof plan !== 'object' || !('available' in plan) || typeof plan.available !== 'boolean') return 'unknown'
  if (!plan.available) return 'blocked'
  if ('free' in plan && plan.free === true) return 'available'
  if (!('paymentsEnabled' in catalog) || typeof catalog.paymentsEnabled !== 'boolean') return 'unknown'
  return catalog.paymentsEnabled ? 'available' : 'payments-disabled'
}
