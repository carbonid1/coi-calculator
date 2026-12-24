import { expect, it } from 'vitest'

import { type Recipe } from '../../db/recipes'
import { calculateNet, type ProductionLine } from '../calculate/calculate'
import { canAddProcessingLink, getProcessingEndpoint, resolveProcessingLinks, type ProcessingLink } from './processing-links'

const line = (id: string, inputs: Recipe['inputs'], outputs: Recipe['outputs'], extra: Partial<ProductionLine> = {}): ProductionLine => ({
  recipe: { id, name: id, building: id, group: 'production', inputs, outputs, balanceBy: 'output', balanceOutputIds: [outputs[0].resourceId] },
  moduleId: 'general', activeBuildings: 1, builtBuildings: 1, speedLevel: 1, operatingMode: 'balanced', ...extra,
})
const lines = () => [
  line('titanium', [], [{ resourceId: 'titaniumSlag', quantity: 10 }, { resourceId: 'moltenIron', quantity: 12 }]),
  line('furnace', [{ resourceId: 'moltenIron', quantity: 12 }, { resourceId: 'oxygen', quantity: 2 }], [{ resourceId: 'moltenSteel', quantity: 10 }], {
    processingInput: { id: 'iron', sourceRecipeId: 'titanium', resourceId: 'moltenIron' },
  }),
  line('caster', [{ resourceId: 'moltenSteel', quantity: 10 }, { resourceId: 'water', quantity: 2 }], [{ resourceId: 'steel', quantity: 10 }], {
    processingInput: { id: 'steel', sourceRecipeId: 'furnace', resourceId: 'moltenSteel' },
  }),
]

it('processes only selected titanium output through steel without steel demand or synthetic supplies', () => {
  const result = calculateNet(lines(), { oxygen: 2, water: 2 }, undefined, {}, { titaniumSlag: 5 })

  expect(result.regularResults.map(result => result.supplyRatio)).toEqual([0.5, 0.5, 0.5])
  expect(result.allResourceFlows.find(flow => flow.resourceId === 'moltenIron')).toMatchObject({ produced: 6, consumed: 6, net: 0 })
  expect(result.allResourceFlows.find(flow => flow.resourceId === 'steel')).toMatchObject({ produced: 5, consumed: 0 })
})

it('does not use unrelated pooled iron to drive a chain with an idle root', () => {
  const result = calculateNet(lines(), { oxygen: 2, water: 2, moltenIron: 100 })

  expect(result.regularResults.map(result => result.supplyRatio)).toEqual([0, 0, 0])
})

const localCasterLines = (balanceInputIds?: Recipe['balanceInputIds']) => {
  const input = lines()

  input[2].recipe = {
    ...input[2].recipe,
    balanceBy: 'input',
    balanceInputIds,
    moduleInputIds: ['moltenSteel'],
  }
  return input
}

const moltenSteelSource = (moduleId: string, quantity: number) =>
  line('source', [], [{ resourceId: 'moltenSteel', quantity }], {
    moduleId,
    operatingMode: 'fixed',
  })

it.each([
  { oxygen: 0, local: 0, processed: 0, cast: 0, implicit: true },
  { oxygen: 0, local: 0, processed: 0, cast: 0, implicit: false },
  { oxygen: 1, local: 0, processed: 5, cast: 5, implicit: false },
  { oxygen: 1, local: 5, processed: 5, cast: 10, implicit: false },
])(
  'keeps a caster local with $oxygen oxygen, $local extra steel and implicit inputs $implicit',
  ({ oxygen, local, processed, cast, implicit }) => {
    const input = localCasterLines(implicit ? undefined : ['moltenSteel'])

    input.push(moltenSteelSource('remote', 10))
    if (local) input.push(moltenSteelSource('general', local))
    const result = calculateNet(input, { oxygen, water: 2 }, undefined, {}, { titaniumSlag: 10 })
    const caster = result.regularResults[2]

    expect(caster.supplyRatio).toBeCloseTo(cast / 10)
    expect(caster.processingQuantity).toBeCloseTo(processed)
    expect(result.allResourceFlows.find(flow => flow.resourceId === 'moltenSteel')).toMatchObject({
      produced: 10 + processed + local,
      consumed: cast,
      net: 10,
    })
  },
)

