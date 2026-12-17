import { Badge, Card, type CardRootProps } from "@carbonid1/design-system";

import { type ValueSource } from "../data-source";
import { type OperatingMode } from "../helpers/calculate/calculate";
import { DataSourceBadge } from "./DataSourceState";

interface Props extends Omit<CardRootProps, "className"> {
  operatingMode: OperatingMode;
  dataSource?: ValueSource;
  inactive?: boolean;
}

export const ProductionCard: React.FC<Props> = ({
  operatingMode,
  dataSource,
  inactive = false,
  children,
  ...props
}) => {
  const fixed = !inactive && !dataSource && operatingMode === "fixed";

  return (
    <Card.Root data-source={dataSource} {...props}>
      <Card.Content className="gap-0">
        {children}
        {(dataSource || inactive || fixed) && (
          <div className="mt-2 flex flex-wrap gap-xs">
            {dataSource && <DataSourceBadge source={dataSource} />}
            {fixed && <Badge variant="primary">Fixed</Badge>}
            {inactive && <Badge>Inactive</Badge>}
          </div>
        )}
      </Card.Content>
    </Card.Root>
  );
};
