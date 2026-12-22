import { Card, Item, Text, Tooltip } from "@carbonid1/design-system";
import { Sparkles } from "lucide-react";

import { type ValueSource } from "../data-source";
import { type ComputingConfig, getRackAllocation } from "../db/computing";
import {
  getEdictCatalog,
  type EdictDefinition,
  type EdictId,
  type EdictLevel,
  getEdict,
  normalizeCleanPanelsLevel,
  normalizeFarmingBoostLevel,
  normalizeMaintenanceReducerLevel,
} from "../db/edicts";
import { type FocusEffectId } from "../db/offices";
import {
  type RocketIiRecurringLogistics,
  type SpaceStationLevelData,
} from "../db/space-station";
import { type UnityBudget } from "../db/unity";
import { planningWeather } from "../db/weather";
import { type GameStateSnapshot } from "../game-state";
import { formatInGameDuration } from "../helpers/format-in-game-duration";
import { type MaintenanceProjection } from '../helpers/maintenance-planning/maintenance-planning';
import { calculateCropFarmingModifiers } from "../helpers/modifiers/calculate-crop-farming";
import { calculateFoodConsumption } from "../helpers/modifiers/calculate-food-consumption";
import { calculateMaintenanceDemandReduction } from "../helpers/modifiers/calculate-maintenance-demand";
import { calculateMaintenanceOutput } from "../helpers/modifiers/calculate-maintenance-output";
import { calculateRainwaterYield } from "../helpers/modifiers/calculate-rainwater-yield";
import { calculateSettlementWaterUse } from "../helpers/modifiers/calculate-settlement-water-use";
import { calculateSolarPower } from "../helpers/modifiers/calculate-solar-power";
import { calculateTreeGrowthSpeed } from "../helpers/modifiers/calculate-tree-growth-speed";
import { calculateWorldMineOutput } from "../helpers/modifiers/calculate-world-mine-output";
import { type ComputingDefinitions , type PlanningDefinitions } from '../planning-state';
import { DataSourceBadge } from "./DataSourceState";

interface Props {
  planningDefinitions: PlanningDefinitions;
  averageSunIntensityPercent: number;
  computingCapacityTflops: number;
  computingConfig?: ComputingConfig;
  electricityGenerationCapacityMw: number;
  recyclingEfficiencyPercent: number;
  maintenanceHistory: GameStateSnapshot["history"]["maintenance"] | null;
  maintenanceProjection: MaintenanceProjection;
  edictLevels: Record<EdictId, EdictLevel>;
  edictSources: Record<EdictId, ValueSource>;
  unityBudget: UnityBudget;
  maintenanceStatueCount: number;
  maintenanceOutputLevel: number;
  solarPowerLevel: number;
  cropYieldLevel: number;
  rainwaterYieldLevel: number;
  settlementWaterUseLevel: number;
  treeGrowthSpeedLevel: number;
  worldMineOutputLevel: number;
  focusBonuses: Readonly<Record<FocusEffectId, number>>;
  populationCapacity?: number;
  spaceStation?: {
    station: SpaceStationLevelData;
    logistics: RocketIiRecurringLogistics;
  };
}

const formatUnity = (value: number | null) => value === null
  ? 'Unavailable'
  : parseFloat(value.toFixed(3)).toLocaleString("en-US");

export const formatSignedPercent = (value: number) => {
  const rounded = parseFloat(value.toFixed(2));

  return rounded > 0 ? `+${rounded}%` : `${rounded}%`;
};
const formatPower = (value: number) => (
  `${parseFloat(value.toFixed(2)).toLocaleString("en-US")} MW`
);

export const formatComputingOverview = (
  definitions: ComputingDefinitions,
  config: ComputingConfig,
  capacityTflops: number,
) => {
  const rackAllocation = getRackAllocation(definitions, config.rackCount, config.dataCenterCount);
  const dataCenterLabel = `${rackAllocation.length} data center${rackAllocation.length === 1 ? "" : "s"}`;
  const rackLabel = rackAllocation.length > 0
    ? `${rackAllocation.join(" + ")} racks`
    : "0 racks";
  const capacity = parseFloat(capacityTflops.toFixed(2)).toLocaleString("en-US");

  return `${dataCenterLabel} · ${rackLabel} · ${capacity} TFLOPS`;
};

export const PopulationCapacityOverview = ({ capacity }: { capacity: number }) => (
  <div>
    <Text color="muted">Population capacity</Text>
    <Text variant="bodyLg" font="mono" weight="semibold">
      {capacity.toLocaleString("en-US")}
    </Text>
  </div>
);

