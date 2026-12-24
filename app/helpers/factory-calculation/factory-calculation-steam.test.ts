import { describe, expect, it } from 'vitest'

import { type ModuleResourceLink } from '../../db/module-resource-links'
import { type Module } from '../../db/modules/modules'
import { type Recipe } from '../../db/recipes'
import { testRecipes as recipes } from '../../test-fixtures/solver-recipes'
import { getResourceSupplyRows } from '../resource-supply/resource-supply'
import { createSupplyInspector } from '../resource-supply/supply-diagnosis'
import { calculateFactoryCalculation, type FactoryCalculationInput } from './factory-calculation'

const steamIds = ['steamSuper', 'steamHigh', 'steamLow', 'steamDepleted'] as const
const moduleWith = (id: string, recipes: Recipe[], pooled = true): Module => ({
  id, name: id, description: '', recipes,
  includedInFactoryTotals: pooled,
  liveArea: {
    zoneId: 1, trackedBuildings: 1, constructedBuildings: 1, activeBuildings: 1,
    pausedBuildings: 0, constructionGhosts: 0, issues: [],
  },
  builtBuildings: Object.fromEntries(recipes.map(recipe => [recipe.id, 1])),
  defaultPresetId: 'test',
  presets: [{
    id: 'test', name: '', description: '', activeBuildings: {},
    fixed: recipes.filter(recipe => recipe.inputs.length === 0 && recipe.group !== 'source').map(recipe => recipe.id),
  }],
})
const recipe = (id: string, overrides: Partial<Recipe>): Recipe => ({
  id, name: id, building: 'Test plant', group: 'production', inputs: [], outputs: [], ...overrides,
})
const calculate = (modules: Module[], links: ModuleResourceLink[] = []) => calculateFactoryCalculation({
  modules, links, contracts: [], contractsProfitMultiplier: 1, outputModifiers: {},
  recyclingEfficiencyPercent: 100,
})

it('routes pooled and isolated brine overflow to local disposal after production', () => {
  const copper = moduleWith('Copper', [recipe('copper-brine', {
    outputs: [{ resourceId: 'brine', quantity: 10 }],
  })])
  const exhaust = moduleWith('Exhaust', [recipe('exhaust-brine', {
    outputs: [{ resourceId: 'brine', quantity: 5 }],
  })], false)
  const receiver = moduleWith('Default', [
    recipe('salt', { balanceBy: 'output', inputs: [{ resourceId: 'brine', quantity: 12 }],
      outputs: [{ resourceId: 'salt', quantity: 12 }] }),
    recipe('brine-dump', { group: 'sink', sinkScope: 'module', inputs: [{ resourceId: 'brine', quantity: 20 }] }),
  ])

  receiver.presets[0].fixedDemands = { salt: 4 }
  const result = calculate([copper, exhaust, receiver], [copper, exhaust].map(source => ({
    id: `${source.id}-brine`, resourceId: 'brine', mode: 'surplus-only', exportAllSurplus: true,
    sourceModuleId: source.id, sourceModuleName: source.name,
    targetModuleId: receiver.id, targetModuleName: receiver.name,
  })))
  const { flows, calculation } = result.factoryResult

  expect(result.linkedModulesResult.transfers.map(link => link.quantity)).toEqual([10, 5])
  expect(calculation.regularResults.find(line => line.recipe.id === 'salt')?.actualOutputs[0]?.quantity).toBeCloseTo(4)
  expect(calculation.sinkResults.find(line => line.recipe.id === 'brine-dump')?.actualInputs[0]?.quantity).toBeCloseTo(11)
  expect(flows.find(flow => flow.resourceId === 'brine')).toMatchObject({ produced: 15, consumed: 15, net: 0 })
})

it('keeps auto-balance-off turbines at full steam draw with excess electricity', () => {
  const nuclear = moduleWith('Nuclear', [
    recipe('steam', { outputs: [{ resourceId: 'steamSuper', quantity: 192 }] }),
    ...['turbine-super', 'turbine-high', 'turbine-low', 'power-generator-ii-nuclear'].map(id => recipes.find(recipe => recipe.id === id)!),
  ])

  nuclear.builtBuildings = { steam: 1, 'turbine-super': 4, 'turbine-high': 4, 'turbine-low': 4, 'power-generator-ii-nuclear': 8 }
  nuclear.presets[0]!.autoBalanceOffBuildings = { 'turbine-super': 4, 'turbine-high': 4, 'turbine-low': 4 }
  const result = calculate([nuclear])
  const flow = (id: string) => result.factoryResult.flows.find(flow => flow.resourceId === id)

  expect(result.factoryResult.electricityDemandMw).toBe(0)
  expect(flow('steamSuper')?.consumed).toBeCloseTo(192)
  expect(flow('steamDepleted')?.produced).toBeCloseTo(192)
  expect(flow('electricity')?.produced).toBeCloseTo(120)
  expect(result.factoryResult.calculation.regularResults.find(line => line.recipe.id === 'power-generator-ii-nuclear')?.supplyRatio).toBe(1)
})

