import { type BuildingDefinition } from '../building-state'
import { syncedBuildingPrototypeIds } from '../helpers/area-building-sync/area-building-sync'
import { solarPanels } from './solar'
import { staticInfrastructureItems } from './static-infrastructure'

export interface BuildingData {
  prototypeId?: string;
  workers: number;
  electricityKw: number;
  /** Omit automatic pause advice for this building. */
  suppressPauseAttention?: boolean;
  /** Full-load computing demand. Capacity providers leave this at zero. */
  computingTflops?: number;
  /** Recurring Unity demand while the building is operating. */
  unityPerCycle?: number;
  maintenance?: BuildingDefinition['maintenance'];
}

const syntheticBuildings: Record<string, BuildingData> = {
  Vehicles: { workers: 1, electricityKw: 0 },
  'Terrain Dump': { workers: 0, electricityKw: 0 },
  'Eligible Storage': { workers: 0, electricityKw: 0 },
}

/** Calculator templates use fixed labels even when the game translates prototype names. */
export const buildingPrototypeAliases: Readonly<Record<string, string>> = {
  ...Object.fromEntries(
    staticInfrastructureItems
      .filter(item => item.id !== 'vehicles')
      .map(item => [item.building, syncedBuildingPrototypeIds[item.id]]),
  ),
  [solarPanels.standard.building]: syncedBuildingPrototypeIds.solarPanel,
  [solarPanels.mono.building]: syncedBuildingPrototypeIds.solarPanelMono,
  'Seawater Pump': 'OceanWaterPumpT1',
  'Seawater Pump (Tall)': 'OceanWaterPumpLarge',
  'Groundwater Pump': 'LandWaterPump',
  'Research Lab IV': 'ResearchLab5',
  'Basic Rack': 'BasicServerRack',
  'Data Center': 'DataCenter',
  'Water Chiller': 'WaterChiller',
  'Power Generator II': 'PowerGeneratorT2',
  'Rubber Maker I': 'VacuumDistillationTower',
  'Clinic I': 'Hospital',
  'Food Market': 'SettlementFoodModule',
  'Food Market II': 'SettlementFoodModuleT2',
  Transformer: 'SettlementPowerModule',
  'Water Facility': 'SettlementWaterModule',
  'Household Goods Module': 'SettlementHouseholdGoodsModule',
  'Waste Collection': 'SettlementLandfillModule',
  'Recyclables Collection': 'SettlementRecyclablesModule',
  'Biomass Collection': 'SettlementBiomassModule',
  'Internet Module': 'SettlementComputingModule',
  Farm: 'FarmT1',
  'Irrigated Farm': 'FarmT2',
  Greenhouse: 'FarmT3',
  'Greenhouse II': 'FarmT4',
}
const normalize = (name: string) => name.trim().toLocaleLowerCase('en-US')
const quietBuildings = new Set([
  'Super-Pressure Turbine', 'High-Pressure Turbine II', 'Low-Pressure Turbine II',
  'Power Generator II', 'Liquid Dump', 'Smoke stack (large)', 'Cooling Tower (Large)',
  'Solar Panel', 'Solar Panel (Mono)',
].map(normalize))
const catalogCache = new WeakMap<readonly BuildingDefinition[], {
  byId: Map<string, BuildingDefinition>
  byName: Map<string, BuildingDefinition | undefined>
}>()

const getCatalog = (definitions: readonly BuildingDefinition[]) => {
  const cached = catalogCache.get(definitions)

  if (cached) return cached
  const byId = new Map(definitions.map(definition => [definition.id, definition]))
  const byName = new Map<string, BuildingDefinition | undefined>()

  for (const definition of definitions) {
    const name = normalize(definition.name)

    byName.set(name, byName.has(name) ? undefined : definition)
  }
  const catalog = { byId, byName }

  catalogCache.set(definitions, catalog)
  return catalog
}

export const getBuildingData = (
  name: string,
  definitions?: readonly BuildingDefinition[],
  prototypeId?: string,
): BuildingData | undefined => {
  const synthetic = syntheticBuildings[name]

  if (synthetic) return synthetic
  if (!definitions) return undefined
  const catalog = getCatalog(definitions)
  const id = prototypeId ?? buildingPrototypeAliases[name]
  const definition = id ? catalog.byId.get(id) : catalog.byName.get(normalize(name))

  return definition ? { ...definition, prototypeId: definition.id, suppressPauseAttention: quietBuildings.has(normalize(name)) } : undefined
}

export const getRecipeBuildingData = (recipe: { building: string; buildingData?: BuildingData }) => (
  recipe.buildingData ?? getBuildingData(recipe.building)
)