it('leaves excess molten steel available to ordinary casters in the same module', () => {
  const input = localCasterLines(['moltenSteel'])
  const ordinary = line(
    'ordinary',
    [{ resourceId: 'moltenSteel', quantity: 10 }],
    [{ resourceId: 'steel', quantity: 10 }],
  )

  ordinary.recipe.balanceInputIds = ['moltenSteel']
  input.push(moltenSteelSource('general', 15), ordinary)
  const demand = { titaniumSlag: 10, steel: 15 }
  const result = calculateNet(input, { oxygen: 0, water: 2 }, undefined, {}, demand)

  expect(result.regularResults[4].supplyRatio).toBeCloseTo(0.5)
  for (const id of ['steel', 'moltenSteel']) {
    expect(result.allResourceFlows.find(flow => flow.resourceId === id)?.net).toBeCloseTo(0)
  }
})

it('uses spare demand-driven supporting capacity even when its initial flow is zero', () => {
  const result = calculateNet([
    ...lines(),
    line('oxygen-plant', [], [{ resourceId: 'oxygen', quantity: 1 }]),
  ], { water: 2 }, undefined, {}, { titaniumSlag: 10 })

  expect(result.regularResults[1].supplyRatio).toBeCloseTo(0.5, 4)
  expect(result.regularResults[2].supplyRatio).toBeCloseTo(0.5, 4)
  expect(result.allResourceFlows.find(flow => flow.resourceId === 'oxygen')?.net).toBeCloseTo(0, 5)
})

it('keeps a processing floor within the local supply of its supporting steam', () => {
  const input = lines()

  input[1].recipe = {
    ...input[1].recipe, balanceInputIds: ['steamHigh'], moduleInputIds: ['steamHigh'],
    inputs: [...input[1].recipe.inputs, { resourceId: 'steamHigh', quantity: 2 }],
  }
  const remote = line('remote-steam', [], [{ resourceId: 'steamHigh', quantity: 20 }], {
    moduleId: 'remote', operatingMode: 'fixed',
  })
  const local = line('local-steam', [], [{ resourceId: 'steamHigh', quantity: 1 }], { operatingMode: 'fixed' })
  const result = calculateNet([...input, remote, local], { oxygen: 2, water: 2 }, undefined, {}, { titaniumSlag: 10 })

  expect(result.regularResults[1].supplyRatio).toBeCloseTo(0.5, 4)
  expect(result.regularResults[2].supplyRatio).toBeCloseTo(0.5, 4)
  expect(result.regularResults[1].processingBlockedBy).toBe('steamHigh')
})

it('preserves ordinary steel production above the linked throughput and displaces primary iron correctly', () => {
  const input = lines()
  const iron = line('ordinary-iron', [], [{ resourceId: 'moltenIron', quantity: 120 }])
  const steel = line('ordinary-steel', [{ resourceId: 'moltenIron', quantity: 120 }], [{ resourceId: 'moltenSteel', quantity: 100 }])
  const cast = line('ordinary-caster', [{ resourceId: 'moltenSteel', quantity: 100 }], [{ resourceId: 'steel', quantity: 100 }])

  for (const [index, item] of [input[1], input[2], iron, steel, cast].entries()) {
    item.recipe = { ...item.recipe, allocation: 'fallback', allocationPriority: index, balanceInputIds: [] }
  }
  const demand = { titaniumSlag: 5, steel: 30 }
  const calculate = () =>
    calculateNet([...input, iron, steel, cast], { oxygen: 2, water: 2 }, undefined, {}, demand)
  const result = calculate()

  expect(result.regularResults[1].supplyRatio).toBeCloseTo(1)
  expect(result.regularResults[2].supplyRatio).toBeCloseTo(1)
  expect(result.allResourceFlows.find(flow => flow.resourceId === 'steel')?.net).toBeCloseTo(0)
  expect(result.allResourceFlows.find(flow => flow.resourceId === 'moltenIron')?.net).toBeCloseTo(0)
  expect(result.regularResults[1].processingQuantity).toBeCloseTo(6)
  expect(result.regularResults[2].processingQuantity).toBeCloseTo(5)

  // An input-balanced caster must leave the extra furnace output to the
  // ordinary caster that already requested it.
  input[2].recipe = {
    ...input[2].recipe,
    balanceBy: 'input',
    balanceInputIds: ['moltenSteel'],
    balanceInputScope: 'module',
  }
  for (const item of [iron, steel, cast]) item.moduleId = 'remote'
  const local = calculate()

  expect(local.regularResults[2].supplyRatio).toBeCloseTo(0.5)
  expect(local.allResourceFlows.find(flow => flow.resourceId === 'steel')?.net).toBeCloseTo(0)
  expect(local.allResourceFlows.find(flow => flow.resourceId === 'moltenSteel')?.net).toBeCloseTo(0)
})

