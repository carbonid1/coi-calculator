import { Text } from '@carbonid1/design-system'
import { type PassiveResult } from "../helpers/calculate/calculate";
import { BuildingCardTarget } from "./BuildingCardTarget";
import { ProductionCard } from "./ProductionCard";
import { useResources } from "./ResourceProducts";

interface Props {
  focusedTargetKey?: string;
  sinkResults: PassiveResult[];
}

const formatQuantity = (quantity: number) => parseFloat(quantity.toFixed(2));

export const MinesView: React.FC<Props> = ({
  focusedTargetKey,
  sinkResults,
}) => {
  const resources = useResources();

  return (
    <div className="space-y-lg">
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
                    <div className="flex items-center justify-between gap-lg">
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
