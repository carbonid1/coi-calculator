import { expect, it } from "vitest";

import { calculateBuildingStats } from "../../helpers/building-stats/building-stats";
import { calculateNet } from "../../helpers/calculate/calculate";
import { createLiveAreaModules } from "../../helpers/live-area-modules/live-area-modules";
import { defaultLiveAreaZone } from "../../helpers/live-area-modules/live-area-zones";
import { calculateHousingCapacity } from "../../helpers/modifiers/calculate-housing-capacity";
import { type ResolvedPopulationEntityInventory } from "../../helpers/population-entity-sync/population-entity-sync";
import { buildModuleLines } from '../../test-fixtures/build-module-lines';
import { withTestBuildingRequirements } from '../../test-fixtures/building-requirements'

const activeHousingType = getHousingTypes(testPlanningDefinitions).housingIII;

import { defaultInfiniteResearchLevels } from '../../test-fixtures/historical-planning'
import { testNativeAreaEntities, testPlanningDefinitions } from '../../test-fixtures/recorded-game-data';
import { getHousingTypes } from "../housing";
import { settlementRecipeIds } from "../settlement";
import { type Module } from "./modules";
import {
  createPopulationModule,
  resolvePopulationHousingPlanTargets,
} from "./population";

const inventory = (
  counts: ResolvedPopulationEntityInventory["counts"],
): ResolvedPopulationEntityInventory => ({
  counts,
  entities: [],
  housingIiCandidates: counts[settlementRecipeIds.residentsII] ?? {
    built: 0,
    running: 0,
  },
  unmappedEntities: [],
});
const syncedHousingCapacityLevel = defaultInfiniteResearchLevels.housingCapacity;

const generatedPopulationArea = (zoneId = 14): Module => {
  const waterTreatmentRecipeId = `live-area-${zoneId}:WaterTreatmentPlant:WaterTreatmentT2`;

  return {
    id: `live-area-${zoneId}`,
    name: "Population",
    description: "",
    includedInFactoryTotals: false,
    builtBuildings: { [waterTreatmentRecipeId]: 2 },
    recipes: [{
      id: waterTreatmentRecipeId,
      name: "WaterTreatmentT2",
      building: "Wastewater treatment",
      group: "production",
      inputs: [
        { resourceId: "wasteWater", quantity: 160 },
        { resourceId: "filterMedia", quantity: 8 },
        { resourceId: "chlorine", quantity: 16 },
      ],
      outputs: [
        { resourceId: "water", quantity: 120 },
        { resourceId: "sludge", quantity: 36 },
      ],
      balanceBy: "input",
      balanceInputIds: ["wasteWater"],
    }],
    presets: [{
      id: "live",
      name: "Live area",
      description: "Synced completed buildings plus synced construction ghosts.",
      activeBuildings: { [waterTreatmentRecipeId]: 2 },
      currentActiveBuildings: { [waterTreatmentRecipeId]: 2 },
      builtBuildings: { [waterTreatmentRecipeId]: 2 },
      constructionGhosts: { [waterTreatmentRecipeId]: 0 },
      capacityPools: {
        HousingT3: {
          active: 17,
          built: 17,
          currentActive: 17,
          constructionGhosts: 0,
        },
        HousingT2: {
          active: 0,
          built: 3,
          currentActive: 0,
          constructionGhosts: 0,
        },
        SettlementComputingModule: {
          active: 1,
          built: 1,
          currentActive: 1,
          constructionGhosts: 0,
        },
        WaterTreatmentPlant: {
          active: 2,
          built: 2,
          currentActive: 2,
          constructionGhosts: 0,
        },
      },
      dataSources: { [waterTreatmentRecipeId]: "synced" },
      fixed: [],
    }],
    defaultPresetId: "live",
    liveArea: {
      zoneId,
      trackedBuildings: 24,
      constructedBuildings: 24,
      activeBuildings: 21,
      pausedBuildings: 3,
      constructionGhosts: 0,
      issues: [
        {
          id: "HousingT3:no-recipe",
          building: "Housing III",
          count: 17,
          message: "This building does not expose a production recipe.",
        },
        {
          id: "SettlementSquare1:no-recipe",
          building: "Square (light)",
          count: 1,
          message: "This building does not expose a production recipe.",
        },
        {
          id: "UnknownSettlementBuilding:no-recipe",
          building: "Unknown settlement building",
          count: 1,
          message: "This building does not expose a production recipe.",
        },
      ],
    },
  };
};