const formatOverviewQuantity = (value: number) => value.toLocaleString("en-US", {
  maximumFractionDigits: 2,
});

export const formatSpaceStationOverview = (
  station: SpaceStationLevelData,
  logistics: RocketIiRecurringLogistics,
) => {
  const stationEffect = `Level ${station.level} · +${formatOverviewQuantity(
    station.researchEfficiencyBonusPercent,
  )}% research efficiency`;
  const payload = `Rocket II ${formatOverviewQuantity(logistics.cargoCapacity)} cargo / launch`;

  if (logistics.launchesPerCycle <= 0) {
    return `${stationEffect} · ${payload} · 0 launches / cycle`;
  }

  return `${stationEffect} · ${payload} · every ${formatInGameDuration(logistics.cyclesPerLaunch)}`;
};

export const SpaceStationPlanOverview = ({
  station,
  logistics,
}: {
  station: SpaceStationLevelData;
  logistics: RocketIiRecurringLogistics;
}) => (
  <div className="sm:col-span-2 lg:col-span-3">
    <Text color="muted">Space Station</Text>
    <Text variant="bodyLg" font="mono" weight="semibold">
      {formatSpaceStationOverview(station, logistics)}
    </Text>
  </div>
);

const maintenanceTiers = [
  ["maintenanceI", "Maintenance I"],
  ["maintenanceII", "Maintenance II"],
  ["maintenanceIII", "Maintenance III"],
] as const;

export const MaintenanceDemandOverview = ({
  history,
  projection,
}: {
  history: GameStateSnapshot["history"]["maintenance"];
  projection: MaintenanceProjection;
}) => (
  <section className="space-y-md">
    <Text as="h3" variant="overline">
      <Tooltip label="Synced consumption plus estimated upkeep for buildings planned to be built or unpaused, at full operation.">
        <span tabIndex={0}>Maintenance demand / month</span>
      </Tooltip>
    </Text>
    <Card.Root>
      <Card.Content>
        <div className="grid gap-md sm:grid-cols-3">
          {maintenanceTiers
            .filter(([id]) => history[id].sampleMonths > 0)
            .map(([id, label]) => {
              const average = history[id];
              const increase = projection.planned?.[id];
              const total = projection.projected?.[id];
              const format = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 2 });

              return (
                <Item.Root key={id} surface="inset" size="small" className="flex-col items-stretch">
                  <Text color="muted">{label}</Text>
                  <dl className="grid grid-cols-[1fr_auto] gap-x-md gap-y-xs">
                    <Text as="dt" variant="caption">Synced</Text>
                    <Text as="dd" variant="caption" color="default" font="mono" numeric>{format(average.averagePerCycle)}</Text>
                    <Text as="dt" variant="caption">Planned increase</Text>
                    <Text as="dd" variant="caption" color="default" font="mono" numeric>{increase == null ? '—' : `+${format(increase)}`}</Text>
                    <Text as="dt" variant="caption" color="default">Projected</Text>
                    <Text as="dd" variant="caption" color="default" font="mono" weight="semibold" numeric>{total == null ? '—' : format(total)}</Text>
                  </dl>
                </Item.Root>
              );
            })}
        </div>
        {projection.planned === null && (
          <Text variant="caption" className="mt-3">Sync the updated Bridge to estimate planned maintenance.</Text>
        )}
      </Card.Content>
    </Card.Root>
  </section>
);

export const EdictCard = ({
  edict,
  source,
  value,
}: {
  edict: EdictDefinition;
  source: ValueSource;
  value: EdictLevel;
}) => {
  const active = edict.levels.find((candidate) => candidate.level === value)
    ?? edict.levels.at(0);

  if (!active) return null;

  const maxLevel = edict.levels.at(-1)?.level ?? 0;
  const unityPerCycle = active.unityProductionPerCycle
    ?? (active.unityCostPerCycle > 0 ? -active.unityCostPerCycle : 0);

  return (
    <Card.Root data-source={source}>
      <Card.Content>
        <Card.Header>
          <Card.Title>{edict.name}</Card.Title>
          <Card.Description>{active.effect}</Card.Description>
          <Card.Action>
            <span className="flex flex-col items-end gap-xs text-right">
              <Text as="span" font="mono" weight="semibold" numeric>
                {value} / {maxLevel}
              </Text>
              {unityPerCycle !== 0 && (
                <Text as="span" variant="caption" font="mono" numeric>
                  Unity {unityPerCycle > 0 ? "+" : ""}{unityPerCycle} / cycle
                </Text>
              )}
            </span>
          </Card.Action>
        </Card.Header>
        <div><DataSourceBadge source={source} /></div>
      </Card.Content>
    </Card.Root>
  );
};

