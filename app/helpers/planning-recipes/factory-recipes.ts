import { type Recipe, type Ingredient } from '../../db/recipes'
import {
  getFactoryRecipe,
  getLabSpacePoints,
  resolveFactoryProduct,
} from '../../factory-definitions'
import { type PlanningDefinitions } from '../../planning-state'

/** Keep solver policy local while the native recipe supplies every physical rate. */
export const withFactoryDefinition = (
  recipe: Recipe,
  definitions?: PlanningDefinitions,
  spaceResearch = false,
): Recipe => {
  const binding = recipe.factoryRecipe
  const buildingId = recipe.gameBuildingId ?? binding?.buildingId

  if (!binding) {
    if (!definitions || !buildingId?.startsWith('ResearchLab')) return recipe
    return {
      ...recipe,
      inputs: [
        ...recipe.inputs.filter(input => input.resourceId !== 'spaceResearchPoints'),
        ...(spaceResearch ||
        recipe.inputs.some(
          input => input.resourceId === 'spaceResearchPoints' && input.quantity > 0,
        )
          ? [
              {
                resourceId: 'spaceResearchPoints' as const,
                quantity: getLabSpacePoints(definitions.factory, buildingId),
              },
            ]
          : []),
      ],
    }
  }
  if (!definitions || !buildingId)
    throw new Error('Factory definitions unavailable for ' + recipe.id)
  if (recipe.groundwaterConstraint) return { ...recipe, factoryRecipe: undefined }
  const native = getFactoryRecipe(definitions.factory, buildingId, binding.recipeId)
  const scale = (60 / native.durationSeconds) * (binding.storage ? native.storageCapacity : 1)
  const convert = (side: 'inputs' | 'outputs'): Ingredient[] =>
    native[side].flatMap(product => {
      const resourceId = resolveFactoryProduct(native, side, product.productId)

      if (resourceId === null) return []
      if (resourceId === undefined)
        throw new Error('Unsupported recipe product: ' + product.productId)
      const policy = recipe[side].find(ingredient => ingredient.resourceId === resourceId)
      // Installed 0.8.8 NuclearReactor.Recipe omits EnrichmentStepData.FuelMultiplier
      // from its displayed fuel rates. Runtime consumption applies 50% at 0x;
      // spent fuel follows consumption, while water and steam remain unchanged.
      const fuelMultiplier =
        buildingId === 'FastBreederReactor' &&
        binding.recipeId === 'Product_CoreFuel:enrichment:0' &&
        (resourceId === 'coreFuel' || resourceId === 'coreFuelSpent')
          ? 0.5
          : 1

      return [{ ...policy, resourceId, quantity: product.quantity * scale * fuelMultiplier }]
    })
  const isLab = buildingId.startsWith('ResearchLab')
  const needsSpacePoints =
    spaceResearch ||
    recipe.inputs.some(input => input.resourceId === 'spaceResearchPoints' && input.quantity > 0)

  return {
    ...recipe,
    factoryRecipe: undefined,
    cycleDurationSeconds: native.durationSeconds,
    electricityMultiplier: native.electricityMultiplier,
    recyclesInputs: native.recyclesInputs,
    inputs: [
      ...convert('inputs'),
      ...(isLab && needsSpacePoints
        ? [
            {
              resourceId: 'spaceResearchPoints' as const,
              quantity: getLabSpacePoints(definitions.factory, buildingId),
            },
          ]
        : []),
    ],
    outputs: [
      ...convert('outputs'),
      ...(native.electricityOutputMw > 0
        ? [{ resourceId: 'electricity' as const, quantity: native.electricityOutputMw }]
        : []),
    ],
    ...(binding.storage
      ? {
          decayStorage: {
            capacity: native.storageCapacity,
            decayCycles: native.durationSeconds / 60,
          },
        }
      : {}),
  }
}