it("plans 7,488 residents using two Housing II upgrades and six new Housing III blocks", () => {
  const synced = inventory({
    [settlementRecipeIds.residents]: { built: 18, running: 18 },
    [settlementRecipeIds.residentsII]: { built: 2, running: 0 },
    [settlementRecipeIds.internetModule]: { built: 1, running: 1 },
  });
  const area = generatedPopulationArea();
  const targets = resolvePopulationHousingPlanTargets([{ generatedArea: area, syncedInventory: synced }]);
  const population = createPopulationModule(testPlanningDefinitions, synced, area, 4, targets.get(14));
  const preset = population.presets[0];

  expect([...targets]).toEqual([[14, 26]]);
  expect(preset).toMatchObject({
    activeBuildings: { [settlementRecipeIds.residents]: 26, [settlementRecipeIds.residentsII]: 0 },
    unplacedPlannedBuildings: { [settlementRecipeIds.residents]: 6 },
    dataSources: { [settlementRecipeIds.residents]: "planned" },
    speedLevels: { [settlementRecipeIds.internetModule]: 74.88 },
    planMismatches: [{
      current: 18, target: 26,
      actions: [
        { type: "unpause", label: "Unpause 2 Housing II" },
        { type: "upgrade", label: "Upgrade 2 Housing II to Housing III" },
        { type: "build", label: "Build 6 Housing III" },
      ],
    }],
  });
  const current = createPopulationModule(testPlanningDefinitions, synced, area, 4, null);
  const residents = (housing: Module) => calculateNet(buildModuleLines(withTestBuildingRequirements(housing), housing.presets[0]).lines)
    .regularResults.find(line => line.recipe.id === settlementRecipeIds.residents)!;
  const projectedResidents = residents(population);
  const currentResidents = residents(current);

  expect(projectedResidents.supplyRatio).toBe(1);
  for (const input of currentResidents.actualInputs) {
    expect(projectedResidents.actualInputs.find(candidate => candidate.resourceId === input.resourceId)?.quantity)
      .toBeCloseTo(input.quantity * 26 / 18);
  }
});

it("unpauses existing Housing III before planning new housing", () => {
  const synced = inventory({ [settlementRecipeIds.residents]: { built: 26, running: 25 } });
  const area = generatedPopulationArea();
  const targets = resolvePopulationHousingPlanTargets([{ generatedArea: area, syncedInventory: synced }]);
  const preset = createPopulationModule(testPlanningDefinitions, synced, area, 4, targets.get(14)).presets[0];

  expect(preset.activeBuildings[settlementRecipeIds.residents]).toBe(26);
  expect(preset.unplacedPlannedBuildings?.[settlementRecipeIds.residents] ?? 0).toBe(0);
  expect(preset.planMismatches?.[0]?.actions).toEqual([
    { type: "unpause", label: "Unpause 1 Housing III" },
  ]);
});