it.each([
  { off: ['turbine-high'], steam: 192, demand: 100, generation: 100 },
  { off: ['turbine-high', 'turbine-low'], steam: 192, demand: 100, generation: 100 },
  { off: ['turbine-super', 'turbine-high', 'turbine-low'], steam: 96, demand: 0, generation: 60 },
])('respects Steam supply with mixed auto-balance settings (%j)', ({ off, steam, demand, generation }) => {
  const nuclear = moduleWith('Nuclear', [
    recipe('steam', { outputs: [{ resourceId: 'steamSuper', quantity: steam }] }),
    recipe('load', { buildingData: { workers: 0, electricityKw: demand * 1000 } }),
    ...['turbine-super', 'turbine-high', 'turbine-low', 'power-generator-ii-nuclear'].map(id => recipes.find(recipe => recipe.id === id)!),
  ])

  nuclear.builtBuildings = { steam: 1, load: 1, 'turbine-super': 4, 'turbine-high': 4, 'turbine-low': 4, 'power-generator-ii-nuclear': 8 }
  nuclear.presets[0]!.autoBalanceOffBuildings = Object.fromEntries(off.map(id => [id, 4]))
  const result = calculate([nuclear]).factoryResult

  for (const id of steamIds) expect(result.flows.find(flow => flow.resourceId === id)?.net ?? 0).toBeGreaterThanOrEqual(-0.000001)
  expect(result.flows.find(flow => flow.resourceId === 'electricity')?.produced).toBeCloseTo(generation, 3)
  expect(result.calculation.regularResults.find(line => line.recipe.id === 'power-generator-ii-nuclear')?.supplyRatio)
    .toBeCloseTo(generation / 120, 4)
})

it.each([false, true])('dispatches power for separately calculated areas exactly once (linked: %s)', linked => {
  const power = moduleWith('Power', [
    recipe('generator', {
      group: 'electricity', buildingData: { workers: 0, electricityKw: 0 },
      outputs: [{ resourceId: 'electricity', quantity: 100 }],
      electricityDispatch: { groupId: 'power', priority: 1 },
    }),
    recipe('water-source', {
      buildingData: { workers: 0, electricityKw: 0 }, outputs: [{ resourceId: 'water', quantity: 1 }],
    }),
  ])
  const isolated = moduleWith('Isolated', [recipe('electric-load', {
    buildingData: { workers: 0, electricityKw: 5000 },
    inputs: linked ? [{ resourceId: 'water', quantity: 1 }] : [],
  })], false)

  isolated.presets[0]!.fixed = ['electric-load']
  const result = calculate([power, isolated], linked ? [{
    id: 'water', resourceId: 'water', mode: 'produce-to-demand',
    sourceModuleId: power.id, sourceModuleName: power.name,
    targetModuleId: isolated.id, targetModuleName: isolated.name,
  }] : [])

  expect(result.factoryResult.electricityDemandMw).toBeCloseTo(5)
  expect(result.factoryResult.flows.find(flow => flow.resourceId === 'electricity')?.produced).toBeCloseTo(5)
})

