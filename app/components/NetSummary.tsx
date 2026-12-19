import { Button, Card, Item, Text, Tooltip } from "@carbonid1/design-system";
import { type ReactNode, type Ref } from "react";

import { type ModuleResourceTransfer } from "../db/module-resource-links";
import { type Module } from "../db/modules/modules";
import { type ReserveBalances, reserveResourceCatalog } from "../db/reserve-resources";
import { type ResourceId } from "../db/resources";
import { type UnityBudget } from "../db/unity";
import { type ElectricityState } from "../electricity-state";
import { type BuildingDiagnostic } from "../helpers/building-diagnostics/building-diagnostics";
import {
  type BlockedSurplusRoute,
  type PassiveResult,
  type RegularResult,
  type ResourceFlow,
} from "../helpers/calculate/calculate";
import { type ContractResourceFlow } from "../helpers/contracts/contract-resource-flows";
import { getDeficitRootCause } from "../helpers/deficit-root-cause/deficit-root-cause";
import { type PowerProjection } from "../helpers/factory-calculation/factory-calculation";
import { formatInGameDuration } from "../helpers/format-in-game-duration";
import {
  type MachineAllocationIssue,
  type MachineInventorySummary,
  type MachineZoneSummary,
  type SharedMachineClaim,
} from "../helpers/machine-allocation/machine-allocation";
import { calculateReserveRunway, getReserveDrawPerProductionCycle } from "../helpers/reserves/reserves";
import { getSurplusRootCause } from "../helpers/surplus-root-cause/surplus-root-cause";
import { BuildingAttentionView } from "./BuildingAttentionView";
import { type KeepReadyChange } from "./KeepReadyMenu";
import { ModuleBalance } from "./ModuleBalance";
import { PlannedBuildsView } from "./PlannedBuildsView";
import { isReportedFactoryDeficit } from "./net-summary-flows";

interface Props {
  headingRef?: Ref<HTMLHeadingElement>;
  hasPlannedChanges?: boolean;
  flows: ResourceFlow[];
  workers?: number;
  electricityConsumptionKw?: number;
  powerProjection?: PowerProjection;
  syncedElectricity?: ElectricityState;
  computingConsumptionTflops?: number;
  computingGenerationCapacityTflops?: number;
  populationCapacity?: number;
  unityBudget?: UnityBudget;
  groupByBalance?: boolean;
  regularResults?: RegularResult[];
  /** Sources and sinks; their intake is recipe-accounted consumption too. */
  passiveResults?: PassiveResult[];
  reserveBalances?: ReserveBalances | null;
  contractFlows?: readonly ContractResourceFlow[];
  blockedRoutes?: BlockedSurplusRoute[];
  buildingDiagnostics?: BuildingDiagnostic[];
  machineAllocationIssues?: MachineAllocationIssue[];
  machineInventory?: MachineInventorySummary[];
  machineZoneClaims?: readonly SharedMachineClaim[];
  machineZones?: MachineZoneSummary[];
  plannedModules?: Module[];
  requestedImports?: Partial<Record<ResourceId, number>>;
  requestedExports?: Partial<Record<ResourceId, number>>;
  moduleId?: string;
  transfersIncludedInBalance?: boolean;
  resourceTransfers?: readonly ModuleResourceTransfer[];
  onAssignMachineZone?: (zoneId: number, claimId: string | null) => void;
  onOpenBuilding?: (diagnostic: BuildingDiagnostic) => void;
  onKeepReadyChange?: KeepReadyChange;
  onInspectResource?: (resourceId: ResourceId) => void;
}

const BALANCE_THRESHOLD = 0.001;
const formatNet = (net: number) => {
  if (Math.abs(net) <= BALANCE_THRESHOLD) return "0";

  const rounded = parseFloat(net.toFixed(2));

  return net > 0 ? `+${rounded}` : `${rounded}`;
};
const formatPower = (megawatts: number) => {
  if (Math.abs(megawatts) <= BALANCE_THRESHOLD) return "0 MW";
  if (Math.abs(megawatts) < 0.1) return `${parseFloat((megawatts * 1000).toFixed(0))} kW`;

  return `${parseFloat(megawatts.toFixed(1))} MW`;
};

