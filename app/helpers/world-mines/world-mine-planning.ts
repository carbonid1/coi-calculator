import { type ResourceId } from '../../db/resources'
import { type SyncedWorldState } from '../../world-state'
import { resolveSyncedResourceId } from '../synced-resources/synced-resources'
import { typedEntries } from '../typed-entries/typed-entries'
import { type WorldMineResult } from './calculate-world-mines'

export interface WorldMinePlanning {
  world: SyncedWorldState
  /** Native product IDs keep shared mines and mixed cargo in one product pool. Defaults to full throttle. */
  fullThrottle: Readonly<Record<string, boolean>>
}

export const getBalancedWorldResources = ({ world, fullThrottle }: WorldMinePlanning) => (
  [...new Set(world.mines.flatMap(mine => {
    const id = resolveSyncedResourceId(mine.product)

    return id && fullThrottle[mine.product.productId] === false ? [id] : []
  }))]
)

/** Limit deliveries, keeping the live enabled crew and mine operating costs intact. */
export const limitWorldMineDeliveries = (full: WorldMineResult, targets: Partial<Record<ResourceId, number>>): WorldMineResult => {
  const supplies: WorldMineResult['supplies'] = {}, sustainedSupplies: WorldMineResult['supplies'] = {}, fuelDemands: WorldMineResult['supplies'] = {}
  const limits = new Map<ResourceId, { ratio: number; drawRatio: number }>()
  const blockedShares = new Map<ResourceId, number>()

  for (const [id, target] of typedEntries(targets)) {
    const supply = full.supplies[id] ?? 0

    if (supply <= 0) continue
    const blocked = full.routes.reduce((sum, route) => sum + (route.blockedCargo?.[id] ?? 0), 0)

    if (blocked > 0) blockedShares.set(id, Math.min(1, Math.max(0, target - supply) / blocked))
    if (target >= supply) continue
    const ratio = Math.max(0, target) / supply
    // Production freed by limiting one route can cover another ship's delivery.
    // Only the pooled shortfall draws stock, in proportion to each unmet load.
    const unmet = full.routes.reduce(
      (total, route) =>
        total + Math.max(0, (route.delivered[id] ?? 0) * ratio - (route.sustained[id] ?? 0)),
      0,
    )
    const draw = Math.max(0, target - (full.sustainedSupplies[id] ?? 0))

    limits.set(id, { ratio, drawRatio: unmet > 0 ? Math.min(1, draw / unmet) : 0 })
  }
  const routes = full.routes.map(route => {
    const delivered = { ...route.delivered }, sustained = { ...route.sustained }

    for (const [id, quantity] of typedEntries(delivered)) {
      const limit = limits.get(id)
      const original = route.sustained[id] ?? 0

      delivered[id] = quantity * (limit?.ratio ?? 1)
      const unmet = Math.max(0, delivered[id] - original)

      sustained[id] = limit ? delivered[id] - unmet * limit.drawRatio : original
      supplies[id] = (supplies[id] ?? 0) + delivered[id]
      sustainedSupplies[id] = (sustainedSupplies[id] ?? 0) + sustained[id]
    }
    // One mixed-cargo trip serves every product: charge its fuel once, at the largest retained share.
    const share = Math.max(
      0,
      ...typedEntries(route.blockedCargo ?? route.delivered).map(([id, quantity]) => {
        if (quantity <= 0) return 0
        return route.blockedCargo ? (blockedShares.get(id) ?? 1) : (limits.get(id)?.ratio ?? 1)
      }),
    )
    const fuelPerCycle = route.fuelPerCycle === null ? null : route.fuelPerCycle * share
    const horizons = typedEntries(delivered).flatMap(([id, quantity]) => {
      const extra = quantity - (sustained[id] ?? 0)

      return extra > 0.000001 ? [(route.offshoreAvailable[id] ?? 0) / extra] : []
    })

    if (fuelPerCycle !== null && route.fuelResourceId) fuelDemands[route.fuelResourceId] = (fuelDemands[route.fuelResourceId] ?? 0) + fuelPerCycle
    return { ...route, delivered, sustained, fuelPerCycle, unityPerCycle: route.unityPerCycle * share,
      burstCyclesRemaining: horizons.length > 0 ? Math.min(...horizons) : null }
  })

  return { ...full, routes, supplies, sustainedSupplies, fuelDemands }
}
