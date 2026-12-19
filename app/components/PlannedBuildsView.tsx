import { Button, Collapsible, Item, Text, Tooltip } from "@carbonid1/design-system";
import {
  Boxes,
  ChevronRight,
  CircleMinus,
  CirclePause,
  CirclePlus,
  Hammer,
  MapPin,
  Play,
  Settings2,
  Tags,
  type LucideIcon,
} from "lucide-react";

import { type Module } from "../db/modules/modules";
import { type BuildingDiagnostic } from "../helpers/building-diagnostics/building-diagnostics";
import {
  type MachineAllocationIssue,
  type MachineInventorySummary,
  type MachineZoneSummary,
  type SharedMachineClaim,
} from "../helpers/machine-allocation/machine-allocation";
import {
  getPlannedBuildSummaries,
  getPlannedConfigurationSummaries,
  getPlannedFollowUpSummaries,
  getPlanMismatchSummaries,
} from "../helpers/planned-builds/planned-builds";
import { BuildingStateCounts } from "./BuildingStateCounts";
import { getDataSourceSurfaceClassName } from "./DataSourceState";
import { ResourceToken } from "./ResourceToken";

interface Props {
  diagnostics: BuildingDiagnostic[];
  machineAllocationIssues?: MachineAllocationIssue[];
  machineInventory?: MachineInventorySummary[];
  machineZoneClaims?: readonly SharedMachineClaim[];
  machineZones?: MachineZoneSummary[];
  modules: Module[];
  onAssignMachineZone?: (zoneId: number, claimId: string | null) => void;
  onOpenBuilding: (diagnostic: BuildingDiagnostic) => void;
}

const formatCount = (value: number) => parseFloat(value.toFixed(2));
const getChecklistDetail = (planned: {
  buildingName: string;
  moduleName: string;
  recipeName: string;
}) => planned.recipeName === planned.buildingName || planned.recipeName === planned.moduleName
  ? null
  : planned.recipeName;

const mismatchIcons = {
  assign: Tags,
  build: Hammer,
  "cancel-build": CircleMinus,
  pause: CirclePause,
  unpause: Play,
  upgrade: Hammer,
  configure: Settings2,
  "add-animals": CirclePlus,
  "remove-animals": CircleMinus,
} as const;

const formatMismatchState = (mismatch: {
  current: number;
  target: number;
  direction: "at-least" | "at-most";
  format: "count" | "level" | "animals" | "configuration";
  currentLabel?: string;
  targetLabel?: string;
}) => {
  const operator = mismatch.direction === "at-least" ? "≥" : "≤";
  const unit = {
    count: "",
    level: "",
    animals: " chickens",
    configuration: " matching",
  }[mismatch.format];
  const formattedCurrent = mismatch.format === "level"
    ? `level ${formatCount(mismatch.current)}`
    : `${formatCount(mismatch.current)}${unit}`;
  const formattedTarget = mismatch.format === "level"
    ? `level ${operator}${formatCount(mismatch.target)}`
    : `${operator}${formatCount(mismatch.target)}${unit}`;
  const current = mismatch.currentLabel ?? formattedCurrent;
  const target = mismatch.targetLabel ?? formattedTarget;

  return `Synced ${current} · planned ${target}`;
};

interface ChecklistEntry {
  key: string;
  moduleName: string;
  buildingName: string;
  recipeName: string;
  diagnostic: BuildingDiagnostic;
  icon: LucideIcon;
  action: string;
  state?: string;
  note?: string;
  later?: boolean;
}

