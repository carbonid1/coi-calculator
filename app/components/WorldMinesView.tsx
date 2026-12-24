import { Card, cn, Collapsible, Item, Switch, Text, Tooltip } from '@carbonid1/design-system'
import { Check, ChevronRight, CircleAlert, CirclePause, Ship } from 'lucide-react'
import { type ReactNode } from 'react'

import { type ResourceId } from '../db/resources'
import { formatInGameDuration } from '../helpers/format-in-game-duration'
import { resolveSyncedResourceId } from '../helpers/synced-resources/synced-resources'
import {
  getWorldCargoWorkers,
  getWorldMineWorkers,
  getWorldShippingStatus,
  type WorldCargoResult,
  type WorldMineResult,
} from '../helpers/world-mines/calculate-world-mines'
import { getWorldMineLocalStock } from '../helpers/world-mines/world-mine-storage'
import { type SyncedStorage, type SyncedWorldMine, type SyncedWorldState } from '../world-state'
import { ResourceToken } from './ResourceToken'

const format = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 2 })
const mineState = (mine: SyncedWorldMine) => {
  if (!mine.running) return 'Paused'
  if (mine.state === 'Working') return 'Running'
  if (mine.state === 'FullStorage') return 'Storage full'
  return mine.state.replaceAll(/([a-z])([A-Z])/g, '$1 $2')
}
const stateTone = (state: string) => {
  if (state === 'Running') return 'text-success-foreground'
  if (state === 'Paused') return 'text-muted-foreground'
  return 'text-attention-foreground'
}
const columns = 'grid grid-cols-[minmax(0,1fr)_5rem_1rem] gap-x-md gap-y-xs sm:grid-cols-[minmax(0,1.3fr)_6rem_6rem_7rem_6rem_8rem_1rem]'
const Field = ({ label, children }: { label: ReactNode; children: ReactNode }) => (
  <div className="grid min-h-7 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-lg">
    <Text as="dt" variant="caption" className="min-w-0">{label}</Text>
    <Text as="dd" variant="caption" color="default" font="mono" numeric align="end" className="min-w-0">{children}</Text>
  </div>
)
const Level = ({ mine }: { mine: SyncedWorldMine }) => (
  <Tooltip label={`${mine.name} · level ${mine.level} / ${mine.maxLevel} · ${mine.productionStep} production shifts`}>
    <span tabIndex={0} className="rounded focus-ring">
      <Text as="span" variant="caption" numeric color={mine.level === mine.maxLevel ? 'success' : 'muted'}>{mine.level}/{mine.maxLevel}</Text>
    </span>
  </Tooltip>
)
const shipStates: Record<string, string> = {
  Paused: 'Paused', NoShip: 'No ship', InTransit: 'In transit', TransferringCargo: 'Transferring cargo',
  NotEnoughToPickUp: 'Waiting for cargo', NothingToPickUp: 'Waiting for cargo', NotEnoughFuel: 'No fuel',
  NotEnoughWorkers: 'No workers', CannotLeave: 'Dock blocked', ShoreStorageFull: 'Shore storage full',
  NoModulesBuilt: 'No modules built', NoCargoCapacity: 'No import capacity',
  UnknownJourney: 'Journey not measured', UnknownFuel: 'Fuel not measured',
}
const groupState = (
  mines: SyncedWorldMine[],
  active: boolean,
  shipping: boolean,
  status: string,
) => {
  if (!active) return shipping ? 'Mine paused' : 'Paused'
  const operating = mines.some(
    mine => mine.running && (mine.state === 'Working' || mine.state === 'FullStorage'),
  )

  if (!operating) return 'Mine blocked'
  if (status === 'NoDepot') return 'No depot'
  if (status === 'Paused') return 'Shipping paused'
  if (status === 'ShoreStorageFull') return 'Storage full'
  if (status === 'NotEnoughFuel') return 'No ship fuel'
  if (status === 'NotEnoughWorkers') return 'No ship workers'
  if (status === 'Running') return 'Running'
  return shipStates[status] ?? 'Shipping blocked'
}

