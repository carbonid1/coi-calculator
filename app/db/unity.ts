import { type BuildingDefinition } from '../building-state'
import { type ProductionLine } from '../helpers/calculate/calculate'
import { type PlanningDefinitions } from '../planning-state'
import { type EdictId, type EdictLevel, getEdictCatalog } from './edicts'
import { type HousingType } from './housing'


export interface UnityBreakdownItem {
  id: string
  name: string
  amount: number
}

export interface UnityBudget {
  generationPerCycle: number | null
  consumptionPerCycle: number
  netPerCycle: number | null
  storageCapacity: number
  generation: UnityBreakdownItem[]
  consumption: UnityBreakdownItem[]
}

interface ContractUnityInput {
  id: string
  name: string
  importedPerCycle: number
  fixedUnityPerCycle: number
  unityPer100Imported: number
}

export const getResearchLabUnity = (
  lines: readonly ProductionLine[],
  definitions: readonly BuildingDefinition[],
): UnityBreakdownItem[] => {
  const poolsByTier = new Map<string, Map<string, number>>()

  for (const line of lines) {
    const id = line.recipe.gameBuildingId

    if (!id?.startsWith('ResearchLab')) continue
    const active = line.capacityPoolActiveBuildings ?? line.activeBuildings

    if (active <= 0) continue
    const pools = poolsByTier.get(id) ?? new Map<string, number>()
    const key = line.capacityPoolId ?? `${line.moduleId}:${line.recipe.id}`

    pools.set(key, Math.max(pools.get(key) ?? 0, active))
    poolsByTier.set(id, pools)
  }

  return definitions.flatMap(({ id, name, unityPerCycle }) => {
    const pools = poolsByTier.get(id)

    if (!pools) return []
    const active = [...pools.values()].reduce((total, count) => total + count, 0)

    return [{ id, name, amount: active * unityPerCycle }]
  })
}

/** Observed settlement income with the current plan's recurring costs. */
export const calculateUnityBudget = ({
  definitions,
  housing,
  housingCount,
  additionalHousing = [],
  unityCapacityMultiplier,
  settlementUnity,
  edictLevels,
  contracts,
  contractsUnityCostPercent = 0,
  buildingConsumption = [],
  buildingGeneration = [],
}: {
  definitions: PlanningDefinitions
  housing: HousingType
  housingCount: number
  additionalHousing?: { housing: HousingType; housingCount: number }[]
  unityCapacityMultiplier: number
  settlementUnity: readonly UnityBreakdownItem[] | null
  edictLevels: Record<EdictId, EdictLevel>
  contracts: ContractUnityInput[]
  contractsUnityCostPercent?: number
  buildingConsumption?: UnityBreakdownItem[]
  buildingGeneration?: UnityBreakdownItem[]
}): UnityBudget => {
  const edictCatalog = getEdictCatalog(definitions)
  const edictGeneration = edictCatalog.reduce((total, edict) => {
    const active = edict.levels.find(candidate => candidate.level === edictLevels[edict.id])

    return total + (active?.unityProductionPerCycle ?? 0)
  }, 0)
  const edictConsumption = edictCatalog.reduce((total, edict) => {
    const active = edict.levels.find(candidate => candidate.level === edictLevels[edict.id])

    return total + (active?.unityCostPerCycle ?? 0)
  }, 0)
  // Synced amounts already include housing tiers, coverage, variety and modifiers.
  const generation = [
    ...(settlementUnity ?? []).filter(item => item.amount > 0),
    ...(edictGeneration > 0
      ? [{ id: 'production-edicts', name: 'Edicts', amount: edictGeneration }]
      : []),
    ...buildingGeneration.filter(item => item.amount > 0),
  ]
  const consumption = [
    ...(settlementUnity ?? []).filter(item => item.amount < 0)
      .map(item => ({ ...item, amount: -item.amount })),
    ...(edictConsumption > 0
      ? [{ id: 'edicts', name: 'Edicts', amount: edictConsumption }]
      : []),
    ...contracts.map(contract => ({
      id: `contract-${contract.id}`,
      name: contract.name,
      amount: (contract.fixedUnityPerCycle + contract.unityPer100Imported * contract.importedPerCycle / 100)
        * (1 + Math.min(0, contractsUnityCostPercent) / 100),
    })).filter(item => item.amount > 0),
    ...buildingConsumption.filter(item => item.amount > 0),
  ]
  const generationPerCycle = settlementUnity === null
    ? null
    : generation.reduce((total, item) => total + item.amount, 0)
  const consumptionPerCycle = consumption.reduce((total, item) => total + item.amount, 0)
  const housingGroups = [{ housing, housingCount }, ...additionalHousing]

  return {
    generationPerCycle,
    consumptionPerCycle,
    netPerCycle: generationPerCycle === null ? null : generationPerCycle - consumptionPerCycle,
    storageCapacity: (definitions.unityBaseCapacity + housingGroups.reduce((total, group) => (
      total + group.housing.unityStorage * Math.max(0, Math.trunc(group.housingCount))
    ), 0)) * unityCapacityMultiplier,
    generation,
    consumption,
  }
}