const ChecklistRow = ({ entry, onOpenBuilding }: {
  entry: ChecklistEntry;
  onOpenBuilding: Props["onOpenBuilding"];
}) => {
  const Icon = entry.icon;
  const detail = getChecklistDetail(entry);
  const label = [entry.buildingName, detail, entry.action, entry.state, entry.note].filter(Boolean).join(" · ");

  return (
    <Tooltip.Root>
      <Tooltip.Trigger delay={400} render={
        <Item.Root
          as="button"
          interactive
          size="small"
          aria-label={label}
          className="grid grid-cols-[1rem_minmax(0,1fr)] items-start gap-x-sm gap-y-xs sm:grid-cols-[1rem_minmax(0,2fr)_minmax(0,3fr)]"
          onClick={() => onOpenBuilding(entry.diagnostic)}
        />
      }>
        <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-highlight-foreground" />
        <span className="min-w-0">
          <Text as="span" variant="label" className="block">{entry.buildingName}</Text>
          {(entry.diagnostic.outputResourceIds?.length ?? 0) > 0 && (
            <span data-checklist-outputs aria-hidden="true" className="mt-0.5 flex flex-wrap items-center gap-xs">
              {entry.diagnostic.outputResourceIds?.map(resourceId => (
                <ResourceToken key={resourceId} resourceId={resourceId} interactive={false} />
              ))}
            </span>
          )}
        </span>
        <span className="col-start-2 min-w-0 sm:col-start-auto">
          <Text as="span" variant="caption" weight="medium" color="highlight" className="block">{entry.action}</Text>
          {entry.state && <Text as="span" variant="caption" numeric className="block">{entry.state}</Text>}
          {entry.note && <Text as="span" variant="caption" className="block">{entry.note}</Text>}
        </span>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner>
          <Tooltip.Popup className="max-w-[min(26rem,calc(100vw-1rem))] whitespace-normal">
            {label}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
};

export const PlannedBuildsView: React.FC<Props> = ({
  diagnostics,
  machineAllocationIssues = [],
  machineInventory = [],
  machineZoneClaims = [],
  machineZones = [],
  modules,
  onAssignMachineZone,
  onOpenBuilding,
}) => {
  const planMismatches = getPlanMismatchSummaries(modules, diagnostics);
  const mismatchKeys = new Set(planMismatches.map(({ key }) => key));
  const plannedBuilds = getPlannedBuildSummaries(diagnostics)
    .filter(({ key }) => !mismatchKeys.has(key));
  const plannedConfigurations = getPlannedConfigurationSummaries(modules, diagnostics)
    .filter(({ key }) => !mismatchKeys.has(key));
  const plannedFollowUps = getPlannedFollowUpSummaries(modules, diagnostics);
  const actionableMachineZones = machineZones.filter(zone => zone.needsAssignment);
  const hasMachineOwnershipActions = machineAllocationIssues.length > 0
    || actionableMachineZones.length > 0;
  const entries: ChecklistEntry[] = [
    ...planMismatches.map(mismatch => ({
      ...mismatch,
      icon: mismatchIcons[mismatch.actions[0]?.type ?? "configure"],
      action: mismatch.actions.map(({ label }) => label).join(" · "),
      state: formatMismatchState(mismatch),
    })),
    ...plannedBuilds.map(planned => ({
      ...planned,
      icon: Hammer,
      action: `${planned.count} to build`,
      state: `${formatCount(planned.built)} built · ${formatCount(planned.target)} target`,
    })),
    ...plannedConfigurations.map(planned => ({
      ...planned,
      icon: Settings2,
      action: `${planned.count} to configure`,
    })),
    ...plannedFollowUps.map(planned => ({
      ...planned,
      icon: CirclePause,
      action: `Pause ${planned.count} later`,
      later: true,
    })),
  ];
  const entriesByModule = Map.groupBy(entries, entry => entry.diagnostic.moduleId);
  const moduleGroups = [...entriesByModule].map(([moduleId, items]) => ({
    moduleId,
    moduleName: items[0]?.moduleName ?? moduleId,
    items: items.toSorted((left, right) => (
      Number(Boolean(left.later)) - Number(Boolean(right.later))
      || left.buildingName.localeCompare(right.buildingName)
      || left.recipeName.localeCompare(right.recipeName)
    )),
  })).toSorted((left, right) => left.moduleName.localeCompare(right.moduleName));

  if (entries.length === 0 && !hasMachineOwnershipActions) return null;

  return (
    <section aria-label="Plan checklist" className={getDataSourceSurfaceClassName("planned", "rounded-lg border p-3")}>
      <div className="flex flex-wrap items-center justify-between gap-x-md gap-y-xs">
        <Text as="h4" variant="overline" color="default" weight="semibold">
          Plan checklist
        </Text>
        {moduleGroups.length > 0 && (
          <Text as="span" variant="caption" numeric>
            {entries.length} {entries.length === 1 ? "item" : "items"} · {moduleGroups.length} {moduleGroups.length === 1 ? "module" : "modules"}
          </Text>
        )}
      </div>
      {moduleGroups.length > 0 && (
        <div className="mt-2 space-y-xs">
          {moduleGroups.map(group => (
            <Collapsible.Root
              key={group.moduleId}
              className="min-w-0 rounded-lg bg-surface-inset inset-shadow-surface"
              data-checklist-module={group.moduleId}
            >
              <Collapsible.Trigger render={<Item.Root as="button" interactive size="small" className="cursor-pointer" />}>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform in-data-panel-open:rotate-90 motion-reduce:transition-none" />
                <Text as="span" weight="semibold" truncate className="min-w-0 flex-1">{group.moduleName}</Text>
                <Text as="span" variant="caption" numeric className="shrink-0">
                  {group.items.length} {group.items.length === 1 ? "item" : "items"}
                </Text>
              </Collapsible.Trigger>
              <Collapsible.Panel hiddenUntilFound>
                <div className="space-y-xs p-1">
                  {group.items.filter(entry => !entry.later).map(entry => (
                    <ChecklistRow key={entry.key} entry={entry} onOpenBuilding={onOpenBuilding} />
                  ))}
                  {group.items.some(entry => entry.later) && (
                    <div className="space-y-xs pt-2">
                      <Text as="h5" variant="caption" weight="medium" className="mx-2">Later</Text>
                      {group.items.filter(entry => entry.later).map(entry => (
                        <ChecklistRow key={entry.key} entry={entry} onOpenBuilding={onOpenBuilding} />
                      ))}
                    </div>
                  )}
                </div>
              </Collapsible.Panel>
            </Collapsible.Root>
          ))}
        </div>
      )}
      {hasMachineOwnershipActions && machineInventory.length > 0 && (
        <div className="mt-3">
          <Text as="h5" variant="caption" weight="medium">
            Unresolved machine inventory
          </Text>
          <div className="mt-1 grid gap-xs">
            {machineInventory.map(machine => (
              <div
                key={machine.kind}
                className="flex items-center justify-between gap-md rounded px-2 py-1.5"
              >
                <span className="flex min-w-0 items-center gap-sm">
                  <Boxes
                    aria-hidden="true"
                    className="size-4 shrink-0 text-success"
                  />
                  <span className="min-w-0">
                    <Text as="span" variant="label" className="block">
                      {machine.machineName}
                    </Text>
                    <Text as="span" variant="caption" className="block">
                      {machine.assigned} assigned · {machine.unresolved} unresolved
                    </Text>
                  </span>
                </span>
                <Text as="span" variant="caption" font="mono" align="end" className="shrink-0">
                  <Text as="span" variant="caption" weight="medium" color="default" className="block">
                    {machine.built} built
                  </Text>
                  <BuildingStateCounts
                    active={machine.running}
                    paused={machine.paused}
                  />
                </Text>
              </div>
            ))}
          </div>
        </div>
      )}
      {actionableMachineZones.length > 0 && onAssignMachineZone && (
        <div className="mt-3">
          <Text as="h5" variant="caption" weight="medium">
            Vehicle zones to assign
          </Text>
          <Text variant="caption" className="mt-1">
            Assign each ambiguous zone once. Current and future machines inside it will follow.
          </Text>
          <div className="mt-1 grid gap-xs">
            {actionableMachineZones.map(zone => {
              const zoneLabel = zone.name?.trim() || `Vehicle zone ${zone.id}`;
              const zoneIdentifier = zone.id < 0 ? "Default zone" : `Zone ${zone.id}`;

              return (
                <div
                  key={zone.id}
                  className="flex flex-col gap-sm rounded px-2 py-1.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="flex min-w-0 items-center gap-sm">
                    <MapPin
                      aria-hidden="true"
                      className="size-4 shrink-0 text-highlight-foreground"
                    />
                    <span className="min-w-0">
                      <Text as="span" variant="label" truncate className="block">
                        {zoneLabel}
                      </Text>
                      <Text as="span" variant="caption" className="block">
                        {zoneIdentifier} · {zone.built} {zone.machineName}{zone.built === 1 ? "" : "s"}
                      </Text>
                      <BuildingStateCounts
                        active={zone.running}
                        paused={zone.paused}
                      />
                    </span>
                  </span>
                  <span
                    aria-label={`Assign ${zoneLabel}`}
                    className="flex shrink-0 flex-wrap gap-xs"
                    role="group"
                  >
                    {machineZoneClaims.map(claim => {
                      const selected = zone.assignedClaimId === claim.id;

                      return (
                        <Button
                          key={claim.id}
                          type="button"
                          variant="ghost"
                          size="small"
                          selected={selected}
                          aria-pressed={selected}
                          onClick={() => onAssignMachineZone(
                            zone.id,
                            selected ? null : claim.id,
                          )}
                        >
                          {claim.moduleName}
                        </Button>
                      );
                    })}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {machineAllocationIssues.length > 0 && (
        <div className="mt-3">
          <Text as="h5" variant="caption" weight="medium">
            Unresolved machine ownership
          </Text>
          <div className="mt-1 grid gap-xs">
            {machineAllocationIssues.map(issue => (
              <div
                key={issue.id}
                className="flex items-start gap-sm rounded px-2 py-1.5"
              >
                <Tags
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-highlight-foreground"
                />
                <span className="min-w-0">
                  <Text as="span" variant="label" className="block">
                    {issue.count} × {issue.machineName}
                  </Text>
                  <Text as="span" variant="caption" className="block">
                    {issue.message}
                  </Text>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