it.each([
  { built: 20, ghosts: 0, unplaced: 6 },
  { built: 22, ghosts: 1, unplaced: 3 },
  { built: 26, ghosts: 0, unplaced: 0 },
])("keeps the housing target after upgrades complete: %o", ({ built, ghosts, unplaced }) => {
  const synced = inventory({ [settlementRecipeIds.residents]: { built, running: built } });
  const area = generatedPopulationArea();

  area.presets[0].capacityPools!.HousingT3.constructionGhosts = ghosts;
  const targets = resolvePopulationHousingPlanTargets([{ generatedArea: area, syncedInventory: synced }]);
  const population = createPopulationModule(testPlanningDefinitions, synced, area, 4, targets.get(14) ?? null);
  const preset = population.presets[0];

  expect(preset.activeBuildings[settlementRecipeIds.residents]).toBe(26);
  expect(preset.unplacedPlannedBuildings?.[settlementRecipeIds.residents] ?? 0).toBe(unplaced);
  expect(preset.dataSources?.[settlementRecipeIds.residents]).toBe(unplaced > 0 ? "planned" : "synced");
  expect(preset.planMismatches?.[0]?.actions ?? []).toEqual(unplaced > 0
    ? [{ type: "build", label: `Build ${unplaced} Housing III` }] : []);
});

it("preserves the generated area while supplying recipe-less settlement calculations", () => {
  const population = createPopulationModule(testPlanningDefinitions,
    inventory({
      [settlementRecipeIds.residents]: { built: 17, running: 17 },
      [settlementRecipeIds.residentsII]: { built: 3, running: 0 },
      [settlementRecipeIds.foodMarket]: { built: 7, running: 7 },
      [settlementRecipeIds.internetModule]: { built: 1, running: 1 },
      [settlementRecipeIds.wastewaterTreatment]: { built: 2, running: 2 },
    }),
    generatedPopulationArea(),
    syncedHousingCapacityLevel,
    18,
  );
  const preset = population.presets[0];
  const waterTreatmentRecipeId = "live-area-14:WaterTreatmentPlant:WaterTreatmentT2";
  const expectedPopulationCapacity = 5_184;

  expect(population).toMatchObject({
    id: "live-area-14",
    name: "Population",
    description: "",
    includedInFactoryTotals: true,
    defaultPresetId: "live",
  });
  expect(population.recipes?.map(recipe => recipe.id)).toEqual([waterTreatmentRecipeId]);
  expect(population.builtBuildings).toMatchObject({
    [waterTreatmentRecipeId]: 2,
    [settlementRecipeIds.residents]: 18,
    [settlementRecipeIds.residentsII]: 2,
    [settlementRecipeIds.foodMarket]: 7,
    [settlementRecipeIds.internetModule]: 1,
  });
  expect(preset).toMatchObject({
    description: "",
    activeBuildings: {
      [waterTreatmentRecipeId]: 2,
      [settlementRecipeIds.residents]: 18,
      [settlementRecipeIds.residentsII]: 0,
      [settlementRecipeIds.foodMarket]: 7,
      [settlementRecipeIds.internetModule]: 1,
    },
    speedLevels: {
      [settlementRecipeIds.internetModule]: expectedPopulationCapacity / 100,
    },
    dataSources: {
      [settlementRecipeIds.residents]: "planned",
      [settlementRecipeIds.residentsII]: "planned",
    },
    planMismatches: [{
      recipeId: settlementRecipeIds.residents,
      current: 17,
      target: 18,
      direction: "at-least",
      format: "configuration",
      actions: [
        {
          type: "unpause",
          label: "Unpause 1 Housing II",
        },
        {
          type: "upgrade",
          label: "Upgrade 1 Housing II to Housing III",
        },
      ],
    }],
  });
  expect(population.liveArea?.issues).toEqual([
    expect.objectContaining({ id: "UnknownSettlementBuilding:no-recipe" }),
  ]);

  const { lines } = buildModuleLines(withTestBuildingRequirements(population), preset);
  const result = calculateNet(lines);
  const stats = calculateBuildingStats(lines, result);

  expect(stats.computingTflops).toBeCloseTo(298.5984);
  expect(result.regularResults.find(item => (
    item.recipe.id === settlementRecipeIds.residents
  ))?.actualInputs.find(input => input.resourceId === "water")?.quantity).toBeCloseTo(273.7152);
});