it.each([3, 8])('adds the plan delta to %s MW of measured demand, including a signed model correction', demandMw => {
  const power = moduleWith('Power', [recipe('generator', {
    group: 'electricity', buildingData: { workers: 0, electricityKw: 0 },
    outputs: [{ resourceId: 'electricity', quantity: 100 }],
    electricityDispatch: { groupId: 'power', priority: 1 },
  })])
  const load = moduleWith('Factory', [recipe('load', { buildingData: { workers: 0, electricityKw: 5000 } })])

  load.presets[0]!.fixed = ['load']
  const baseline: FactoryCalculationInput = {
    modules: [power, load], links: [], contracts: [], contractsProfitMultiplier: 1,
    outputModifiers: {}, recyclingEfficiencyPercent: 100,
  }
  const addition = moduleWith('Planned', [recipe('addition', { buildingData: { workers: 0, electricityKw: 4000 } })], false)

  addition.presets[0]!.fixed = ['addition']
  const current = calculateFactoryCalculation({ ...baseline, powerPlanning: { measuredDemandMw: demandMw, bufferPercent: 20 } })
  const planned = calculateFactoryCalculation({ ...baseline, modules: [...baseline.modules, addition],
    powerPlanning: { measuredDemandMw: demandMw, bufferPercent: 20, baseline },
  })

  expect(current.factoryResult.electricityDemandMw).toBeCloseTo(demandMw)
  expect(current.powerProjection?.plannedDeltaMw).toBeCloseTo(0)
  expect(planned.powerProjection).toMatchObject({ measuredDemandMw: demandMw, bufferPercent: 20 })
  expect(planned.powerProjection?.plannedDeltaMw).toBeCloseTo(4)
  expect(planned.powerProjection?.capacityTargetMw).toBeCloseTo((demandMw + 4) * 1.2)
  expect(planned.factoryResult.electricityDemandMw).toBeCloseTo(demandMw + 4)
  // Reserve is a capacity target, never a reason to burn more steam.
  expect(planned.factoryResult.flows.find(flow => flow.resourceId === 'electricity')?.produced).toBeCloseTo(demandMw + 4)
})

it.each([200, 300, 408, 500])('allocates %s Super Steam to turbines, Hydrogen, desalination, then cooling', steam => {
  const plantRecipes = [
    recipe('super-steam-source', { outputs: [{ resourceId: 'steamSuper', quantity: steam }] }),
    ...['turbine-super', 'hydrogen-reformer-super', 'thermal-desalinator-super', 'seawater-pump', 'cooling-tower-large-super']
      .map(id => {
        const found = recipes.find(recipe => recipe.id === id)

        if (!found) throw new Error(`Missing recipe ${id}`)
        return found
      }),
  ]

  for (const ordered of [plantRecipes, [...plantRecipes].reverse()]) {
    const nuclear = moduleWith('Nuclear', ordered)

    nuclear.builtBuildings = {
      'super-steam-source': 1, 'turbine-super': 6, 'hydrogen-reformer-super': 10,
      'thermal-desalinator-super': 9, 'seawater-pump': 5, 'cooling-tower-large-super': 2,
    }
    nuclear.presets[0]!.electricityDispatchTargets = { 'fbr-turbines': 79.5 }
    // Demand exceeds Water capacity so recovery cannot conceal a priority inversion.
    nuclear.presets[0]!.fixedDemands = { hydrogen: 320, water: 800 }
    const calculation = calculate([nuclear]).factoryResult.calculation
    const results = [...calculation.regularResults, ...calculation.sinkResults]
    const steamUsed = (id: string) => results.find(row => row.recipe.id === id)
      ?.actualInputs.find(input => input.resourceId === 'steamSuper')?.quantity ?? 0
    const turbineSteam = Math.min(steam, 254.4)
    const hydrogenSteam = Math.min(steam - turbineSteam, 120)
    const desalinationSteam = Math.min(steam - turbineSteam - hydrogenSteam, 54)
    const coolingSteam = steam - turbineSteam - hydrogenSteam - desalinationSteam

    expect(steamUsed('turbine-super')).toBeCloseTo(turbineSteam)
    expect(steamUsed('hydrogen-reformer-super')).toBeCloseTo(hydrogenSteam)
    expect(steamUsed('thermal-desalinator-super')).toBeCloseTo(desalinationSteam)
    expect(steamUsed('cooling-tower-large-super')).toBeCloseTo(coolingSteam)
    expect(calculation.allResourceFlows.find(flow => flow.resourceId === 'steamSuper')?.net).toBeCloseTo(0)
  }
})

