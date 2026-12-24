import { Card, cn, Collapsible, Item, Switch, Text, Tooltip } from '@carbonid1/design-system'
import { Check, ChevronRight, CircleAlert, CirclePause, Ship, Unplug } from 'lucide-react'

import { type Contract, type ContractRoute } from '../db/contracts'
import { type UnityBudget } from '../db/unity'
import {
  calculateContractWorkerBreakdown,
  type ContractResult,
  type ContractRouteResult,
} from '../helpers/contracts/calculate-contracts'
import { getContractConnectionLimits } from '../helpers/contracts/contract-connection-limits'
import { type ContractFullThrottlePreferences } from '../helpers/contracts/contract-preferences'
import { getContractRouteBlocker } from '../helpers/contracts/contract-route-status'
import { type SyncedContractIssue } from '../helpers/contracts/resolve-synced-contracts'
import { formatInGameDuration } from '../helpers/format-in-game-duration'
import { useResources } from './ResourceProducts'
import { ResourceToken } from './ResourceToken'

interface Props {
  fullThrottlePreferences: ContractFullThrottlePreferences
  onFullThrottleChange?: (contractGameId: string, enabled: boolean) => void
  issues: SyncedContractIssue[]
  results: ContractResult[]
  unityBudget: UnityBudget
}

const formatQuantity = (quantity: number) => parseFloat(quantity.toFixed(3)).toLocaleString()
const connectionReasons: Record<string, string> = {
  'scan-limit': 'The connected network exceeds the local scan limit.',
  'shared-depot': 'The network connects another cargo depot.',
  'unsupported-device': 'The line reaches a device the connection check does not support.',
  'no-transport': 'No connected belt or pipe was found.',
  'direct-connection': 'A direct building connection has no separate belt or pipe capacity.',
  'planned-configuration': 'Sync after configuring and unpausing the cargo modules to measure this line.',
}
const connectionTooltip = (reason?: string | null) => (
  reason ? connectionReasons[reason.split(':')[0] ?? ''] ?? 'Connection capacity could not be measured.'
    : 'Rated belts, pipes and lifts to the first storage, train-station buffer or machine. Trucks and competing traffic are excluded.'
)
const rowColumns = 'grid grid-cols-[minmax(0,1.4fr)_1rem_minmax(0,1.1fr)_1rem] gap-x-md gap-y-xs sm:grid-cols-[minmax(0,1.4fr)_1rem_minmax(0,1.1fr)_6rem_6.5rem_1rem]'
const stateDefinitions = {
  Running: { Icon: Check, className: 'text-success-foreground' },
  Partial: { Icon: CircleAlert, className: 'text-attention-foreground' },
  'Depot paused': { Icon: CirclePause, className: 'text-attention-foreground' },
  'Ship paused': { Icon: CirclePause, className: 'text-attention-foreground' },
  'Routes paused': { Icon: CirclePause, className: 'text-attention-foreground' },
  'No ship': { Icon: Ship, className: 'text-attention-foreground' },
  Off: { Icon: Unplug, className: 'text-muted-foreground' },
  'No depot': { Icon: CircleAlert, className: 'text-attention-foreground' },
}

const getContractState = (routes: readonly ContractRoute[]) => {
  if (routes.length === 0) return 'No depot'
  const blockers = routes.map(getContractRouteBlocker)
  const operating = blockers.filter(blocker => blocker === null).length

  if (operating === routes.length) return 'Running'
  if (operating > 0) return 'Partial'
  if (blockers.every(blocker => blocker === 'disabled')) return 'Off'
  if (blockers.includes('no-ship')) return 'No ship'
  const enabledRoutes = routes.filter(route => route.enabled)
  const depotPaused = enabledRoutes.some(route => !route.running)
  const shipPaused = enabledRoutes.some(route => route.running && route.ship && !route.ship.running)

  if (depotPaused && shipPaused) return 'Routes paused'
  return depotPaused ? 'Depot paused' : 'Ship paused'
}