it("keeps dedicated and shared digester recipes when housing joins their area", () => {
  const dedicated = testNativeAreaEntities.find(entity => entity.entityId === 429988)!;
  const shared = testNativeAreaEntities.find(entity => entity.entityId === 334729)!;
  const [area] = createLiveAreaModules([defaultLiveAreaZone], [
    { ...dedicated, zones: [] },
    { ...shared, recipes: [...shared.recipes, ...dedicated.recipes] },
  ]);
  const synced = inventory({
    [settlementRecipeIds.residents]: { built: 1, running: 1 },
    [settlementRecipeIds.anaerobicDigester]: { built: 2, running: 2 },
  });
  const population = createPopulationModule(testPlanningDefinitions, synced, area, 4, null);
  const { lines } = buildModuleLines(population, population.presets[0]);

  expect(lines.filter(line => line.recipe.id !== settlementRecipeIds.residents))
    .toEqual(buildModuleLines(area, area.presets[0]).lines);
});

it("projects recipe-less housing construction ghosts without inventing plan narration", () => {
  const area = generatedPopulationArea();
  const preset = area.presets[0];

  if (!preset?.capacityPools?.HousingT3 || !area.liveArea) {
    throw new Error("Missing Housing III capacity pool");
  }

  preset.capacityPools.HousingT3.active = 18;
  preset.capacityPools.HousingT3.constructionGhosts = 1;
  area.liveArea.constructionGhosts = 1;
  const population = createPopulationModule(testPlanningDefinitions,
    inventory({
      [settlementRecipeIds.residents]: { built: 17, running: 17 },
      [settlementRecipeIds.internetModule]: { built: 1, running: 1 },
    }),
    area,
    syncedHousingCapacityLevel,
    null,
  );

  expect(population.presets[0]).toMatchObject({
    activeBuildings: { [settlementRecipeIds.residents]: 18 },
    currentActiveBuildings: { [settlementRecipeIds.residents]: 17 },
    builtBuildings: { [settlementRecipeIds.residents]: 17 },
    constructionGhosts: { [settlementRecipeIds.residents]: 1 },
    speedLevels: { [settlementRecipeIds.internetModule]: 51.84 },
  });
});

it("replaces an in-progress Housing II promotion instead of counting both tiers", () => {
  const population = createPopulationModule(testPlanningDefinitions,
    inventory({
      [settlementRecipeIds.residents]: { built: 17, running: 17 },
      [settlementRecipeIds.residentsII]: { built: 3, running: 1 },
      [settlementRecipeIds.internetModule]: { built: 1, running: 1 },
    }),
    generatedPopulationArea(),
    syncedHousingCapacityLevel,
    18,
  );

  expect(population.presets[0]).toMatchObject({
    activeBuildings: {
      [settlementRecipeIds.residents]: 18,
      [settlementRecipeIds.residentsII]: 0,
    },
    speedLevels: {
      [settlementRecipeIds.internetModule]: 51.84,
    },
    planMismatches: [{
      actions: [{
        type: "upgrade",
        label: "Upgrade 1 Housing II to Housing III",
      }],
    }],
  });
});

it("allocates the global housing target to only one Population area", () => {
  const west = generatedPopulationArea(14);
  const east = generatedPopulationArea(27);
  const westInventory = inventory({
    [settlementRecipeIds.residents]: { built: 10, running: 10 },
  });
  const eastInventory = inventory({
    [settlementRecipeIds.residents]: { built: 7, running: 7 },
    [settlementRecipeIds.residentsII]: { built: 1, running: 0 },
  });
  const targets = resolvePopulationHousingPlanTargets([
    { generatedArea: west, syncedInventory: westInventory },
    { generatedArea: east, syncedInventory: eastInventory },
  ], 18);
  const westPopulation = createPopulationModule(testPlanningDefinitions,
    westInventory,
    west,
    syncedHousingCapacityLevel,
    targets.get(14) ?? null,
  );
  const eastPopulation = createPopulationModule(testPlanningDefinitions,
    eastInventory,
    east,
    syncedHousingCapacityLevel,
    targets.get(27) ?? null,
  );
  const westPreset = westPopulation.presets[0];
  const eastPreset = eastPopulation.presets[0];

  expect([...targets]).toEqual([[27, 8]]);
  expect(
    (westPreset?.activeBuildings[settlementRecipeIds.residents] ?? 0)
    + (eastPreset?.activeBuildings[settlementRecipeIds.residents] ?? 0),
  ).toBe(18);
  expect(westPreset?.planMismatches).toBeUndefined();
  expect(eastPreset?.planMismatches).toMatchObject([{
    current: 7,
    target: 8,
    actions: [
      { type: "unpause", label: "Unpause 1 Housing II" },
      { type: "upgrade", label: "Upgrade 1 Housing II to Housing III" },
    ],
  }]);
});