describe.each(steamIds)('%s routing', resourceId => {
  it.each([true, false])('uses only local Steam regardless of module order (source first: %s)', sourceFirst => {
    const source = moduleWith('Nuclear', [recipe('steam-source', { outputs: [{ resourceId, quantity: 100 }] })])
    const target = moduleWith('Default', [
      recipe('local-steam', { outputs: [{ resourceId, quantity: 2 }] }),
      recipe('steam-use', { inputs: [{ resourceId, quantity: 10 }], outputs: [{ resourceId: 'hydrogen', quantity: 10 }] }),
    ])
    const modules = sourceFirst ? [source, target] : [target, source]
    const result = calculate(modules)
    const rows = getResourceSupplyRows(modules, result, resourceId)

    expect(rows.find(row => row.moduleId === target.id)).toMatchObject({ produced: 2, used: 2, exported: 0 })
    expect(rows.find(row => row.moduleId === source.id)).toMatchObject({ produced: 100, used: 0, balance: 100, exported: 0 })
  })

  it.each([
    { mode: 'surplus-only', sourcePooled: false, targetPooled: false },
    { mode: 'surplus-only', sourcePooled: true, targetPooled: false },
    { mode: 'surplus-only', sourcePooled: false, targetPooled: true },
    { mode: 'surplus-only', sourcePooled: true, targetPooled: true },
    { mode: 'produce-to-demand', sourcePooled: false, targetPooled: false },
    { mode: 'produce-to-demand', sourcePooled: true, targetPooled: false },
    { mode: 'produce-to-demand', sourcePooled: false, targetPooled: true },
    { mode: 'produce-to-demand', sourcePooled: true, targetPooled: true },
  ] as const)('delivers an explicitly linked supply (%j)', ({ mode, sourcePooled, targetPooled }) => {
    const source = moduleWith('Nuclear', [recipe('steam-source', { outputs: [{ resourceId, quantity: 6 }] })], sourcePooled)
    const target = moduleWith('Default', [recipe('steam-use', {
      balanceBy: 'output', inputs: [{ resourceId, quantity: 10 }], outputs: [{ resourceId: 'hydrogen', quantity: 10 }],
    })], targetPooled)

    target.presets[0]!.fixedDemands = { hydrogen: 10 }
    const modules = [source, target]
    const result = calculate(modules, [{
      id: 'steam-link', resourceId, mode,
      sourceModuleId: source.id, sourceModuleName: source.name,
      targetModuleId: target.id, targetModuleName: target.name,
    }])

    expect(result.linkedModulesResult.transfers[0]?.quantity).toBeCloseTo(6)
    expect(getResourceSupplyRows(modules, result, resourceId).find(row => row.moduleId === target.id))
      .toMatchObject({ used: 6, balance: 0, exported: 0 })
    expect(getResourceSupplyRows(modules, result, resourceId).find(row => row.moduleId === source.id))
      .toMatchObject({ exported: 6 })
    expect(result.linkedModulesResult.boundarySupplies[resourceId] ?? 0).toBe(0)
    if (sourcePooled && targetPooled) {
      expect(result.factoryResult.flows.find(flow => flow.resourceId === resourceId)?.produced).toBeCloseTo(6)
    }
  })
})

it.each([true, false])('credits a linked Steam delivery to the receiving cooling tower (pooled target: %s)', pooled => {
  const source = moduleWith('Nuclear', [recipe('steam-source', { outputs: [{ resourceId: 'steamDepleted', quantity: 6 }] })])
  const target = moduleWith('Default', [recipe('cooling', {
    group: 'sink', inputs: [{ resourceId: 'steamDepleted', quantity: 10 }], outputs: [{ resourceId: 'water', quantity: 8 }],
  })], pooled)
  const modules = [source, target]
  const result = calculate(modules, [{
    id: 'steam-link', resourceId: 'steamDepleted', mode: 'surplus-only',
    sourceModuleId: source.id, sourceModuleName: source.name,
    targetModuleId: target.id, targetModuleName: target.name,
  }])

  expect(result.linkedModulesResult.transfers[0]?.quantity).toBeCloseTo(6)
  expect(getResourceSupplyRows(modules, result, 'water').find(row => row.moduleId === target.id)?.produced).toBeCloseTo(4.8)
})

it.each([false, true])('does not dispatch a turbine using another module’s Steam (auto-balance off: %s)', autoBalanceOff => {
  const source = moduleWith('Nuclear', [recipe('steam-source', { outputs: [{ resourceId: 'steamSuper', quantity: 96 }] })])
  const target = moduleWith('Default', [recipes.find(recipe => recipe.id === 'turbine-super')!])

  target.presets[0]!.electricityDispatchTargets = { 'fbr-turbines': 15 }
  if (autoBalanceOff) target.presets[0]!.autoBalanceOffBuildings = { 'turbine-super': 1 }
  const modules = [source, target]
  const result = calculate(modules)

  expect(result.factoryResult.calculation.regularResults.find(row => row.moduleId === target.id)?.supplyRatio).toBe(0)
})

