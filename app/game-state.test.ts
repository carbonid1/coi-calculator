import { describe, expect, it } from 'vitest'

import { defaultEdictLevels, edictCatalog } from './db/edicts'
import { mapFocusValues } from './db/offices'
import {
  CURRENT_GAME_STATE_SCHEMA_VERSION,
  describeGameStateSnapshotRejection,
  isGameStateSnapshot,
  normalizeGameStateSnapshot,
} from './game-state'
import { testBuildingDefinitions } from './test-fixtures/building-requirements'
import { defaultInfiniteResearchLevels } from './test-fixtures/historical-planning'
import { testProducts } from './test-fixtures/products'
import {
  testChickenFarmDefinition,
  testCropFarming,
  testGroundwater,
  testNativeAreaEntities,
  testOfficeFocusDefinitions,
  testPlanningDefinitions,
  testRocketIiDefinition,
  testSpaceStationLevels,
} from './test-fixtures/recorded-game-data'
import { emptySettlement, testWeather } from './test-fixtures/synced-island-settings'

const emptyHistory = { averagePerCycle: 0, sampleMonths: 0 }
const edicts = Object.fromEntries(edictCatalog.map(edict => {
  const level = defaultEdictLevels[edict.id]

  return [edict.id, { activeLevel: level, enabledLevel: level, inactiveReason: null }]
}))

const currentSnapshot = {
  world: { mines: [], routes: [], unassignedShipIds: [], unassignedWorkers: 0 },
  storages: [],
  schemaVersion: CURRENT_GAME_STATE_SCHEMA_VERSION,
  chickenFarmDefinition: testChickenFarmDefinition,
  rocketIiDefinition: testRocketIiDefinition,
  spaceStationLevels: testSpaceStationLevels,
  cropFarming: testCropFarming,
  officeFocusDefinitions: testOfficeFocusDefinitions,
  planningDefinitions: testPlanningDefinitions,
  buildingDefinitions: testBuildingDefinitions,
  recycling: { efficiencyPercent: 20, scrapPerRecyclable: 2, products: [] },
  gameVersion: '0.8.8',
  gameId: '123',
  sessionId: '456',
  settlement: emptySettlement,
  weather: testWeather,
  saveId: 'Test Island',
  exportedAtUtc: '2026-09-04T00:00:00.000Z',
  spaceStation: { currentLevel: 0, highestLevelAchieved: 0 },
  logisticsZones: [],
  chickenFarms: [],
  cropFarms: [],
  machines: [],
  groundwater: { ...testGroundwater, aquifers: [] },
  contracts: { established: [], routes: [] },
  productionEntities: [],
  areaEntities: [],
  mineTowers: [],
  vehicles: { workersAssigned: 0 },
  research: defaultInfiniteResearchLevels,
  focus: mapFocusValues(() => ({ targetStep: 0, activeStep: 0 })),
  edicts,
  reserves: { fuelGas: 0, gold: 0, sulfur: 0, rock: 0, dirt: 0 },
  history: {
    windowMonths: 120,
    maintenance: {
      maintenanceI: emptyHistory,
      maintenanceII: emptyHistory,
      maintenanceIII: emptyHistory,
    },
    hydrogenFuel: {
      total: emptyHistory,
      byUse: {
        vehicles: emptyHistory,
        cargoShips: emptyHistory,
        battleShip: emptyHistory,
        powerGenerators: emptyHistory,
        trains: emptyHistory,
      },
    },
    electricityGeneration: { byType: [] },
  },
}

