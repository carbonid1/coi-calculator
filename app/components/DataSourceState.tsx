import { Badge, cn } from "@carbonid1/design-system";

import { type ValueSource } from "../data-source";

const dataSourceSurfaceClassNames: Record<ValueSource, string> = {
  synced: cn(
    "border-success/40",
    "bg-[color-mix(in_oklab,var(--card)_94%,var(--success))]",
  ),
  planned: cn(
    "border-dashed border-highlight",
    "bg-[color-mix(in_oklab,var(--card)_82%,var(--highlight))] shadow-none",
  ),
};

export const getDataSourceSurfaceClassName = (source: ValueSource, className?: string) =>
  cn(dataSourceSurfaceClassNames[source], className);

export const DataSourceBadge = ({ source }: { source: ValueSource }) => (
  <Badge variant={source === "synced" ? "success" : "highlight"}>
    {source === "synced" ? "Synced" : "Planned"}
  </Badge>
);