const ContractState: React.FC<{ routes: readonly ContractRoute[]; fullThrottle?: boolean; lineLimited?: boolean; className?: string }> = ({ routes, fullThrottle, lineLimited, className }) => {
  const state = getContractState(routes)
  const planned = routes.some(route => route.source === 'planned')
  const { Icon, className: stateClassName } = stateDefinitions[state]

  return (
    <span className={cn('flex flex-col items-start', className)}>
      <span className={cn('inline-flex items-center gap-xs text-xs', planned ? 'text-foreground' : stateClassName)}>
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        {state}
      </span>
      {planned && <Text as="span" variant="caption" color="highlight">Planned</Text>}
      {lineLimited ? <Text as="span" variant="caption" color="attention">Line limit</Text>
        : fullThrottle && <Text as="span" variant="caption">Full throttle</Text>}
    </span>
  )
}

const ContractTerms: React.FC<{ contract: Contract }> = ({ contract }) => {
  const resources = useResources()
  const importedResource = resources[contract.exchange.imported.resourceId]

  return (
    <Text variant="caption">
      {formatQuantity(contract.unity.perProductionCycle)} Unity/month
      {' + '}
      {formatQuantity(contract.unity.per100Imported)}/100 {importedResource.name}
      {' · '}
      Rep {contract.minimumReputation}
    </Text>
  )
}

const DataRow: React.FC<{ label: React.ReactNode; value: React.ReactNode }> = ({ label, value }) => (
  <div className="grid min-h-7 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-lg">
    <Text as="dt" variant="caption" className="min-w-0">{label}</Text>
    <Text as="dd" variant="caption" color="default" font="mono" numeric align="end" className="min-w-0">{value}</Text>
  </div>
)

const RouteDetails: React.FC<{
  result: ContractRouteResult
  contract: ContractResult['contract']
  exportSurplus: boolean
  showExchange: boolean
}> = ({ result, contract, exportSurplus, showExchange }) => {
  const resources = useResources()
  const { route } = result
  const fuelResource = resources[route.shipping.fuelResourceId]
  const zoneNames = route.zones.flatMap(zone => zone.name ? [zone.name] : [])
  const dynamicMode = exportSurplus ? 'Surplus exports' : 'Demand-balanced'
  const routeMode = route.importedPerProductionCycle !== null ? 'Fixed' : dynamicMode
  const connections = getContractConnectionLimits(result, contract)
    .toSorted((a, b) => a.direction.localeCompare(b.direction))

  return (
    <section className="space-y-sm rounded-lg bg-surface-inset p-3 inset-shadow-surface">
      <div className="flex flex-wrap items-start justify-between gap-sm">
        <div className="min-w-0">
          <Text as="h4" variant="label">{route.depotName}</Text>
          {zoneNames.length > 0 && <Text variant="caption">{zoneNames.join(', ')}</Text>}
        </div>
        <Text as="span" variant="caption">
          <Text as="span" variant="caption" color={route.source === 'planned' ? 'highlight' : 'muted'}>
            {route.source === 'planned' ? 'Planned' : 'Synced'}
          </Text>
          {!contract.fullThrottle && <>{' · '}{routeMode}</>}
        </Text>
      </div>
      {showExchange && (
        <div className="flex flex-wrap items-center justify-between gap-sm">
          <Text variant="caption" color="default" numeric>
            {formatQuantity(result.exported)} <ResourceToken resourceId={contract.exchange.exported.resourceId} named />
            {' → '}{formatQuantity(result.imported)} <ResourceToken resourceId={contract.exchange.imported.resourceId} named /> / month
          </Text>
          <ContractState routes={[route]} />
        </div>
      )}
      <div className="grid gap-x-xl gap-y-md sm:grid-cols-2">
        <div>
          <Text as="h5" variant="caption" weight="medium" className="mb-1">Shipping</Text>
          <dl>
            <DataRow label={<span className="inline-flex items-center gap-xs"><ResourceToken resourceId={fuelResource.id} named /> / cycle</span>}
              value={result.fuelUnavailable ? 'Not measured' : formatQuantity(result.fuelPerProductionCycle)} />
            {route.ship && (
              <>
                <DataRow label="Round trip" value={route.shipping.roundTripDurationProductionCycles === null
                  ? 'Not measured' : formatInGameDuration(route.shipping.roundTripDurationProductionCycles)} />
                <DataRow label="Save fuel" value={route.shipping.saveFuel ? 'On' : 'Off'} />
              </>
            )}
          </dl>
        </div>
        <div>
          <Text as="h5" variant="caption" weight="medium" className="mb-1">Capacity</Text>
          <dl>
            <DataRow label="Max import / month" value={result.maxImportedPerProductionCycle === null
              ? 'Not measured' : formatQuantity(result.maxImportedPerProductionCycle)} />
            {connections.map(connection => (
              <DataRow key={`${connection.resourceId}:${connection.direction}`}
                label={`${resources[connection.resourceId].name} ${connection.direction === 'import' ? 'output' : 'input'} / month`}
                value={
                  <Tooltip label={connectionTooltip(connection.unmeasuredReason)} maxWidth={320}>
                    <span tabIndex={0} className="rounded focus-ring">
                      {connection.capacity === null ? 'Not measured' : formatQuantity(connection.capacity)}
                    </span>
                  </Tooltip>
                } />
            ))}
            {connections.length === 0 && <DataRow label="Connected lines" value="Not measured" />}
          </dl>
        </div>
      </div>
      {connections.filter(connection => connection.limited).map(connection => (
        <div key={`${connection.resourceId}:${connection.direction}`} className="flex items-start gap-xs">
          <CircleAlert className="size-4 shrink-0 text-attention-foreground" aria-hidden="true" />
          <Text variant="caption" color="attention">
            {resources[connection.resourceId].name} {connection.direction === 'import' ? 'output' : 'input'} line:
            {' '}{formatQuantity(connection.capacity ?? 0)} capacity &lt; {formatQuantity(connection.planned)} planned / month.
          </Text>
        </div>
      ))}
    </section>
  )
}