const formatCapacity = (value: number) => parseFloat(value.toFixed(2));

const formatPowerMargin = (value: number) => `${value > BALANCE_THRESHOLD ? "+" : ""}${formatPower(value)}`;

const SummaryMetric = ({ label, detail, breakdown, children }: {
  label: string;
  detail?: string;
  breakdown?: ReactNode;
  children: ReactNode;
}) => (
  <Item.Root data-summary-metric={label} surface="inset" size="small" className="flex-col items-stretch gap-xs">
    <dt className="flex min-h-9 flex-wrap items-baseline gap-x-sm text-sm font-medium text-foreground sm:min-h-0">
      {label}
      {detail && <Text as="span" variant="caption" weight="regular">{detail}</Text>}
    </dt>
    <dd className="font-mono text-sm font-semibold tabular-nums text-foreground sm:text-base">
      {breakdown ? <Tooltip.Root>
        <Tooltip.Trigger render={<span tabIndex={0} className="block w-full cursor-help rounded outline-hidden focus-visible:ring-2 focus-visible:ring-ring" />}>
          {children}
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner side="top">
            <Tooltip.Popup className="w-max whitespace-normal" style={{ maxWidth: 320 }}>{breakdown}</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root> : children}
    </dd>
  </Item.Root>
);

export const NetSummary: React.FC<Props> = ({
  flows,
  workers,
  electricityConsumptionKw,
  powerProjection,
  syncedElectricity,
  computingConsumptionTflops,
  computingGenerationCapacityTflops,
  populationCapacity,
  unityBudget,
  groupByBalance = false,
  hasPlannedChanges = false,
  regularResults = [],
  passiveResults = [],
  reserveBalances,
  contractFlows = [],
  blockedRoutes = [],
  buildingDiagnostics = [],
  machineAllocationIssues = [],
  machineInventory = [],
  machineZoneClaims = [],
  machineZones = [],
  plannedModules = [],
  requestedImports = {},
  requestedExports = {},
  moduleId,
  transfersIncludedInBalance = false,
  resourceTransfers = [],
  onAssignMachineZone,
  onOpenBuilding,
  onKeepReadyChange,
  onInspectResource,
  headingRef,
}) => {
  const electricityFlow = flows.find((flow) => flow.resourceId === "electricity");
  const computingFlow = flows.find((flow) => flow.resourceId === "computing");
  const materialFlows = flows.filter((flow) => (
    flow.resourceId !== "electricity" && flow.resourceId !== "computing"
  ));
  const regularFlows = materialFlows;
  const balanceGroups = [
    {
      label: "Deficit",
      flows: regularFlows.filter(isReportedFactoryDeficit),
    },
    {
      label: "Surplus",
      flows: regularFlows.filter((flow) => flow.net > BALANCE_THRESHOLD),
    },
  ].map((group) => ({
    ...group,
    flows: group.flows.toSorted((a, b) => a.name.localeCompare(b.name)),
  }));
  // Every factory deficit carries its reason; saturated producers are the
  // actionable case and stay in their own box.
  const explainedDeficits = groupByBalance
    ? (balanceGroups
        .find((group) => group.label === "Deficit")
        ?.flows.map((flow) => ({
          flow,
          rootCause: getDeficitRootCause(flow.resourceId, regularResults, flows, passiveResults, contractFlows),
        })) ?? [])
    : [];
  const capacityLimitedDeficits = explainedDeficits
    .filter(({ rootCause }) => rootCause.kind === "at-capacity")
    .map(({ flow, rootCause }) => ({ flow, capacityLimit: rootCause.detail }));
  const otherDeficits = explainedDeficits
    .filter(({ rootCause }) => rootCause.kind !== "at-capacity");
  const storageDraws = reserveResourceCatalog.flatMap(({ key, recipeId, resourceId }) => {
    const flow = flows.find(flow => flow.resourceId === resourceId);
    const draw = getReserveDrawPerProductionCycle(passiveResults, recipeId, resourceId);
    const runway = calculateReserveRunway(reserveBalances?.[key] ?? null, draw);

    return flow && runway.status === "draining" && runway.balance !== null && runway.inGameYearsRemaining !== null
      ? [{ flow, draw, balance: runway.balance, years: runway.inGameYearsRemaining }] : [];
  });
  // A surplus that an active line could consume is unrouted, not an end product.
  const unroutedSurpluses = balanceGroups
    .find((group) => group.label === "Surplus")
    ?.flows.flatMap((flow) => {
      const rootCause = getSurplusRootCause(
        flow.resourceId,
        regularResults,
        blockedRoutes,
        passiveResults,
        flow.net,
      );

      return rootCause.kind === "terminal" ? [] : [{ flow, detail: rootCause.detail }];
    }) ?? [];
  const unroutedSurplusIds = new Set(
    unroutedSurpluses.map(({ flow }) => flow.resourceId),
  );
  const hasOperationalSummary = (
    electricityFlow != null
    || (electricityConsumptionKw ?? 0) > 0
    || computingFlow != null
    || computingGenerationCapacityTflops != null
    || (computingConsumptionTflops ?? 0) > 0
    || (workers ?? 0) > 0
    || unityBudget != null
  );
  const renderResourceName = (flow: ResourceFlow) => onInspectResource ? (
    <Button variant="link" size="small" className="-ml-2.5 h-auto justify-start text-left whitespace-normal"
      aria-label={`Inspect ${flow.name} supply`} onClick={() => onInspectResource(flow.resourceId)}>
      {flow.name}
    </Button>
  ) : <span>{flow.name}</span>;
  const renderBalanceGroup = (group: (typeof balanceGroups)[number]) => {
    if (group.flows.length === 0) {
      return <Text color="muted">None</Text>;
    }
    const sections: { label?: string; entries: { flow: ResourceFlow; detail?: string | null }[] }[] = group.label === "Deficit"
      ? [
          { label: "Capacity limited", entries: capacityLimitedDeficits.map(({ flow, capacityLimit }) => ({ flow, detail: capacityLimit })) },
          { label: capacityLimitedDeficits.length > 0 ? "Other deficits" : undefined,
            entries: otherDeficits.map(({ flow, rootCause }) => ({ flow, detail: rootCause.detail })) },
        ]
      : [
          { label: "Unrouted", entries: unroutedSurpluses },
          { entries: group.flows.filter(flow => !unroutedSurplusIds.has(flow.resourceId)).map(flow => ({ flow })) },
        ];

    return (
      <div className="space-y-md">
        {sections.filter(section => section.entries.length > 0).map(section => (
          <div key={section.label ?? "other"}>
            {section.label && <Text as="h5" variant="overline" className="mb-1">{section.label}</Text>}
            <ul className="space-y-xs">
              {section.entries.map(({ flow, detail }) => (
                <li key={flow.resourceId} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-md py-1">
                  <div className="flex min-w-0 flex-col items-start gap-xs text-sm font-medium leading-5 text-foreground">
                    {group.label === "Deficit" ? renderResourceName(flow) : <span>{flow.name}</span>}
                    {detail && <Text as="span" variant="caption" weight="regular">{detail}</Text>}
                  </div>
                  <Text as="span" font="mono" weight="semibold" numeric>
                    {formatNet(flow.net)}
                  </Text>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );
  };

  if (
    materialFlows.length === 0 && !electricityFlow && !computingFlow
    && !electricityConsumptionKw
    && !computingConsumptionTflops && computingGenerationCapacityTflops == null
    && !workers && !unityBudget && Object.keys(requestedImports).length === 0
    && Object.keys(requestedExports).length === 0
    && !resourceTransfers.some(transfer => transfer.sourceModuleId === moduleId || transfer.targetModuleId === moduleId)
  ) return null;

  const consumptionMw = (electricityConsumptionKw ?? 0) / 1000;
  const computingDemand = computingConsumptionTflops ?? 0;
  const generationMw = electricityFlow?.produced ?? 0;
  const transportDemandMw = syncedElectricity?.byType.reduce((sum, consumer) => sum + (consumer.transport ? consumer.demandMw : 0), 0) ?? 0;
  const powerMarginMw = powerProjection && syncedElectricity
    ? syncedElectricity.generationCapacityMw - powerProjection.capacityTargetMw
    : null;
  const powerStatus = (powerMarginMw ?? 0) < -BALANCE_THRESHOLD ? "short" : "spare";
  const powerBreakdown = powerProjection && syncedElectricity ? (
    <div className="min-w-56 space-y-sm">
      <p className="font-medium">Current running capacity at synced sunlight</p>
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-lg gap-y-xs">
        <dt>Synced demand</dt><dd className="text-right font-mono tabular-nums">{formatPower(powerProjection.measuredDemandMw)}</dd>
        {hasPlannedChanges && <>
          <dt>Plan increase</dt><dd className="text-right font-mono tabular-nums">{formatPowerMargin(powerProjection.plannedDeltaMw)}</dd>
          <dt>Projected demand</dt><dd className="text-right font-mono tabular-nums">{formatPower(powerProjection.demandMw)}</dd>
        </>}
        <dt>Reserve · {powerProjection.bufferPercent}%</dt><dd className="text-right font-mono tabular-nums">{formatPower(powerProjection.bufferMw)}</dd>
        <dt>Generation now</dt><dd className="text-right font-mono tabular-nums">{formatPower(syncedElectricity.generationMw)}</dd>
        <dt>Transports · included in demand</dt><dd className="text-right font-mono tabular-nums">{formatPower(transportDemandMw)}</dd>
      </dl>
    </div>
  ) : "Measured power demand is unavailable. Restart the game with the updated Bridge and sync.";
  const moduleElectricityMetric = electricityFlow ? (
    <SummaryMetric label="Electricity" detail="Net"
      breakdown={`${formatPower(generationMw)} generation / ${formatPower(consumptionMw)} demand.`}>
      {formatPowerMargin(generationMw - consumptionMw)}
    </SummaryMetric>
  ) : consumptionMw > 0 && (
    <SummaryMetric label="Electricity" detail="Demand">{formatPower(consumptionMw)}</SummaryMetric>
  );

  return (
    <Card.Root>
      <Card.Content className="gap-md">
        <div className="flex flex-wrap items-baseline justify-between gap-x-md gap-y-xs">
          <h3 ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="outline-hidden">
            <Text as="span" variant="subheading" weight="semibold">{groupByBalance ? "Factory Summary" : "Summary"}</Text>
          </h3>
          <Tooltip label={hasPlannedChanges
            ? "Includes planned buildings and operating changes. Resource flows are calculated per production cycle."
            : "Calculated from the synced configuration. Resource flows are per production cycle."} maxWidth={320}>
            <span tabIndex={0} className="rounded text-xs text-muted-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
              {hasPlannedChanges ? "Projected" : "Calculated"} · flows / cycle
            </span>
          </Tooltip>
        </div>

        {hasOperationalSummary && (
          <dl className="grid grid-cols-2 gap-sm lg:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
            {groupByBalance ? (
              <SummaryMetric label="Electricity" detail={powerProjection ? `${powerProjection.bufferPercent}% reserve` : "Modeled demand"}
                breakdown={powerBreakdown}>
                {powerMarginMw == null ? formatPower(consumptionMw) : `${formatPower(Math.abs(powerMarginMw))} ${powerStatus}`}
                {powerMarginMw != null && powerProjection && syncedElectricity ? (
                  <span className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-x-md gap-y-xs font-sans text-xs font-normal text-muted-foreground">
                    <span>Capacity now</span><Text as="span" variant="caption" font="mono" numeric align="end">{formatPower(syncedElectricity.generationCapacityMw)}</Text>
                    <span>Required</span><Text as="span" variant="caption" font="mono" numeric align="end">{formatPower(powerProjection.capacityTargetMw)}</Text>
                  </span>
                ) : <Text as="span" variant="caption" font="sans" weight="regular" className="mt-1 block">Measured load unavailable</Text>}
              </SummaryMetric>
            ) : moduleElectricityMetric}
            {(computingGenerationCapacityTflops != null || computingDemand > 0) && (
              <SummaryMetric label="Computing" detail={computingGenerationCapacityTflops != null ? "Capacity margin" : "Demand"}
                breakdown={computingGenerationCapacityTflops != null
                  ? `${formatCapacity(computingDemand)} demand / ${formatCapacity(computingGenerationCapacityTflops)} TFLOPS capacity.` : undefined}>
                {computingGenerationCapacityTflops != null ? formatNet(computingGenerationCapacityTflops - computingDemand) : formatCapacity(computingDemand)} TFLOPS
              </SummaryMetric>
            )}
            {unityBudget && (
              <SummaryMetric label="Unity" detail={unityBudget.generationPerCycle == null ? "Demand" : "Net"}
                breakdown={`${formatCapacity(unityBudget.consumptionPerCycle)} demand / ${unityBudget.generationPerCycle == null ? "generation unavailable" : `${formatCapacity(unityBudget.generationPerCycle)} generation`} per production cycle.`}>
                {unityBudget.generationPerCycle == null
                  ? formatCapacity(unityBudget.consumptionPerCycle)
                  : formatNet(unityBudget.generationPerCycle - unityBudget.consumptionPerCycle)} / cycle
              </SummaryMetric>
            )}
            {workers != null && workers > 0 && (
              <SummaryMetric label="Workers" detail={populationCapacity != null ? "Demand / population cap" : "Demand"}>
                {populationCapacity != null
                  ? `${workers.toLocaleString("en-US")} / ${populationCapacity.toLocaleString("en-US")}`
                  : workers.toLocaleString("en-US")}
              </SummaryMetric>
            )}
          </dl>
        )}

        {groupByBalance ? (
          <>
            {onOpenBuilding && (
              <>
                <PlannedBuildsView diagnostics={buildingDiagnostics} machineAllocationIssues={machineAllocationIssues}
                  machineInventory={machineInventory} machineZoneClaims={machineZoneClaims} machineZones={machineZones}
                  modules={plannedModules} onAssignMachineZone={onAssignMachineZone} onOpenBuilding={onOpenBuilding} />
                <BuildingAttentionView diagnostics={buildingDiagnostics} onOpenBuilding={onOpenBuilding} onKeepReadyChange={onKeepReadyChange} />
              </>
            )}
            <div className="grid items-start gap-sm lg:grid-cols-2">
              {balanceGroups.map(group => (
                <div key={group.label} className="space-y-sm">
                  <section className="rounded-lg bg-surface-inset p-3 inset-shadow-surface">
                    <Text as="h4" variant="label" weight="semibold" className="mb-3">{group.label} / cycle</Text>
                    {renderBalanceGroup(group)}
                  </section>
                  {group.label === "Deficit" && storageDraws.length > 0 && (
                    <section aria-label="From storage" className="rounded-lg bg-surface-inset p-3 inset-shadow-surface">
                      <Text as="h4" variant="label" weight="semibold" className="mb-3">From storage / cycle</Text>
                      <ul className="space-y-xs">
                        {storageDraws.map(({ flow, draw, balance, years }) => (
                          <li key={flow.resourceId} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-md py-1">
                            <div className="flex min-w-0 flex-col items-start gap-xs">
                              {renderResourceName(flow)}
                              <Text as="span" variant="caption">
                                {balance.toLocaleString("en-US", { maximumFractionDigits: 2 })} stored · {formatInGameDuration(years * 12)} remaining
                              </Text>
                            </div>
                            <Text as="span" font="mono" weight="semibold" numeric>{formatCapacity(draw)}</Text>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </div>
              ))}
            </div>
          </>
        ) : (
          <ModuleBalance flows={materialFlows} moduleId={moduleId} transfers={resourceTransfers}
            requestedImports={requestedImports} requestedExports={requestedExports}
            transfersIncludedInBalance={transfersIncludedInBalance}
            notes={Object.fromEntries(unroutedSurpluses.map(({ flow, detail }) => [flow.resourceId, detail]))} />
        )}
      </Card.Content>
    </Card.Root>
  );
};