const ShippingDetails = ({ cargo, resourceId, storages }: { cargo: WorldCargoResult; resourceId: ResourceId; storages: SyncedStorage[] }) => {
  const connection = cargo.route.operation.connections?.find(item => item.direction === 'import' && resolveSyncedResourceId(item.product) === resourceId)
  const local = getWorldMineLocalStock([cargo], resourceId, storages)
  const limited = connection?.capacityPerCycle != null && (cargo.delivered[resourceId] ?? 0) > connection.capacityPerCycle + 0.001
  const workers = getWorldCargoWorkers(cargo.route)
  const shared = new Set(cargo.route.modules.flatMap(module => module.selectedProduct ? [module.selectedProduct.productId] : [])).size > 1
  const localText = local && `${format(local.quantity)} / ${format(local.capacity)}`
  const localStatus = local?.count === 0 ? 'No storage' : localText
  const saveFuel = cargo.route.ship?.saveFuel ? 'On' : 'Off'

  return (
    <section className="space-y-sm rounded-lg bg-surface-inset p-3 inset-shadow-surface">
      <div className="flex flex-wrap items-baseline justify-between gap-sm">
        <Text as="h4" variant="label">{cargo.route.depotCustomTitle || cargo.route.depotPrototypeName}{shared && <Text as="span" variant="caption"> · Shared shipping</Text>}</Text>
        <Text as="span" variant="caption">{shipStates[cargo.status] ?? cargo.status}</Text>
      </div>
      <div className="grid gap-x-xl gap-y-md sm:grid-cols-2">
        <div>
          <Text as="h5" variant="caption" weight="medium" className="mb-1">Shipping</Text>
          <dl>
            <Field label={cargo.fuelResourceId ? <span className="inline-flex items-center gap-xs"><ResourceToken resourceId={cargo.fuelResourceId} named /> / month</span> : 'Ship fuel / month'}>
              {cargo.fuelPerCycle === null ? 'Not measured' : format(cargo.fuelPerCycle)}
            </Field>
            <Field label="Round trip">{cargo.route.ship?.journeyDurationSeconds ? formatInGameDuration(cargo.route.ship.journeyDurationSeconds / 60) : 'Not measured'}</Field>
            <Field label="Save fuel">{cargo.route.ship ? saveFuel : '—'}</Field>
            <Field label="Workers">{workers}</Field>
          </dl>
        </div>
        <div>
          <Text as="h5" variant="caption" weight="medium" className="mb-1">Capacity</Text>
          <dl>
            <Field label="Max import / month">{cargo.cycleDuration === null ? 'Not measured' : format((cargo.pickupLoads[resourceId] ?? 0) / cargo.cycleDuration)}</Field>
            <Field label="Output line / month">{connection?.capacityPerCycle == null ? 'Not measured' : format(connection.capacityPerCycle)}</Field>
            <Field label={<Tooltip label="Storage connected along this depot’s product lines, including chained storage. Stops at production buildings, train stations and other depots." maxWidth={320}><span tabIndex={0}>Depot-connected stock</span></Tooltip>}>
              {localStatus ?? 'Not measured'}
            </Field>
            <Field label="On ship / at depot">{format(cargo.onboard[resourceId] ?? 0)} / {format(cargo.onshore[resourceId] ?? 0)}</Field>
          </dl>
        </div>
      </div>
      {limited && <div className="flex gap-xs"><CircleAlert className="size-4 shrink-0 text-attention-foreground" aria-hidden="true" /><Text variant="caption" color="attention">Output line: {format(connection?.capacityPerCycle ?? 0)} capacity &lt; {format(cargo.delivered[resourceId] ?? 0)} planned / month.</Text></div>}
    </section>
  )
}

interface Props {
  world: SyncedWorldState
  result: WorldMineResult
  storages: SyncedStorage[]
  fullThrottlePreferences: Readonly<Record<string, boolean>>
  onFullThrottleChange?: (productId: string, enabled: boolean) => void
}