const ActiveContractRow: React.FC<{
  result: ContractResult
  unity: number
  fullThrottle: boolean
  onFullThrottleChange?: Props['onFullThrottleChange']
}> = ({ result, unity, fullThrottle, onFullThrottleChange }) => {
  const resources = useResources()
  const { contract, exported, imported } = result
  const exportedResource = resources[contract.exchange.exported.resourceId]
  const importedResource = resources[contract.exchange.imported.resourceId]
  const workers = calculateContractWorkerBreakdown(contract).total
  const lineLimited = result.routes.some(route => getContractConnectionLimits(route, contract).some(connection => connection.limited))

  return (
    <Collapsible.Root render={<Card.Root />} data-contract-id={contract.gameId} data-full-throttle={contract.fullThrottle === true}>
      <Collapsible.Trigger render={<Item.Root as="button" interactive className={rowColumns} />}>
        <span className="min-w-0">
          <ResourceToken resourceId={exportedResource.id} named layout="stacked" amount={formatQuantity(exported)} />
          <span className="sr-only">exported per month</span>
        </span>
        <Text as="span" variant="bodyLg" color="muted" aria-hidden="true">→</Text>
        <span className="min-w-0">
          <ResourceToken resourceId={importedResource.id} named layout="stacked" amount={formatQuantity(imported)} />
          <span className="sr-only">imported per month</span>
        </span>
        <Text as="span" variant="caption" color="default" numeric align="end" className="col-span-2 col-start-3 row-start-2 sm:col-span-1 sm:col-start-4 sm:row-start-1">
          <span>{formatQuantity(unity)}<span className="sm:sr-only"> Unity<span className="sr-only"> per month</span></span></span>
          <Text as="span" variant="caption" className="block">{workers.toLocaleString()} workers</Text>
        </Text>
        <ContractState routes={contract.routes} fullThrottle={contract.fullThrottle} lineLimited={lineLimited} className="col-span-2 col-start-1 row-start-2 sm:col-span-1 sm:col-start-5 sm:row-start-1" />
        <ChevronRight className="col-start-4 row-start-1 size-4 text-muted-foreground transition-transform in-data-panel-open:rotate-90 sm:col-start-6" aria-hidden="true" />
      </Collapsible.Trigger>
      <Collapsible.Panel hiddenUntilFound>
        <div className="max-w-4xl space-y-md p-3">
          <div className="flex flex-wrap items-center gap-x-xl gap-y-sm">
            <Tooltip label="Calculate continuous shipping at route capacity, including export, fuel and Unity costs." maxWidth={320}>
              <label className="inline-flex cursor-pointer items-center gap-sm">
                <Text as="span" variant="caption" color="default">Full throttle</Text>
                <Switch.Root aria-label="Full throttle" checked={fullThrottle} disabled={!onFullThrottleChange}
                  onCheckedChange={enabled => onFullThrottleChange?.(contract.gameId, enabled)}>
                  <Switch.Thumb />
                </Switch.Root>
              </label>
            </Tooltip>
            <ContractTerms contract={contract} />
          </div>
          {result.routes.length > 0 ? result.routes.map(route => (
            <RouteDetails key={route.route.id} result={route} contract={contract}
              exportSurplus={contract.exportSurplus ?? false} showExchange={result.routes.length > 1} />
          )) : <Text variant="caption">No Cargo Depot assigned.</Text>}
        </div>
      </Collapsible.Panel>
    </Collapsible.Root>
  )
}