describe('game-state snapshot validation', () => {
  it('requires a complete calendar-aligned native weather forecast', () => {
    expect(normalizeGameStateSnapshot(currentSnapshot)).not.toBeNull()
    for (const weather of [undefined, {}, { ...testWeather, periods: [] },
      { ...testWeather, periods: testWeather.periods.slice(1) },
      { ...testWeather, startDate: { ...testWeather.startDate, day: 31 } },
      { ...testWeather, periods: [{ ...testWeather.periods[0], days: 15 }, ...testWeather.periods.slice(1)] },
      { ...testWeather, periods: testWeather.periods.map(period => ({ ...period, rainIntensityPercent: Number.NaN })) },
    ]) expect(normalizeGameStateSnapshot({ ...currentSnapshot, weather })).toBeNull()
  })
  it('requires a unique complete aquifer inventory and rejects inconsistent pump references', () => {
    const source = { id: '10:20', position: { x: 10, y: 20 }, quantity: 100, capacity: 1000,
      configuredCapacity: 1000, radius: 60, emergencyQuantity: 0 }

    for (const aquifers of [undefined, [source, source], [{ ...source, radius: 0 }],
      [{ ...source, emergencyQuantity: -1 }], [{ ...source, quantity: 1001 }],
    ]) expect(normalizeGameStateSnapshot({ ...currentSnapshot, groundwater: { ...currentSnapshot.groundwater, aquifers } })).toBeNull()
    expect(normalizeGameStateSnapshot({ ...currentSnapshot,
      groundwater: { ...currentSnapshot.groundwater, aquifers: [source] },
    })?.groundwater.aquifers).toEqual([source])
  })
  it('requires complete native crop and fertilizer definitions', () => {
    const first = testCropFarming.crops[0]

    if (!first) throw new Error('Recorded crops are missing')
    for (const data of [undefined, null, {},
      { ...testCropFarming, crops: testCropFarming.crops.slice(1) },
      { ...testCropFarming, fertilizers: [] },
      { ...testCropFarming, crops: [...testCropFarming.crops, first] },
      ...[{ growthMonths: 0 }, { waterPerDay: Number.NaN }, { quantityPerHarvest: -1 },
        { survivesWithoutWaterMonths: -1 }, { productId: 'unknown', productName: 'unknown' }]
        .map(change => ({ ...testCropFarming, crops: [{ ...first, ...change }, ...testCropFarming.crops.slice(1)] })),
      { ...testCropFarming, fertilizers: testCropFarming.fertilizers.map(fertilizer => ({ ...fertilizer, fertilityPercentPerUnit: 0 })) },
    ]) expect(normalizeGameStateSnapshot({ ...currentSnapshot, cropFarming: data })).toBeNull()
  })
  it('requires ordered native station tiers and rejects incomplete or unsupported values', () => {
    const first = testSpaceStationLevels[0]

    if (!first) throw new Error('Recorded station tiers are missing')
    for (const levels of [undefined, null, [], [first, first],
      [{ ...first, crew: -1 }], [{ ...first, level: 2 }],
      [{ ...first, unityPerCycle: Number.NaN }],
      [{ ...first, maintenance: { ...first.maintenance, quantity: -1 } }],
      [{ ...first, researchSupplies: { productId: 'unknown', name: 'unknown', quantity: 1 } }],
    ]) {
      expect(normalizeGameStateSnapshot({ ...currentSnapshot, spaceStationLevels: levels })).toBeNull()
    }
    expect(normalizeGameStateSnapshot({ ...currentSnapshot,
      spaceStation: { currentLevel: testSpaceStationLevels.length + 1, highestLevelAchieved: testSpaceStationLevels.length + 1 },
    })).toBeNull()
    expect(normalizeGameStateSnapshot({ ...currentSnapshot,
      spaceStation: { ...currentSnapshot.spaceStation, crewDisabled: 'true' },
    })).toBeNull()
    expect(normalizeGameStateSnapshot({ ...currentSnapshot,
      spaceStation: { ...currentSnapshot.spaceStation, crewDisabled: true },
    })?.spaceStation.crewDisabled).toBe(true)
  })
  it('requires complete, supported Rocket II data from the compatible Bridge', () => {
    for (const definition of [undefined, null, {},
      { ...testRocketIiDefinition, cargoCapacity: 0 },
      { ...testRocketIiDefinition, crewCapacity: 1.5 },
      { ...testRocketIiDefinition, buildCycles: 0 },
      { ...testRocketIiDefinition, crewRotationCycles: Number.NaN },
      { ...testRocketIiDefinition, compositePanelOutput: 0 },
      { ...testRocketIiDefinition, launchInputs: [] },
      { ...testRocketIiDefinition, buildInputs: [{ productId: 'unknown', name: 'unknown', quantity: 10 }] },
      { ...testRocketIiDefinition, buildInputs: [{ productId: 'Product_Steel', name: 'Steel', quantity: -10 }] },
      { ...testRocketIiDefinition, launchInputs: [...testRocketIiDefinition.launchInputs, testRocketIiDefinition.launchInputs[0]] },
    ]) {
      expect(normalizeGameStateSnapshot({ ...currentSnapshot, rocketIiDefinition: definition })).toBeNull()
    }
  })
  it('requires valid chicken farm data from the compatible Bridge', () => {
    for (const definition of [undefined, null, {},
      { ...testChickenFarmDefinition, capacity: 0 },
      { ...testChickenFarmDefinition, countStep: -1 },
      { ...testChickenFarmDefinition, feedPerChicken: Number.NaN },
      { ...testChickenFarmDefinition, eggsPerChicken: -1 },
    ]) {
      expect(normalizeGameStateSnapshot({ ...currentSnapshot, chickenFarmDefinition: definition })).toBeNull()
    }
  })
  it('preserves native products from the same game session', () => {
    const snapshot = { ...currentSnapshot, products: testProducts }

    expect(normalizeGameStateSnapshot(snapshot)).toEqual(snapshot)
  })

  it('rejects native products from another game or session', () => {
    expect(normalizeGameStateSnapshot({
      ...currentSnapshot, products: { ...testProducts, gameId: '999' },
    })).toBeNull()
    expect(normalizeGameStateSnapshot({
      ...currentSnapshot, products: { ...testProducts, sessionId: '999' },
    })).toBeNull()
  })

  it('accepts and normalizes the current exporter schema', () => {
    expect(isGameStateSnapshot(currentSnapshot)).toBe(true)
    expect(normalizeGameStateSnapshot(currentSnapshot)).toEqual(currentSnapshot)
  })

  it('rejects malformed building requirements instead of calculating partial totals', () => {
    const buildingDefinitions = testBuildingDefinitions.map((building, index) =>
      index === 0 ? { ...building, workers: -1 } : building,
    )

    expect(normalizeGameStateSnapshot({ ...currentSnapshot, buildingDefinitions })).toBeNull()
  })

  it('rejects unresolved planning products and still accepts supported aliases', () => {
    const { computing, statue } = testPlanningDefinitions
    const productId = 'Product_UnknownModded'
    const unknown = { productId, quantity: 1 }

    for (const change of [
      { computing: { ...computing, coolantInProductId: productId } },
      { computing: { ...computing, coolantOutProductId: productId } },
      { computing: { ...computing, chillerInputs: [...computing.chillerInputs, unknown] } },
      { computing: { ...computing, chillerOutputs: [...computing.chillerOutputs, unknown] } },
      { statue: { ...statue, fuelProductId: productId } },
    ]) {
      const planningDefinitions = { ...testPlanningDefinitions, ...change }

      expect(normalizeGameStateSnapshot({ ...currentSnapshot, planningDefinitions })).toBeNull()
    }
    const snapshot = structuredClone(currentSnapshot)

    snapshot.planningDefinitions.computing.coolantInProductId = 'Product_SteamHi'
    expect(normalizeGameStateSnapshot(snapshot)).not.toBeNull()
  })

  it('rejects every non-current exporter schema', () => {
    expect(isGameStateSnapshot({ ...currentSnapshot, schemaVersion: 39 })).toBe(false)
    expect(isGameStateSnapshot({ ...currentSnapshot, schemaVersion: 41 })).toBe(false)
    expect(isGameStateSnapshot({ ...currentSnapshot, schemaVersion: 42 })).toBe(false)
    expect(isGameStateSnapshot({ ...currentSnapshot, schemaVersion: 43 })).toBe(false)
    expect(isGameStateSnapshot({ ...currentSnapshot, schemaVersion: 47 })).toBe(false)
    expect(isGameStateSnapshot({ ...currentSnapshot, schemaVersion: CURRENT_GAME_STATE_SCHEMA_VERSION + 1 })).toBe(false)
  })

  it.each(['0.8.7', '0.8.9', '', null])('rejects an incompatible game version: %s', gameVersion => {
    expect(isGameStateSnapshot({ ...currentSnapshot, gameVersion })).toBe(false)
  })

  it('requires game and session identities and accepts current-game hotfixes', () => {
    expect(isGameStateSnapshot({ ...currentSnapshot, gameVersion: '0.8.8a' })).toBe(true)
    expect(isGameStateSnapshot({ ...currentSnapshot, gameId: '' })).toBe(false)
    expect(isGameStateSnapshot({ ...currentSnapshot, sessionId: null })).toBe(false)
  })

  it.each([
    'settlement',
    'weather',
    'saveId',
    'spaceStation',
    'logisticsZones',
    'chickenFarms',
    'cropFarms',
    'machines',
    'groundwater',
    'contracts',
    'productionEntities',
    'areaEntities',
    'mineTowers',
    'vehicles',
    'research',
    'edicts',
    'focus',
    'world',
    'storages',
    'history',
    'buildingDefinitions',
  ])('rejects a snapshot without %s', field => {
    expect(isGameStateSnapshot({ ...currentSnapshot, [field]: undefined })).toBe(false)
  })

  it('requires valid Space Station state', () => {
    expect(isGameStateSnapshot({
      ...currentSnapshot,
      spaceStation: { currentLevel: 2, highestLevelAchieved: 1 },
    })).toBe(false)
  })

  it('requires unique valid chicken farm entities', () => {
    const entity = {
      entityId: 1,
      prototypeId: 'ChickenFarm',
      running: true,
      slaughtering: true,
      chickens: 500,
      zones: [],
    }
    const snapshot = {
      ...currentSnapshot,
      chickenFarms: [entity],
    }

    expect(isGameStateSnapshot(snapshot)).toBe(true)
    expect(isGameStateSnapshot({
      ...snapshot,
      chickenFarms: [entity, entity],
    })).toBe(false)
    expect(isGameStateSnapshot({
      ...snapshot,
      chickenFarms: [{ ...entity, chickens: -1 }],
    })).toBe(false)
  })

  it('requires unique valid crop farm entities', () => {
    const farm = {
      prototypeId: 'FarmT4',
      running: true,
      fertilityTargetPercent: 100,
      fertilizerProductId: 'Product_Fertilizer2',
      schedule: ['Crop_Potato', null, 'Crop_Corn', null],
    }
    const snapshot = {
      ...currentSnapshot,
      cropFarms: [{ ...farm, entityId: 2, zones: [] }],
    }

    expect(isGameStateSnapshot(snapshot)).toBe(true)
    expect(isGameStateSnapshot({
      ...snapshot,
      cropFarms: [{
        ...snapshot.cropFarms[0],
        fertilizerProductId: 'Product_Diesel',
      }],
    })).toBe(false)
  })

  it('requires unique machines with valid and consistent aquifers', () => {
    const aquifer = {
      id: '10:20',
      position: { x: 10, y: 20 },
      quantity: 10_000,
      capacity: 20_000,
      configuredCapacity: 20_000,
    }
    const machine = {
      entityId: 3,
      kind: 'groundwater-pump',
      prototypeId: 'AirSeparator',
      running: true,
      customTitle: null,
      tile: { x: 1, y: 2 },
      zones: [],
      aquifer,
    }

    const groundwater = { ...currentSnapshot.groundwater, aquifers: [{ ...aquifer, radius: 60, emergencyQuantity: 0 }] }

    expect(isGameStateSnapshot({ ...currentSnapshot, groundwater, machines: [machine] })).toBe(true)
    expect(isGameStateSnapshot({ ...currentSnapshot, machines: [machine] })).toBe(false)
    expect(isGameStateSnapshot({ ...currentSnapshot, machines: [machine, machine] })).toBe(false)
    expect(isGameStateSnapshot({
      ...currentSnapshot,
      machines: [machine, { ...machine, entityId: 4, aquifer: { ...aquifer, quantity: 1 } }],
    })).toBe(false)
  })

  it('requires production identity and prototype-specific configuration', () => {
    const reactor = {
      entityId: 5,
      prototypeId: 'FastBreederReactor',
      running: true,
      recipeIds: ['NuclearReactorT2'],
      zones: [],
      nuclearReactor: { enrichmentStep: 1, targetPowerPercent: 100 },
      dataCenterRacks: null,
      trainStation: null,
    }

    const accepts = (...productionEntities: unknown[]) =>
      isGameStateSnapshot({ ...currentSnapshot, productionEntities })

    expect(accepts(reactor)).toBe(true)
    expect(accepts(reactor, reactor)).toBe(false)
    expect(accepts({ ...reactor, nuclearReactor: null })).toBe(false)
    expect(accepts({ ...reactor, prototypeId: 'SiliconReactor' })).toBe(false)

    const ordinary = { ...reactor, prototypeId: 'NuclearReactor' }
    const invalidPower = { enrichmentStep: 0, targetPowerPercent: 401 }

    expect(accepts(ordinary)).toBe(true)
    expect(accepts({ ...ordinary, prototypeId: 'NuclearReactorT2' })).toBe(true)
    expect(accepts({ ...ordinary, nuclearReactor: null })).toBe(true)
    expect(accepts({ ...ordinary, nuclearReactor: undefined })).toBe(false)
    expect(accepts({ ...ordinary, nuclearReactor: invalidPower })).toBe(false)
  })

  it.each(['areaEntities', 'productionEntities'])(
    'accepts station settings only on freight modules in %s',
    list => {
      const station = testNativeAreaEntities.find(entity => entity.trainStation)

      if (!station) throw new Error('Recorded factory has no configured station')
      const { entityId, running, zones } = station
      const production = {
        entityId,
        running,
        zones,
        recipeIds: [],
        nuclearReactor: null,
        dataCenterRacks: null,
      }
      const entity = list === 'areaEntities' ? station : production
      const accepts = (prototypeId: string, trainStation: unknown) =>
        isGameStateSnapshot({
          ...currentSnapshot,
          [list]: [{ ...entity, prototypeId, trainStation }],
        })
      const empty = { isForLoading: false, selectedProduct: null }

      for (const type of ['Loose', 'Unit', 'Fluid', 'Molten', 'Shielded', 'Shielded_ELEC']) {
        expect(accepts(`TrainStation${type}`, empty), type).toBe(true)
      }
      for (const type of ['FuelNuclear', 'Empty', 'Root_ELEC']) {
        expect(accepts(`TrainStation${type}`, empty), type).toBe(false)
      }
      expect(accepts('TrainStationLoose', null)).toBe(true)
      expect(accepts('TrainStationLoose', undefined)).toBe(false)
      expect(accepts('TrainStationLoose', { ...empty, selectedProduct: {} })).toBe(false)
    },
  )

  it('requires compact area recipes and prototype-specific area configuration', () => {
    const recipe = {
      id: 'AirSeparation',
      name: 'Air Separation',
      durationSeconds: 10,
      electricityMultiplier: 1,
      assigned: true,
      inputs: [],
      outputs: [{ productId: 'Product_Oxygen', name: 'Oxygen', quantity: 1 }],
    }
    const entity = {
      entityId: 6,
      prototypeId: 'AirSeparator',
      prototypeName: 'Air Separator',
      constructionState: 'Constructed',
      constructed: true,
      running: true,
      tile: { x: 1, y: 2 },
      zones: [],
      availableRecipeCount: 1,
      recipes: [recipe],
      oreSorter: null,
      trainStation: null,
      forestry: null,
      office: null,
    }

    expect(isGameStateSnapshot({ ...currentSnapshot, areaEntities: [entity] })).toBe(true)
    expect(isGameStateSnapshot({
      ...currentSnapshot,
      areaEntities: [{ ...entity, availableRecipeCount: undefined }],
    })).toBe(false)
    expect(isGameStateSnapshot({
      ...currentSnapshot,
      areaEntities: [{ ...entity, recipes: [{ ...recipe, durationSeconds: 0 }] }],
    })).toBe(false)
    for (const electricityMultiplier of [undefined, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(isGameStateSnapshot({
        ...currentSnapshot,
        areaEntities: [{ ...entity, recipes: [{ ...recipe, electricityMultiplier }] }],
      })).toBe(false)
    }
  })

  it('requires a valid forestry configuration', () => {
    const baseEntity = {
      entityId: 7,
      prototypeId: 'ForestryTower',
      prototypeName: 'Forestry Tower',
      constructionState: 'Constructed',
      constructed: true,
      running: true,
      tile: { x: 1, y: 2 },
      zones: [],
      availableRecipeCount: 0,
      recipes: [],
      oreSorter: null,
      trainStation: null,
      office: null,
      forestry: {
        treeCount: 100,
        cuttingEnabled: true,
        targetHarvestPercent: 100,
        harvestsPerCycle: 1,
        harvestDurationMonths: 100,
        outputs: [{ productId: 'Product_Air', name: 'Air', quantityPerCycle: 1 }],
      },
    }

    expect(isGameStateSnapshot({ ...currentSnapshot, areaEntities: [baseEntity] })).toBe(true)
    expect(isGameStateSnapshot({
      ...currentSnapshot,
      areaEntities: [{ ...baseEntity, forestry: null }],
    })).toBe(false)
  })

  it('requires supplies and building definitions for active and unbuilt Office tiers', () => {
    const office = testNativeAreaEntities.find(
      entity => entity.prototypeId === 'OfficeBuildingT3' && entity.running,
    )

    if (!office) throw new Error('Recorded factory has no active Office III')
    const snapshot = { ...currentSnapshot, areaEntities: [office] }
    const definitions = testOfficeFocusDefinitions
    const offices = definitions.offices.map(tier =>
      tier.prototypeId === office.prototypeId
        ? { ...tier, suppliesProductId: 'Product_UnknownModded' }
        : tier,
    )
    const officeFocusDefinitions = { ...definitions, offices }

    expect(normalizeGameStateSnapshot({ ...snapshot, officeFocusDefinitions })).toBeNull()
    for (const { prototypeId } of definitions.offices) {
      const buildingDefinitions = testBuildingDefinitions.filter(entry => entry.id !== prototypeId)

      expect(normalizeGameStateSnapshot({ ...snapshot, buildingDefinitions })).toBeNull()
    }
    expect(normalizeGameStateSnapshot(snapshot)).not.toBeNull()
  })

  it('requires unique contract ownership', () => {
    const contract = {
      gameId: 'Contract_Test',
      exportedProduct: { productId: 'Product_Air', name: 'Air' },
      exportedQuantity: 1,
      importedProduct: { productId: 'Product_Oxygen', name: 'Oxygen' },
      importedQuantity: 1,
      unityPerCycle: 0,
      unityPer100Imported: 0,
      unityToEstablish: 0,
      minimumReputation: 0,
    }
    const route = {
      depotEntityId: 8,
      depotPrototypeId: 'AirSeparator',
      depotPrototypeName: 'Air Separator',
      depotCustomTitle: null,
      running: true,
      slotCount: 0,
      contractGameId: contract.gameId,
      zones: [],
      modules: [],
      ship: null,
      operation: { dockBlocked: false, modules: [], ship: null },
    }

    expect(isGameStateSnapshot({
      ...currentSnapshot,
      contracts: { established: [contract], routes: [route] },
    })).toBe(true)
    expect(isGameStateSnapshot({
      ...currentSnapshot,
      contracts: { established: [contract], routes: [route, route] },
    })).toBe(false)
  })

  it('accepts an enabled edict whose effect is currently inactive', () => {
    const normalized = normalizeGameStateSnapshot({
      ...currentSnapshot,
      edicts: {
        ...edicts,
        maintenanceReducer: {
          enabledLevel: 3,
          activeLevel: 0,
          inactiveReason: 'Not enough Unity',
        },
      },
    })

    expect(normalized?.edicts.maintenanceReducer).toEqual({
      enabledLevel: 3,
      activeLevel: 0,
      inactiveReason: 'Not enough Unity',
    })
  })

  it('rejects impossible research, edict, reserve, and worker values', () => {
    expect(isGameStateSnapshot({
      ...currentSnapshot,
      research: { ...currentSnapshot.research, solarPower: 201 },
    })).toBe(false)
    expect(isGameStateSnapshot({
      ...currentSnapshot,
      edicts: {
        ...edicts,
        farmingBoost: { enabledLevel: 1, activeLevel: 4, inactiveReason: null },
      },
    })).toBe(false)
    expect(isGameStateSnapshot({
      ...currentSnapshot,
      storages: [{ entityId: 1, product: { productId: 'Product_Sulfur', name: 'Sulfur' }, quantity: -1, capacity: 100, trainLinked: false, hasAssignedInputs: false }],
    })).toBe(false)
    expect(isGameStateSnapshot({
      ...currentSnapshot,
      vehicles: { workersAssigned: 2.5 },
    })).toBe(false)
  })

  it('rejects invalid or duplicate history series', () => {
    expect(isGameStateSnapshot({
      ...currentSnapshot,
      history: {
        ...currentSnapshot.history,
        maintenance: {
          ...currentSnapshot.history.maintenance,
          maintenanceII: { averagePerCycle: -1, sampleMonths: 120 },
        },
      },
    })).toBe(false)

    const generation = {
      prototypeId: 'PowerGeneratorT2',
      name: 'Power Generator II',
      averageMw: 10,
      sampleMonths: 120,
    }

    expect(isGameStateSnapshot({
      ...currentSnapshot,
      history: {
        ...currentSnapshot.history,
        electricityGeneration: { byType: [generation, generation] },
      },
    })).toBe(false)
  })

  it('names why a Bridge reply is rejected', () => {
    const current = { schemaVersion: CURRENT_GAME_STATE_SCHEMA_VERSION, gameVersion: '0.8.8' }

    expect(describeGameStateSnapshotRejection({ ...current, schemaVersion: CURRENT_GAME_STATE_SCHEMA_VERSION - 1 })).toBe('bridge-outdated')
    expect(describeGameStateSnapshotRejection({ ...current, schemaVersion: CURRENT_GAME_STATE_SCHEMA_VERSION + 1 })).toBe('calculator-outdated')
    expect(describeGameStateSnapshotRejection({ ...current, gameVersion: '0.8.9' })).toBe('game-version')
    expect(describeGameStateSnapshotRejection(current)).toBe('invalid')
    for (const value of [null, 'text', [], {}, { schemaVersion: '56' }]) {
      expect(describeGameStateSnapshotRejection(value)).toBe('invalid')
    }
  })
})