it('replaces broad local-surplus rules without dropping ordinary consumers from the material ledger', () => {
  const input = lines()

  input[1].recipe = { ...input[1].recipe, balanceInputIds: ['moltenIron'], moduleInputIds: ['moltenIron'], consumeSurplusInputIds: ['moltenIron'] }
  const consumer = line('ordinary-iron-use', [{ resourceId: 'moltenIron', quantity: 10 }], [{ resourceId: 'iron', quantity: 10 }])
  const producer = line('ordinary-iron-source', [], [{ resourceId: 'moltenIron', quantity: 20 }])
  const result = calculateNet([...input, consumer, producer], { oxygen: 2, water: 2 }, undefined, {}, { titaniumSlag: 5, iron: 10 })

  expect(result.regularResults[1].processingQuantity).toBeCloseTo(6)
  expect(result.allResourceFlows.find(flow => flow.resourceId === 'moltenIron')?.net).toBeCloseTo(0)
  expect(result.allResourceFlows.find(flow => flow.resourceId === 'iron')?.net).toBeCloseTo(0)
})

it('shares physical capacity across chain steps, including an explicit target already using the pool', () => {
  const input = lines()

  for (const item of input.slice(1)) {
    item.capacityPoolId = 'shared'
    item.capacityPoolActiveBuildings = 1
    item.capacityPoolBuiltBuildings = 1
  }
  const result = calculateNet(input, { oxygen: 2, water: 2 }, undefined, {}, { titaniumSlag: 10 })

  expect(result.regularResults[1].supplyRatio + result.regularResults[2].supplyRatio).toBeCloseTo(1)
  expect(result.regularResults[2].processingBlockedBy).toBe('capacity')
  input[1].allocationRatio = 0.5
  const committed = calculateNet(input, { oxygen: 2, water: 2 }, undefined, {}, { titaniumSlag: 5 })

  expect(committed.regularResults[1].processingQuantity).toBeCloseTo(6)
  expect(committed.regularResults[2].processingBlockedBy).toBeUndefined()
})

it('rejects branching/cycles and keeps unresolved or ambiguous semantic endpoints out of calculations', () => {
  const input = lines()
  const source = getProcessingEndpoint('general', { ...input[0].recipe, gameBuildingId: 'ArcFurnace2', gameRecipeId: 'Ilmenite' })
  const target = getProcessingEndpoint('general', { ...input[1].recipe, gameBuildingId: 'OxygenFurnace', gameRecipeId: 'Steel' })
  const link: ProcessingLink = { id: 'iron', source, target, resourceId: 'moltenIron' }

  expect(canAddProcessingLink([link], { ...link, id: 'cycle', source: target, target: source })).toBe(false)
  expect(canAddProcessingLink([link], { ...link, id: 'branch', target: getProcessingEndpoint('general', input[2].recipe) })).toBe(false)
  expect(resolveProcessingLinks([link], [])).toEqual([])
  const recipes = [
    { ...input[0].recipe, id: 'new:dedicated', gameBuildingId: 'ArcFurnace2', gameRecipeId: 'Ilmenite' },
    { ...input[1].recipe, gameBuildingId: 'OxygenFurnace', gameRecipeId: 'Steel' },
  ]
  const owner = { id: 'general', name: 'Default', description: '', builtBuildings: {}, presets: [], defaultPresetId: null, recipes }

  expect(resolveProcessingLinks([link], [owner])[0]?.sourceRecipeId).toBe('new:dedicated')
  expect(resolveProcessingLinks([link], [{ ...owner, recipes: [...recipes, { ...recipes[0], id: 'ambiguous' }] }])).toEqual([])
  const downstream: ProcessingLink = { id: 'downstream', source: target, target: getProcessingEndpoint('general', input[2].recipe), resourceId: 'moltenSteel' }

  expect(resolveProcessingLinks([link, downstream], [{ ...owner, recipes: [recipes[1], input[2].recipe] }])).toEqual([])
})

it('bounds the whole route by supporting inputs and downstream capacity, keeping blocked workload visible', () => {
  for (const [supplies, active, blocker] of [
    [{ oxygen: 0, water: 2 }, 1, 'oxygen'],
    [{ oxygen: 2, water: 0.5 }, 1, 'water'],
    [{ oxygen: 2, water: 2 }, 0, 'capacity'],
  ] as const) {
    const input = lines()

    input[2].activeBuildings = active
    const result = calculateNet(input, supplies, undefined, {}, { titaniumSlag: 5 })
    const furnace = result.regularResults[1]
    const caster = result.regularResults[2]

    expect(furnace.supplyRatio).toBeCloseTo(blocker === 'water' ? 0.25 : 0, 4)
    expect(caster.processingRequiredBuildings).toBeCloseTo(0.5)
    expect(caster.processingBlockedBy).toBe(blocker)
    expect(result.allResourceFlows.every(flow => flow.net >= -0.001)).toBe(true)
  }
})