export const WorldMinesView = ({ world, result, storages, fullThrottlePreferences, onFullThrottleChange }: Props) => {
  const groups = new Map<string, SyncedWorldMine[]>()

  for (const mine of world.mines) {
    if (!mine.repaired) continue
    const group = groups.get(mine.product.productId) ?? []

    group.push(mine)
    groups.set(mine.product.productId, group)
  }
  const rows = [...groups].flatMap(([productId, mines]) => {
    const mine = mines[0]

    if (!mine) return []
    const resourceId = resolveSyncedResourceId(mine.product)
    const routes = resourceId ? result.routes.filter(cargo => cargo.route.modules.some(module => module.direction === 'import' && module.selectedProduct?.productId === productId)) : []
    const active = mines.some(mine => mine.running)
    const status =
      resourceId && routes.length ? getWorldShippingStatus(routes, resourceId) : 'NoDepot'
    const shipping = status !== 'NoDepot' && status !== 'Paused'
    const state = groupState(mines, active, shipping, status)

    return [{ productId, mines, resourceId, routes, active, shipping, state, name: mine.product.name }]
  }).toSorted((a, b) => Number(b.active) - Number(a.active) || Number(b.shipping) - Number(a.shipping)
    || a.name.localeCompare(b.name))
  const running = world.mines.filter(mine => mine.repaired && mine.running).length

  return (
    <section className="space-y-md" aria-labelledby="world-mines-heading">
      <div className="flex flex-wrap items-baseline gap-x-lg gap-y-xs">
        <Text as="h3" id="world-mines-heading" variant="label" weight="semibold">World mines · {world.mines.filter(mine => mine.repaired).length}</Text>
        <Text as="span" variant="caption">{running} running · {world.mines.filter(mine => mine.repaired && !mine.running).length} paused</Text>
      </div>
      {rows.length === 0 ? <Text color="muted">No built world mines.</Text> : <div>
        <div className={cn(columns, 'hidden items-center px-3 pb-2 text-xs text-muted-foreground sm:grid')} aria-hidden="true">
          <span>Mine</span><span className="text-right">Production<br />/ month</span><span className="text-right">Delivery<br />/ month</span><span className="text-right">Deposit left</span><span className="text-right">Unity / month<br />Workers</span><span>State</span><span />
        </div>
        <div className="space-y-xs">
          {rows.map(({ productId, mines, resourceId, routes, active, shipping, state, name }) => {
            const fullThrottle = fullThrottlePreferences[productId] !== false
            const lineLimited = routes.some(cargo => cargo.route.operation.connections?.some(connection => (
              connection.direction === 'import' && connection.product.productId === productId && connection.capacityPerCycle !== null
              && (resourceId ? cargo.delivered[resourceId] ?? 0 : 0) > connection.capacityPerCycle + 0.001
            )))
            const unity = mines.reduce((total, mine) => total + mine.unityPerCycle, 0)
            const dedicated = routes.filter(cargo => cargo.route.modules.every(module => !module.selectedProduct || module.selectedProduct.productId === productId))
            const workers = mines.reduce((total, mine) => total + getWorldMineWorkers(mine), 0) + dedicated.reduce((total, cargo) => total + getWorldCargoWorkers(cargo.route), 0)
            const sharedActive = routes.some(cargo => !dedicated.includes(cargo) && getWorldCargoWorkers(cargo.route) > 0)
            const finite = mines.filter(mine => mine.depositQuantity !== null)
            const deposit = finite.length > 0 ? `${format(finite.reduce((total, mine) => total + (mine.depositQuantity ?? 0), 0))}${finite.length < mines.length ? ' + ∞' : ''}` : '∞'
            const PausedIcon = state === 'Paused' || state === 'Mine paused' ? CirclePause : Ship
            const Icon = state === 'Running' ? Check : PausedIcon
            const idle = !active && !shipping

            return (
              <Collapsible.Root key={productId} render={<Card.Root />} data-world-product={productId} data-full-throttle={fullThrottle}>
                <Collapsible.Trigger render={<Item.Root as="button" interactive className={cn(columns, 'items-center')} />}>
                  <span className={cn('min-w-0', idle && 'text-muted-foreground')}>
                    {resourceId ? <ResourceToken resourceId={resourceId} named /> : name}
                    {mines.length > 1 && <Text as="span" variant="caption" className="mt-1 block">{mines.length} mines</Text>}
                  </span>
                  <Text as="span" font="mono" numeric align="end" color={idle ? 'muted' : undefined} className="hidden sm:block">{format(resourceId ? result.production[resourceId] ?? 0 : 0)}</Text>
                  <Text as="span" font="mono" numeric align="end" color={idle ? 'muted' : undefined}>{resourceId ? format(result.supplies[resourceId] ?? 0) : '—'}<Text as="span" variant="caption" font="sans" className="block sm:hidden">/ month</Text></Text>
                  <Text as="span" variant="caption" color={idle ? 'muted' : 'default'} font="mono" numeric align="end" className="hidden sm:block">{deposit}</Text>
                  <Text as="span" variant="caption" color={idle ? 'muted' : 'default'} numeric align="end" className="col-start-2 row-start-2 sm:col-start-auto sm:row-start-auto">{format(unity)}<Text as="span" variant="caption" className="block">{workers} workers{sharedActive && <span className="block">+ shared shipping</span>}</Text></Text>
                  <span className="col-start-1 row-start-2 flex flex-col sm:col-start-auto sm:row-start-auto">
                    <span className={cn('inline-flex items-center gap-xs text-xs', stateTone(state))}><Icon className="size-4 shrink-0" aria-hidden="true" />{state}</span>
                    {lineLimited && <Text as="span" variant="caption" color="attention">Line limit</Text>}
                    <Text as="span" variant="caption" color={fullThrottle ? 'muted' : 'highlight'}>{fullThrottle ? 'Full throttle' : 'Planned · Demand-balanced'}</Text>
                  </span>
                  <ChevronRight className="col-start-3 row-start-1 size-4 text-muted-foreground transition-transform in-data-panel-open:rotate-90 sm:col-start-7" aria-hidden="true" />
                </Collapsible.Trigger>
                <Collapsible.Panel hiddenUntilFound>
                  <div className="max-w-4xl space-y-md p-3">
                    <div className="flex flex-wrap items-center gap-x-xl gap-y-sm">
                      <Tooltip label="Forecast continuous production and shipping at the current enabled capacity." maxWidth={320}>
                        <label className="inline-flex cursor-pointer items-center gap-sm"><Text as="span" variant="caption" color="default">Full throttle</Text><Switch.Root aria-label="Full throttle" checked={fullThrottle} disabled={!onFullThrottleChange} onCheckedChange={enabled => onFullThrottleChange?.(productId, enabled)}><Switch.Thumb /></Switch.Root></label>
                      </Tooltip>
                      <Text as="span" variant="caption">{fullThrottle ? 'Synced' : 'Planned · Demand-balanced'}</Text>
                    </div>
                    <div className="space-y-xs">
                      {mines.map(mine => <Item.Root key={mine.entityId} surface="inset" size="small" className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-xl gap-y-xs sm:grid-cols-[minmax(0,1fr)_5rem_8rem_9rem]">
                        <Text as="span" variant="caption" color="default">{mine.name}<Text as="span" variant="caption" className="ml-2">{mineState(mine)}</Text></Text>
                        <Level mine={mine} />
                        <Text as="span" variant="caption" numeric>{mine.depositQuantity === null ? '∞ deposit' : `${format(mine.depositQuantity)} left`}</Text>
                        <Text as="span" variant="caption" numeric align="end">{format(mine.bufferQuantity)} / {format(mine.bufferCapacity)} offshore</Text>
                      </Item.Root>)}
                    </div>
                    {resourceId && routes.map(cargo => <ShippingDetails key={cargo.route.depotEntityId} cargo={cargo} resourceId={resourceId} storages={storages} />)}
                    {routes.length === 0 && <Text variant="caption">No cargo depot configured for this resource.</Text>}
                  </div>
                </Collapsible.Panel>
              </Collapsible.Root>
            )
          })}
        </div>
      </div>}
    </section>
  )
}
