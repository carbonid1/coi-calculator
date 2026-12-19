import { Text } from '@carbonid1/design-system'
import { type SourceKind } from "../db/recipes";
import { type PassiveResult } from "../helpers/calculate/calculate";
import { BuildingCardTarget } from "./BuildingCardTarget";
import { BuildingCount } from "./BuildingCount";
import { ProductionCard } from "./ProductionCard";
import { useResources } from "./ResourceProducts";

interface Props {
  focusedTargetKey?: string;
  sourceResults: PassiveResult[];
  sinkResults: PassiveResult[];
}

const sections: {
  kind: SourceKind;
  label: string;
}[] = [
  {
    kind: "world-mine",
    label: "World mines",
  },
  {
    kind: "groundwater",
    label: "Groundwater",
  },
  {
    kind: "virtual-provision",
    label: "Virtual provisions",
  },
];

const formatQuantity = (quantity: number) => parseFloat(quantity.toFixed(2));

export const MinesView: React.FC<Props> = ({
  focusedTargetKey,
  sourceResults,
  sinkResults,
}) => {
  const resources = useResources();

  return (
    <div className="space-y-lg">
      {sections.map((section) => {
        const mines = sourceResults.filter((result) => result.recipe.sourceKind === section.kind);

        if (mines.length === 0) return null;

        return (
          <section key={section.kind} className="space-y-sm">
            <Text as="h2" variant="overline">
              {section.label}
            </Text>

            <div className="grid grid-cols-1 gap-sm md:grid-cols-2 xl:grid-cols-3">
              {mines.map((result) => {
                const output = result.actualOutputs[0];
                const quantity = output?.quantity ?? 0;
                const isGroundwater = result.recipe.sourceKind === "groundwater";
                const isVirtualProvision = result.recipe.sourceKind === "virtual-provision";
                const capacity = (result.recipe.outputs[0]?.quantity ?? 0)
                  * result.activeBuildings;
                const targetKey = result.capacityPoolId
                  ?? `${result.moduleId}:${result.recipe.id}`;
                const title = !isGroundwater && output ? resources[output.resourceId].name : result.recipe.building;

                return (
                  <BuildingCardTarget
                    key={result.recipe.id}
                    focused={focusedTargetKey === targetKey}
                    targetKey={targetKey}
                  >
                    <ProductionCard
                      dataSource={result.dataSource}
                      operatingMode="balanced"
                      inactive={quantity <= 0.001}
                    >
                      <div className="flex items-center justify-between gap-lg text-sm">
                        <Text as="h3" variant="label" weight="semibold">
                          {title}
                        </Text>
                        {isGroundwater ? (
                          <BuildingCount
                            load={result.activeBuildings * result.supplyRatio}
                            active={result.activeBuildings}
                            built={result.builtBuildings}
                          />
                        ) : (
                          <Text as="span" font="mono" weight="semibold" color="success">
                            {formatQuantity(quantity)}
                          </Text>
                        )}
                      </div>
                      {isGroundwater && (
                        <Text variant="caption" className="mt-1">
                          {formatQuantity(quantity)} / {formatQuantity(capacity)} Water
                        </Text>
                      )}
                      {isVirtualProvision && (
                        <Text variant="caption" className="mt-1">
                          Covers factory deficit only
                        </Text>
                      )}
                    </ProductionCard>
                  </BuildingCardTarget>
                );
              })}
            </div>
          </section>
        );
      })}

      {sinkResults.length > 0 && (
        <section className="space-y-sm">
          <Text as="h2" variant="overline">
            Disposal
          </Text>

          <div className="grid grid-cols-1 gap-sm md:grid-cols-2 xl:grid-cols-3">
            {sinkResults.map((result) => {
              const input = result.recipe.inputs[0];
              const actualInput = result.actualInputs.find(
                (actual) => actual.resourceId === input?.resourceId,
              );
              const quantity = actualInput?.quantity ?? 0;
              const targetKey = result.capacityPoolId
                ?? `${result.moduleId}:${result.recipe.id}`;

              return (
                <BuildingCardTarget
                  key={result.recipe.id}
                  focused={focusedTargetKey === targetKey}
                  targetKey={targetKey}
                >
                  <ProductionCard
                    dataSource={result.dataSource}
                    operatingMode="balanced"
                    inactive={quantity <= 0.001}
                  >
                    <div className="flex items-center justify-between gap-lg text-sm">
                      <Text as="h3" variant="label" weight="semibold">
                        {input ? resources[input.resourceId].name : result.recipe.building}
                      </Text>
                      <Text as="span" font="mono" weight="semibold">
                        {formatQuantity(quantity)}
                      </Text>
                    </div>
                  </ProductionCard>
                </BuildingCardTarget>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