it("preserves configuration issues for configurable machine ghosts", () => {
  const area = generatedPopulationArea();
  const preset = area.presets[0];

  if (!preset || !area.liveArea) throw new Error("Missing generated Population state");

  area.recipes = [];
  area.builtBuildings = {};
  preset.activeBuildings = {};
  preset.currentActiveBuildings = {};
  preset.builtBuildings = {};
  preset.constructionGhosts = {};
  preset.capacityPools = {
    WaterTreatmentPlant: {
      active: 1,
      built: 0,
      currentActive: 0,
      constructionGhosts: 1,
    },
  };
  area.liveArea.issues = [{
    id: "WaterTreatmentPlant:recipe-choice",
    building: "Wastewater treatment",
    count: 1,
    message: "Choose a recipe after construction completes.",
  }];

  const population = createPopulationModule(testPlanningDefinitions,
    inventory({}),
    area,
    syncedHousingCapacityLevel,
  );
  const populationPreset = population.presets[0];

  expect(populationPreset.activeBuildings).not.toHaveProperty(
    settlementRecipeIds.wastewaterTreatment,
  );
  expect(populationPreset.capacityPools).toMatchObject({
    WaterTreatmentPlant: {
      active: 1,
      built: 0,
      currentActive: 0,
      constructionGhosts: 1,
    },
  });
  expect(population.liveArea?.issues).toEqual([
    expect.objectContaining({ id: "WaterTreatmentPlant:recipe-choice" }),
  ]);
});

it("plans a paused Household Goods Module back on instead of retiring its demand", () => {
  const population = createPopulationModule(testPlanningDefinitions,
    inventory({
      [settlementRecipeIds.residents]: { built: 17, running: 17 },
      [settlementRecipeIds.householdGoodsModule]: { built: 2, running: 0 },
    }),
    generatedPopulationArea(),
    syncedHousingCapacityLevel,
    null,
  );

  expect(population.presets[0]).toMatchObject({
    activeBuildings: { [settlementRecipeIds.householdGoodsModule]: 1 },
    currentActiveBuildings: { [settlementRecipeIds.householdGoodsModule]: 0 },
    builtBuildings: { [settlementRecipeIds.householdGoodsModule]: 2 },
    dataSources: { [settlementRecipeIds.householdGoodsModule]: "planned" },
    planMismatches: [{
      recipeId: settlementRecipeIds.householdGoodsModule,
      current: 0,
      target: 1,
      actions: [{ type: "unpause", label: "Unpause 1 Household Goods Module" }],
    }],
  });
});

it("leaves a running Household Goods Module synced and unplanned", () => {
  const population = createPopulationModule(testPlanningDefinitions,
    inventory({
      [settlementRecipeIds.residents]: { built: 17, running: 17 },
      [settlementRecipeIds.householdGoodsModule]: { built: 2, running: 1 },
    }),
    generatedPopulationArea(),
    syncedHousingCapacityLevel,
    null,
  );

  expect(population.presets[0]).toMatchObject({
    activeBuildings: { [settlementRecipeIds.householdGoodsModule]: 1 },
    dataSources: { [settlementRecipeIds.householdGoodsModule]: "synced" },
  });
  expect(population.presets[0]?.planMismatches ?? []).toEqual([]);
});
