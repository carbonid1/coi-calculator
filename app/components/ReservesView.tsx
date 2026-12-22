import { Card, Item, Text } from "@carbonid1/design-system";

import {
  type ReserveBalances,
  type ReserveValues,
  reserveResourceCatalog,
} from "../db/reserve-resources";
import { formatInGameDuration } from "../helpers/format-in-game-duration";
import { calculateReserveRunway } from "../helpers/reserves/reserves";

interface Props {
  balances: ReserveBalances | null;
  drawsPerProductionCycle: ReserveValues<number>;
  growthPerProductionCycle?: ReserveValues<number>;
  burstCyclesRemaining?: number | null;
}

const formatQuantity = (value: number) => value.toLocaleString("en-US", {
  maximumFractionDigits: 2,
});

const statusPresentation = {
  unavailable: {
    label: "Unavailable",
    color: "muted",
  },
  empty: {
    label: "",
    color: "destructive",
  },
  idle: {
    label: "Idle",
    color: "muted",
  },
  draining: {
    label: "Drawing reserves",
    color: "default",
  },
} as const;

const ReserveCard: React.FC<{
  balance: number | null;
  drawPerProductionCycle: number;
  name: string;
  growth: number;
}> = ({ balance, drawPerProductionCycle, name, growth }) => {
  const replenishing = growth > 0.000001;
  const runway = calculateReserveRunway(balance, drawPerProductionCycle);
  const status = statusPresentation[runway.status];
  const statusLabel = replenishing && balance !== null
    ? "Replenishing"
    : status.label || `No eligible ${name} is stored`;
  const metrics = [
    {
      label: `Stored ${name}`,
      value: runway.balance === null ? "Unavailable" : formatQuantity(runway.balance),
    },
    {
      label: replenishing ? "Growth / cycle" : "Draw / cycle",
      value: runway.balance === null
        ? "—"
        : formatQuantity(replenishing ? growth : runway.drawPerProductionCycle),
    },
    {
      label: "Reserve runway",
      value: runway.inGameYearsRemaining === null
        ? "—"
        : formatInGameDuration(runway.inGameYearsRemaining * 12),
    },
  ];

  return (
    <Card.Root>
      <Card.Content className="gap-md">
        <Card.Header>
          <Card.Title>{name}</Card.Title>
          <Card.Action>
            <Text as="span" variant="caption" weight="medium" color={status.color}>
              {statusLabel}
            </Text>
          </Card.Action>
        </Card.Header>
        <dl className="grid gap-sm sm:grid-cols-2">
          {metrics.map((metric) => (
            <Item.Root
              key={metric.label}
              surface="inset"
              size="small"
              className={`flex-col items-stretch gap-xs ${metric.label === "Reserve runway" ? "sm:col-span-2" : ""}`}
            >
              <Text as="dt" variant="overline">
                {metric.label}
              </Text>
              <Text as="dd" variant="bodyLg" font="mono" weight="semibold" numeric>
                {metric.value}
              </Text>
            </Item.Root>
          ))}
        </dl>
      </Card.Content>
    </Card.Root>
  );
};

export const ReservesView: React.FC<Props> = ({
  balances,
  drawsPerProductionCycle,
  growthPerProductionCycle,
  burstCyclesRemaining,
}) => (
  <div className="space-y-md">
    {burstCyclesRemaining !== null && burstCyclesRemaining !== undefined && (
      <Text color="muted">Current delivery burst: {formatInGameDuration(burstCyclesRemaining)} remaining.</Text>
    )}
    <div className="grid gap-md lg:grid-cols-2">
    {reserveResourceCatalog.map(({ key, name }) => (
      <ReserveCard
        key={key}
        balance={balances?.[key] ?? null}
        drawPerProductionCycle={drawsPerProductionCycle[key]}
        name={name}
        growth={growthPerProductionCycle?.[key] ?? 0}
      />
    ))}
    </div>
  </div>
);
