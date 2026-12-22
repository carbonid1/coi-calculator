import { Card, Item, Text } from '@carbonid1/design-system'
import { TriangleAlert } from 'lucide-react'

import {
  calculateFocusPointsCost,
  type OfficePlanCalculation,
} from '../db/offices'
import { type FocusAllocations } from '../focus-state'
import { getFocusDefinitions, type OfficeFocusDefinitions } from '../office-focus-state'
import { DataSourceBadge } from './DataSourceState'

interface Props {
  calculation: OfficePlanCalculation
  allocations: FocusAllocations
  definitions: OfficeFocusDefinitions
}

const formatNumber = (value: number) => parseFloat(value.toFixed(2)).toLocaleString('en-US')
const formatSignedPercent = (value: number) => (
  `${value > 0 ? '+' : ''}${formatNumber(value)}%`
)
const Metric = ({ label, value }: { label: string; value: string }) => (
  <Item.Root surface="inset" size="small" className="flex-col items-stretch gap-xs">
    <Text variant="caption">{label}</Text>
    <Text variant="bodyLg" font="mono" weight="semibold" numeric>
      {value}
    </Text>
  </Item.Root>
)

export const FocusView: React.FC<Props> = ({ calculation, allocations, definitions }) => (
  <div className="space-y-xl">
    <section className="max-w-2xl space-y-sm" aria-label="Focus budget">
      <div className="grid grid-cols-3 gap-sm">
        <Metric label="Capacity" value={formatNumber(calculation.focusPointsCapacity)} />
        <Metric label="Allocated" value={formatNumber(calculation.focusPointsRequired)} />
        <Metric label="Available" value={formatNumber(calculation.focusPointsAvailable)} />
      </div>

      {!calculation.isAffordable && (
        <div className="flex items-start gap-sm rounded-lg bg-destructive-muted px-3 py-2">
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive-foreground" />
          <Text color="destructive">
            Allocation exceeds capacity by
            {` ${formatNumber(calculation.focusPointsRequired - calculation.focusPointsCapacity)} points`}.
          </Text>
        </div>
      )}
    </section>

    <section className="space-y-md">
      <Text as="h2" variant="overline">
        Allocation
      </Text>
      {Object.values(allocations).some(allocation => !allocation.synced) && (
        <Text color="muted">Focus allocations have not synced yet.</Text>
      )}
      <div className="grid gap-md md:grid-cols-2 xl:grid-cols-3">
        {getFocusDefinitions(definitions).map((focus) => {
          const { step, source, synced } = allocations[focus.id]
          const active = step !== null && step > 0
          const effect = active ? formatSignedPercent(calculation.bonuses[focus.id]) : 'Off'

          return (
            <Card.Root key={focus.id} data-source={source ?? undefined}>
              <Card.Content className="gap-md">
                <Card.Header>
                  <Card.Title>{focus.name}</Card.Title>
                  <Card.Description>
                    {formatSignedPercent(focus.percentPerStep)} {focus.effectLabel} per step
                  </Card.Description>
                  <Card.Action>
                    <Text as="span" font="mono" weight="semibold" numeric>
                      {step ?? '—'} / {focus.maxStep}
                    </Text>
                  </Card.Action>
                </Card.Header>
                <div className="flex items-end justify-between gap-md">
                  <div>
                    <Text variant="caption">
                      Effect
                    </Text>
                    <Text font="mono" weight="semibold" numeric>
                      {step === null ? '—' : effect}
                    </Text>
                  </div>
                  <div className="text-right">
                    <Text variant="caption">Focus cost</Text>
                    <Text font="mono" weight="semibold" numeric>
                      {step === null ? '—' : formatNumber(calculateFocusPointsCost(focus, step))}
                    </Text>
                  </div>
                </div>
                {synced && synced.activeStep !== synced.targetStep && (
                  <Text variant="caption">
                    Active {synced.activeStep} / {synced.targetStep}
                  </Text>
                )}
                {!focus.modeledInCalculator && active && (
                  <Text variant="caption">
                    Not included in calculator totals.
                  </Text>
                )}
                {source && <div><DataSourceBadge source={source} /></div>}
              </Card.Content>
            </Card.Root>
          )
        })}
      </div>
    </section>
  </div>
)