it('starts a local Steam producer for a local production chain', () => {
  const localModule = moduleWith('Default', [
    recipe('boiler', { balanceBy: 'output', inputs: [{ resourceId: 'water', quantity: 10 }], outputs: [{ resourceId: 'steamHigh', quantity: 10 }] }),
    recipe('consumer', { balanceBy: 'output', inputs: [{ resourceId: 'steamHigh', quantity: 10 }], outputs: [{ resourceId: 'hydrogen', quantity: 10 }] }),
  ])

  localModule.presets[0]!.fixedDemands = { hydrogen: 10 }
  const result = calculate([localModule])

  expect(result.factoryResult.calculation.regularResults.find(row => row.recipe.id === 'consumer')?.supplyRatio).toBe(1)
  expect(getResourceSupplyRows([localModule], result, 'steamHigh')[0]).toMatchObject({ produced: 10, used: 10, exported: 0 })
})

it.each([
  { sourcePooled: false, targetPooled: false },
  { sourcePooled: true, targetPooled: false },
  { sourcePooled: false, targetPooled: true },
  { sourcePooled: true, targetPooled: true },
])('reserves an explicit Steam link before cooling the rest (%j)', ({ sourcePooled, targetPooled }) => {
  const source = moduleWith('Nuclear', [
    recipe('steam-source', { outputs: [{ resourceId: 'steamDepleted', quantity: 6 }] }),
    recipe('cooling', { group: 'sink', inputs: [{ resourceId: 'steamDepleted', quantity: 10 }], outputs: [{ resourceId: 'water', quantity: 8 }] }),
  ], sourcePooled)
  const target = moduleWith('Default', [recipe('steam-use', {
    balanceBy: 'output', inputs: [{ resourceId: 'steamDepleted', quantity: 4 }], outputs: [{ resourceId: 'hydrogen', quantity: 4 }],
  })], targetPooled)

  target.presets[0]!.fixedDemands = { hydrogen: 4 }
  const modules = [source, target]
  const result = calculate(modules, [{
    id: 'steam-link', resourceId: 'steamDepleted', mode: 'surplus-only',
    sourceModuleId: source.id, sourceModuleName: source.name,
    targetModuleId: target.id, targetModuleName: target.name,
  }])
  const rows = getResourceSupplyRows(modules, result, 'steamDepleted')

  expect(rows.find(row => row.moduleId === source.id)).toMatchObject({ produced: 6, used: 2, exported: 4, balance: 0 })
  expect(rows.find(row => row.moduleId === target.id)).toMatchObject({ used: 4, balance: 0 })
})

it('cools local Steam even when another module has an uncovered Steam demand', () => {
  const source = moduleWith('Nuclear', [
    recipe('steam-source', { outputs: [{ resourceId: 'steamDepleted', quantity: 6 }] }),
    recipe('cooling', { group: 'sink', inputs: [{ resourceId: 'steamDepleted', quantity: 10 }], outputs: [{ resourceId: 'water', quantity: 8 }] }),
  ])
  const target = moduleWith('Default', [recipe('steam-demand', { inputs: [{ resourceId: 'steamDepleted', quantity: 4 }] })])

  target.presets[0]!.fixed = ['steam-demand']
  const modules = [source, target]
  const result = calculate(modules)

  expect(getResourceSupplyRows(modules, result, 'steamDepleted').find(row => row.moduleId === source.id))
    .toMatchObject({ produced: 6, used: 6, exported: 0, balance: 0 })
  expect(result.factoryResult.calculation.allResourceFlows.find(flow => flow.resourceId === 'steamDepleted')?.net).toBe(-4)
})

it.each([true, false])('requires a named Steam link instead of a generic import request (pooled: %s)', pooled => {
  const target = moduleWith('Default', [recipe('steam-use', {
    balanceBy: 'output', inputs: [{ resourceId: 'steamSuper', quantity: 4 }], outputs: [{ resourceId: 'hydrogen', quantity: 4 }],
  })], pooled)

  target.presets[0]!.requestedImports = { steamSuper: 4 }
  target.presets[0]!.fixedDemands = { hydrogen: 4 }
  const result = calculate([target])
  const calculation = result.linkedModulesResult.moduleResults.get(target.id) ?? result.factoryResult.calculation

  expect(calculation.regularResults[0]?.supplyRatio).toBe(0)
})