export const ContractsView: React.FC<Props> = ({
  issues,
  results,
  unityBudget,
  fullThrottlePreferences,
  onFullThrottleChange,
}) => {
  const unityCosts = new Map(unityBudget.consumption.map(({ id, amount }) => [id, amount]))
  const stateCounts = new Map<string, number>()

  for (const result of results) {
    const state = getContractState(result.contract.routes).toLowerCase()

    stateCounts.set(state, (stateCounts.get(state) ?? 0) + 1)
  }
  const stateSummary = Object.keys(stateDefinitions).flatMap(label => {
    const state = label.toLowerCase()
    const count = stateCounts.get(state)

    return count ? [`${count} ${state}`] : []
  }).join(' · ')
  const hasPlannedRoutes = results.some(result => result.routes.some(({ route }) => route.source === 'planned'))

  return (
    <div className="space-y-lg">
      {issues.length > 0 && (
        <section className="space-y-sm" aria-labelledby="contract-issues-heading">
          <Text as="h3" id="contract-issues-heading" variant="label" weight="semibold">
            Needs attention · {issues.length}
          </Text>
          <div className="space-y-xs rounded-xl bg-surface-inset p-3 inset-shadow-surface">
            {issues.map((issue, index) => (
              <Text key={`${issue.gameId}-${index}`} color="muted">{issue.message}</Text>
            ))}
          </div>
        </section>
      )}
      <section className="space-y-md" aria-labelledby="active-contracts-heading">
        <div className="flex flex-wrap items-baseline gap-x-lg gap-y-xs">
          <Text as="h3" id="active-contracts-heading" variant="label" weight="semibold">
            {hasPlannedRoutes ? 'Contracts' : 'Established'} · {results.length}
          </Text>
          {stateSummary && <Text variant="caption">{stateSummary}</Text>}
        </div>
        {results.length > 0 ? (
          <div>
            <div className={cn(rowColumns, 'items-center px-3 pb-2 text-xs text-muted-foreground')} aria-hidden="true">
              <span>Export / month</span><span /><span>Import / month</span>
              <span className="hidden text-right sm:block">Unity / month<br />Workers</span>
              <span className="hidden sm:block">State</span><span />
            </div>
            <div className="space-y-xs">
              {results.map(result => <ActiveContractRow key={result.contract.gameId} result={result}
                unity={unityCosts.get(`contract-${result.contract.id}`) ?? 0}
                fullThrottle={fullThrottlePreferences[result.contract.gameId] === true}
                onFullThrottleChange={onFullThrottleChange} />)}
            </div>
          </div>
        ) : <div className="rounded-xl border border-dashed p-4"><Text color="muted">No established contracts.</Text></div>}
      </section>
    </div>
  )
}
