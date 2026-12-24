import { expect, it } from 'vitest'

import { factoryRecipeBindings } from './db/recipe-bindings'
import { getFactoryRecipe, isFactoryDefinitions } from './factory-definitions'
import { testPlanningDefinitions } from './test-fixtures/recorded-game-data'

const recordedRecipe = (id: string) => {
  const factory = structuredClone(testPlanningDefinitions.factory)
  const { buildingId, recipeId } = factoryRecipeBindings[id]

  return { factory, recipe: getFactoryRecipe(factory, buildingId, recipeId) }
}

it.each([
  ['fbr-0x', 'inputs', 'Product_UnknownModded'],
  ['fbr-0x', 'outputs', 'Product_UnknownModded'],
  ['fbr-0x', 'outputs', 'Product_Virtual_MechPower'],
  ['turbine-super', 'inputs', 'Product_Virtual_MechPower'],
] as const)('rejects unsupported %s %s containing %s', (id, side, productId) => {
  const { factory, recipe } = recordedRecipe(id)

  recipe[side][0].productId = productId
  expect(isFactoryDefinitions(factory)).toBe(false)
})

it('accepts ignored pollution products and leaves unbound mod recipes alone', () => {
  const { factory, recipe } = recordedRecipe('fbr-0x')

  recipe.inputs.push({ productId: 'Product_Virtual_PollutedWater', quantity: 1 })
  recipe.outputs.push({ productId: 'Product_Virtual_PollutedAir', quantity: 1 })
  factory.recipes.push({
    ...recipe,
    recipeId: 'ModRecipe',
    outputs: [{ productId: 'Product_UnknownModded', quantity: 1 }],
  })
  expect(isFactoryDefinitions(factory)).toBe(true)
})