it('keeps fixed Steam demand local instead of starting an unlinked boiler', () => {
  const source = moduleWith('Nuclear', [recipe('boiler', {
    balanceBy: 'output', inputs: [{ resourceId: 'water', quantity: 10 }], outputs: [{ resourceId: 'steamHigh', quantity: 10 }],
  })])
  const target = moduleWith('Default', [])

  target.presets[0]!.fixedDemands = { steamHigh: 4 }
  const result = calculate([source, target])

  expect(result.factoryResult.calculation.regularResults[0]?.supplyRatio).toBe(0)
  expect(result.factoryResult.calculation.allResourceFlows.find(flow => flow.resourceId === 'steamHigh')?.net).toBe(-4)
})

it('uses factory Sour Water while keeping the stripper’s Steam local', () => {
  const source = moduleWith('Refining', [recipe('sour-water-source', {
    outputs: [{ resourceId: 'sourWater', quantity: 36 }],
  })])
  const target = moduleWith('Chemistry', [
    recipe('steam-source', { outputs: [{ resourceId: 'steamHigh', quantity: 3 }] }),
    recipes.find(recipe => recipe.id === 'sour-water-stripper')!,
  ])
  const result = calculate([source, target])

  expect(result.factoryResult.calculation.regularResults.find(row => row.recipe.id === 'sour-water-stripper')?.supplyRatio).toBe(1)
  expect(getResourceSupplyRows([source, target], result, 'ammonia').find(row => row.moduleId === target.id)?.produced).toBe(9)
})

it('counts alternative Steam recipes against their shared building capacity once', () => {
  const localModule = moduleWith('Default', [
    ...['boiler-a', 'boiler-b'].map(id => recipe(id, {
      balanceBy: 'output', sharedCapacity: { id: 'boilers', priority: 0 },
      inputs: [{ resourceId: 'water', quantity: 100 }],
      outputs: [{ resourceId: 'steamLow', quantity: 100 }],
    })),
    recipe('consumer', {
      balanceBy: 'output', inputs: [{ resourceId: 'steamLow', quantity: 150 }],
      outputs: [{ resourceId: 'hydrogen', quantity: 150 }],
    }),
  ])

  localModule.presets[0]!.capacityPools = { boilers: { activeBuildings: 1, builtBuildings: 1 } }
  localModule.presets[0]!.fixedDemands = { hydrogen: 150 }
  const result = calculate([localModule])

  expect(getResourceSupplyRows([localModule], result, 'steamLow')[0]).toMatchObject({ produced: 100, used: 100 })
  expect(result.factoryResult.flows.find(flow => flow.resourceId === 'hydrogen')?.net).toBeCloseTo(-50)
})

it.each([true, false])('starts linked Steam production within one shared machine pool (pooled target: %s)', pooled => {
  const source = moduleWith('Boilers', [10, 20].map((quantity, priority) => recipe(`boiler-${priority}`, {
    balanceBy: 'output', sharedCapacity: { id: 'boilers', priority },
    inputs: [{ resourceId: 'water', quantity: 10 }],
    outputs: [{ resourceId: 'steamHigh', quantity }],
  })))

  source.presets[0]!.capacityPools = { boilers: { activeBuildings: 1, builtBuildings: 1 } }
  const target = moduleWith('Chemistry', [recipe('consumer', {
    balanceBy: 'output', inputs: [{ resourceId: 'steamHigh', quantity: 30 }],
    outputs: [{ resourceId: 'hydrogen', quantity: 30 }],
  })], pooled)

  target.presets[0]!.fixedDemands = { hydrogen: 30 }
  const result = calculate([source, target], [{
    id: 'steam', resourceId: 'steamHigh', mode: 'produce-to-demand',
    sourceModuleId: source.id, sourceModuleName: source.name,
    targetModuleId: target.id, targetModuleName: target.name,
  }])

  expect(result.linkedModulesResult.transfers[0]?.quantity).toBeCloseTo(10)
  const rows = getResourceSupplyRows([source, target], result, 'steamHigh')

  expect(rows.find(row => row.moduleId === source.id)).toMatchObject({ produced: 10, exported: 10 })
  expect(rows.find(row => row.moduleId === target.id)?.used).toBeCloseTo(10)
})

const pump = (id: string, quantity: number, resourceId: 'seaWater' | 'water' = 'seaWater') =>
  recipe(id, {
    group: 'source',
    sourceMode: 'module-demand-capped',
    outputs: [{ resourceId, quantity }],
  })