export const ModifiersView: React.FC<Props> = ({
  planningDefinitions,
  averageSunIntensityPercent,
  computingCapacityTflops,
  computingConfig,
  electricityGenerationCapacityMw,
  recyclingEfficiencyPercent,
  maintenanceHistory,
  maintenanceProjection,
  edictLevels,
  edictSources,
  unityBudget,
  maintenanceStatueCount,
  maintenanceOutputLevel,
  solarPowerLevel,
  cropYieldLevel,
  rainwaterYieldLevel,
  settlementWaterUseLevel,
  treeGrowthSpeedLevel,
  worldMineOutputLevel,
  focusBonuses,
  populationCapacity,
  spaceStation,
}) => {
  const edictCatalog = getEdictCatalog(planningDefinitions);
  const foodConsumption = calculateFoodConsumption(planningDefinitions,
    edictLevels.foodSaver,
    edictLevels.plentyOfFood,
    focusBonuses.foodConsumption,
  );
  const maintenanceOutput = calculateMaintenanceOutput(planningDefinitions,
    maintenanceOutputLevel,
    focusBonuses.maintenanceProduction,
  );
  const solarPower = calculateSolarPower(planningDefinitions, solarPowerLevel, normalizeCleanPanelsLevel(edictLevels.cleanPanels), averageSunIntensityPercent);
  const cropFarming = calculateCropFarmingModifiers(planningDefinitions,
    cropYieldLevel,
    normalizeFarmingBoostLevel(edictLevels.farmingBoost),
    focusBonuses.cropYield,
  );
  const waterSaver = getEdict("waterSaver", planningDefinitions).levels.find(
    (level) => level.level === edictLevels.waterSaver,
  );
  const waterDemandReductionPercent = waterSaver?.modeledEffects
    ?.waterDemandReductionPercent ?? 0;
  const waterSaverMultiplier = 1 - waterDemandReductionPercent / 100;
  const rainwaterYield = calculateRainwaterYield(planningDefinitions, rainwaterYieldLevel);
  const settlementWaterUse = calculateSettlementWaterUse(planningDefinitions, settlementWaterUseLevel);
  const effectiveCropWaterDemandPercent = (
    cropFarming.waterDemandMultiplier * waterSaverMultiplier - 1
  ) * 100;
  const effectiveSettlementWaterReductionPercent = (
    1 - settlementWaterUse.multiplier * waterSaverMultiplier
  ) * 100;
  const treeGrowthSpeed = calculateTreeGrowthSpeed(planningDefinitions, treeGrowthSpeedLevel);
  const worldMineOutput = calculateWorldMineOutput(planningDefinitions,
    worldMineOutputLevel,
    focusBonuses.worldMinesEfficiency,
  );
  const maintenanceDemand = calculateMaintenanceDemandReduction(planningDefinitions,
    normalizeMaintenanceReducerLevel(edictLevels.maintenanceReducer),
    maintenanceStatueCount,
  );

  return (
    <div className="space-y-xl">
      <section className="space-y-md">
        <Text as="h3" variant="overline">Factory overview</Text>
        <Card.Root>
          <Card.Content className="grid gap-lg sm:grid-cols-2 lg:grid-cols-3">
            <div><Text color="muted">Electricity generation capacity</Text><Text variant="bodyLg" font="mono" weight="semibold">{formatPower(electricityGenerationCapacityMw)}</Text></div>
            <div><Text color="muted">Average sunlight ({planningWeather.horizonYears}Y)</Text><Text variant="bodyLg" font="mono" weight="semibold">{parseFloat(averageSunIntensityPercent.toFixed(2))}%</Text></div>
            <div><Text color="muted">Recycling efficiency</Text><Text variant="bodyLg" font="mono" weight="semibold">{parseFloat(recyclingEfficiencyPercent.toFixed(2))}%</Text></div>
            {populationCapacity != null && (
              <PopulationCapacityOverview capacity={populationCapacity} />
            )}
            {computingConfig && (
              <div className="sm:col-span-2 lg:col-span-2"><Text color="muted">Computing capacity</Text><Text variant="bodyLg" font="mono" weight="semibold">{formatComputingOverview(planningDefinitions.computing, computingConfig, computingCapacityTflops)}</Text></div>
            )}
            {spaceStation && (
              <SpaceStationPlanOverview
                station={spaceStation.station}
                logistics={spaceStation.logistics}
              />
            )}
          </Card.Content>
        </Card.Root>
      </section>

      {maintenanceHistory && <MaintenanceDemandOverview history={maintenanceHistory} projection={maintenanceProjection} />}

      <section className="space-y-md">
        <Text as="h3" variant="overline">Unity budget</Text>
        <Card.Root>
          <Card.Content>
            <div className="grid gap-lg sm:grid-cols-2 lg:grid-cols-4">
              {([
                ["Generation", unityBudget.generationPerCycle],
                ["Recurring demand", unityBudget.consumptionPerCycle],
                ["Net", unityBudget.netPerCycle],
                ["Storage capacity", unityBudget.storageCapacity],
              ] satisfies [string, number | null][]).map(([label, amount]) => (
                <Item.Root key={label} surface="inset" size="small" className="flex-col items-stretch gap-xs">
                  <div className="flex items-center gap-sm">
                    <Sparkles aria-hidden="true" className="size-3.5 text-muted-foreground" />
                    <Text variant="caption">{label}</Text>
                  </div>
                  <Text variant="title" font="mono" numeric>
                    {formatUnity(amount)}
                  </Text>
                </Item.Root>
              ))}
            </div>

            <div className="grid gap-lg lg:grid-cols-2">
              <div>
                <Text variant="overline" className="mb-2">Generation</Text>
                <dl>
                  {unityBudget.generation.map((item) => (
                    <div key={item.id} className="flex items-baseline justify-between gap-lg py-1.5">
                      <Text as="dt" color="muted">{item.name}</Text>
                      <Text as="dd" font="mono" weight="semibold" numeric>+{formatUnity(item.amount)}</Text>
                    </div>
                  ))}
                </dl>
              </div>
              <div>
                <Text variant="overline" className="mb-2">Recurring demand</Text>
                <dl>
                  {unityBudget.consumption.length > 0 ? unityBudget.consumption.map((item) => (
                    <div key={item.id} className="flex items-baseline justify-between gap-lg py-1.5">
                      <Text as="dt" color="muted">{item.name}</Text>
                      <Text as="dd" font="mono" weight="semibold" numeric>-{formatUnity(item.amount)}</Text>
                    </div>
                  )) : <Text color="muted">None</Text>}
                </dl>
              </div>
            </div>
          </Card.Content>
        </Card.Root>
      </section>

      {(["population", "industrial"] as const).map((category) => (
        <section key={category} className="space-y-md">
          <Text as="h3" variant="overline">
            {category === "population" ? "Population edicts" : "Industrial edicts"}
          </Text>
          <div className="grid gap-lg md:grid-cols-2 xl:grid-cols-3">
            {edictCatalog.filter((edict) => edict.category === category).map((edict) => (
              <EdictCard
                key={edict.id}
                edict={edict}
                source={edictSources[edict.id]}
                value={edictLevels[edict.id]}
              />
            ))}
          </div>
        </section>
      ))}

      <section className="space-y-md">
        <Text as="h3" variant="overline">Calculated bonuses</Text>
        <Card.Root>
          <Card.Content className="grid gap-x-xl gap-y-lg sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["Food consumption vs base", formatSignedPercent(foodConsumption.effectivePercent)],
              ["Recycling efficiency", `${parseFloat(recyclingEfficiencyPercent.toFixed(2))}%`],
              ["Maintenance output", `+${maintenanceOutput.bonusPercent}%`],
              ["Solar power", `+${solarPower.bonusPercent}%`],
              ["Crop yield", `+${cropFarming.yieldBonusPercent}%`],
              ["Crop water demand", formatSignedPercent(
                parseFloat(effectiveCropWaterDemandPercent.toFixed(2)),
              )],
              ["Settlement Water and Waste Water", formatSignedPercent(
                -effectiveSettlementWaterReductionPercent,
              )],
              ["Rainwater yield", `+${rainwaterYield.bonusPercent}%`],
              ["Tree growth speed", `+${treeGrowthSpeed.bonusPercent}%`],
              ["World mine bonus output", `+${worldMineOutput.bonusPercent}%`],
              ["Goods & services consumption", formatSignedPercent(
                focusBonuses.settlementConsumption,
              )],
              ["Settlement Unity", `+${focusBonuses.unityProduction}%`],
              ["Contracts profitability", `+${focusBonuses.contractsProfitability}%`],
              ["Contracts Unity cost", formatSignedPercent(
                focusBonuses.contractsUnityCost,
              )],
              ["Maintenance demand", `-${maintenanceDemand.totalReductionPercent}% (informational)`],
            ].map(([label, value]) => (
              <div key={label} className="space-y-xs">
                <Text variant="label">{label}</Text>
                <Text variant="heading" font="mono">{value}</Text>
              </div>
            ))}
          </Card.Content>
        </Card.Root>
      </section>

    </div>
  );
};
