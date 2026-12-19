'use client'

import { Text } from '@carbonid1/design-system'
import { type ResourceId } from '../db/resources'
import { getDataSourceSurfaceClassName } from './DataSourceState'
import { useProductState } from './ResourceProducts'

export const ProductInventorySummary = ({ resourceId }: { resourceId: ResourceId }) => {
  const { resources, products, current } = useProductState()
  const productId = resources[resourceId].productId
  const stock = current && productId ? products?.inventory[productId] : undefined

  if (!stock) return <Text variant="caption">Island inventory unavailable</Text>
  const values = [
    ['Total quantity', stock.quantity],
    ['Stored', stock.stored],
    ['Storage capacity', stock.storageCapacity],
  ] as const

  return (
    <section aria-label="Island inventory" className={getDataSourceSurfaceClassName('synced', 'rounded-lg border p-3')}>
      <Text variant="caption" className="mb-2">Island inventory</Text>
      <dl className="grid gap-md sm:grid-cols-3">
        {values.map(([name, quantity]) => (
          <div key={name}>
            <dt className="text-xs text-muted-foreground">{name}</dt>
            <dd className="font-mono text-sm tabular-nums">{quantity.toLocaleString('en-US', { maximumFractionDigits: 2 })}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