const steelWithPump = (capacity: number) => {
  const steel = moduleWith('Steel', [
    pump('local', capacity || 6),
    recipe('desalinate', {
      balanceBy: 'output',
      inputs: [{ resourceId: 'seaWater', quantity: 10 }],
      outputs: [{ resourceId: 'water', quantity: 10 }],
    }),
  ])

  if (capacity === 0) steel.presets[0]!.activeBuildings.local = 0
  steel.presets[0]!.fixedDemands = { water: 6 }
  return steel
}
const pumpLink = (
  source: Module,
  target: Module,
  resourceId: 'seaWater' | 'water' = 'seaWater',
): ModuleResourceLink => ({
  id: source.id,
  resourceId,
  mode: 'produce-to-demand',
  sourceModuleId: source.id,
  sourceModuleName: source.name,
  targetModuleId: target.id,
  targetModuleName: target.name,
})

it.each([
  { local: 6, remote: 6, requested: 0, delivered: 0 },
  { local: 2, remote: 6, requested: 4, delivered: 4 },
  { local: 2, remote: 1, requested: 4, delivered: 1 },
  { local: 0, remote: 6, requested: 6, delivered: 6 },
])(
  'uses local Sea Water before requesting the balance (%j)',
  ({ local, remote, requested, delivered }) => {
    const copper = moduleWith('Copper', [pump('remote', remote)])
    const steel = steelWithPump(local)
    const modules = [copper, steel]
    const result = calculate(modules, [pumpLink(copper, steel)])

    expect(result.linkedModulesResult.transfers[0]).toMatchObject({
      requestedQuantity: requested,
      quantity: delivered,
    })
    expect(
      getResourceSupplyRows(modules, result, 'seaWater').find(row => row.moduleId === steel.id),
    ).toMatchObject({ produced: local, used: local + delivered, balance: 0 })
    expect(result.factoryResult.flows.find(flow => flow.resourceId === 'seaWater')).toMatchObject({
      produced: local + delivered,
      consumed: 6,
      net: local + delivered - 6,
    })
  },
)

it.each([
  { capacity: 2, water: 0, used: 6 },
  { capacity: 2, water: 6, used: 6 },
  { capacity: 8, water: 6, used: 8 },
])(
  'counts fixed Sea Water once while retaining throttled demand (%j)',
  ({ capacity, water, used }) => {
    const copper = moduleWith('Copper', [pump('remote', capacity)])
    const steel = water ? steelWithPump(0) : moduleWith('Steel', [])

    steel.presets[0]!.fixedDemands = { seaWater: 6, water }
    const modules = [copper, steel]
    const result = calculate(modules, [pumpLink(copper, steel)])
    const { flows, calculation } = result.factoryResult
    const consumed = 6 + water
    const totals = { produced: capacity, consumed, net: capacity - consumed }

    expect(result.linkedModulesResult.transfers[0]).toMatchObject({
      requestedQuantity: consumed,
      quantity: capacity,
    })
    const rows = getResourceSupplyRows(modules, result, 'seaWater')

    expect(rows.find(row => row.moduleId === copper.id)?.produced).toBe(capacity)
    expect(rows.find(row => row.moduleId === steel.id)?.used).toBe(used)
    for (const view of [flows, calculation.allResourceFlows, calculation.resourceFlows]) {
      expect(view.find(flow => flow.resourceId === 'seaWater')).toMatchObject(totals)
    }
    const inspector = createSupplyInspector(modules, result)

    expect(inspector.getFlow({ resourceId: 'seaWater' })).toMatchObject(totals)
    if (!water) {
      expect(inspector.getUses({ resourceId: 'seaWater' })).toMatchObject([
        { moduleId: steel.id, quantity: 6 },
      ])
    }
  },
)

it('hides a cleared factory deficit when another module holds the balance', () => {
  const copper = moduleWith('Copper', [pump('remote', 2)])
  const steel = moduleWith('Steel', [])
  const other = moduleWith('Other', [
    recipe('extra', { outputs: [{ resourceId: 'seaWater', quantity: 4 }] }),
  ])

  steel.presets[0]!.fixedDemands = { seaWater: 6 }
  const { flows, calculation } = calculate(
    [copper, steel, other],
    [pumpLink(copper, steel)],
  ).factoryResult

  expect(flows.find(flow => flow.resourceId === 'seaWater')).toMatchObject({
    produced: 6,
    consumed: 6,
    net: 0,
  })
  expect(calculation.resourceFlows.find(flow => flow.resourceId === 'seaWater')).toBeUndefined()
})

it.each([
  { pooled: true, local: 6 },
  { pooled: false, local: 2 },
])('keeps fixed Water demand on its link (%j)', ({ pooled, local }) => {
  const copper = moduleWith('Copper', [pump('remote', 6, 'water')])
  const steel = moduleWith('Steel', [pump('local', local, 'water')], pooled)

  steel.presets[0]!.fixedDemands = { water: 6 }
  const modules = [copper, steel]
  const result = calculate(modules, [pumpLink(copper, steel, 'water')])

  expect(result.linkedModulesResult.transfers[0]).toMatchObject({
    requestedQuantity: 6,
    quantity: 6,
  })
  expect(
    getResourceSupplyRows(modules, result, 'water').find(row => row.moduleId === steel.id),
  ).toMatchObject({ produced: 0, used: 6, balance: 0 })
})

it.each(['produce-to-demand', 'surplus-only'] as const)(
  'reserves pumps for onward demand only (%s)',
  mode => {
    const copper = moduleWith('Copper', [pump('remote', 6)])
    const steel = steelWithPump(8)
    const exhaust = moduleWith('Exhaust', [])

    exhaust.presets[0]!.fixedDemands = { seaWater: 6 }
    const result = calculate(
      [copper, steel, exhaust],
      [
        pumpLink(copper, steel),
        { ...pumpLink(steel, exhaust), mode, exportAllSurplus: mode === 'surplus-only' },
      ],
    )

    expect(result.linkedModulesResult.transfers.map(link => link.quantity)).toEqual(
      mode === 'produce-to-demand' ? [4, 6] : [0, 0],
    )
  },
)

it.each([
  { resourceId: 'seaWater', fixedDemands: { salt: 6 } },
  { resourceId: 'water', fixedDemands: { water: 4, salt: 2 } },
] as const)(
  'pumps only the local share alongside committed $resourceId deliveries',
  ({ resourceId, fixedDemands }) => {
    const copper = moduleWith('Copper', [
      recipe('overflow', { outputs: [{ resourceId, quantity: 4 }] }),
    ])
    const steel = moduleWith('Steel', [
      pump('local', 6, resourceId),
      recipe('consumer', {
        balanceBy: 'output',
        inputs: [{ resourceId, quantity: 10 }],
        outputs: [{ resourceId: 'salt', quantity: 10 }],
      }),
    ])

    steel.presets[0]!.fixedDemands = fixedDemands
    const modules = [copper, steel]
    const result = calculate(modules, [
      { ...pumpLink(copper, steel, resourceId), mode: 'surplus-only', exportAllSurplus: true },
    ])

    expect(
      getResourceSupplyRows(modules, result, resourceId).find(row => row.moduleId === steel.id),
    ).toMatchObject({ produced: 2, used: 6, balance: 0 })
  },
)

it('sizes a pooled target’s link against factory demand and its own Steam production', () => {
  const source = moduleWith('Boiler', [recipe('steam-source', {
    group: 'source', sourceMode: 'module-demand-capped', outputs: [{ resourceId: 'steamHigh', quantity: 10 }],
  })])
  const target = moduleWith('Chemistry', [
    recipe('local-steam', { outputs: [{ resourceId: 'steamHigh', quantity: 2 }] }),
    recipe('consumer', {
      balanceBy: 'output', inputs: [{ resourceId: 'steamHigh', quantity: 10 }],
      outputs: [{ resourceId: 'hydrogen', quantity: 10 }],
    }),
  ])
  const demand = moduleWith('Factory demand', [])

  demand.presets[0]!.fixedDemands = { hydrogen: 6 }
  const result = calculate([source, target, demand], [{
    id: 'steam', resourceId: 'steamHigh', mode: 'produce-to-demand',
    sourceModuleId: source.id, sourceModuleName: source.name,
    targetModuleId: target.id, targetModuleName: target.name,
  }])

  expect(result.linkedModulesResult.transfers[0]?.quantity).toBeCloseTo(4)
  expect(result.factoryResult.flows.find(flow => flow.resourceId === 'hydrogen')).toMatchObject({ produced: 6, consumed: 6 })
  expect(getResourceSupplyRows([source, target, demand], result, 'steamHigh')
    .find(row => row.moduleId === target.id)).toMatchObject({ produced: 2, used: 6, balance: 0 })
})
