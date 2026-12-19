import { Text } from '@carbonid1/design-system'
import { CircleAlert, MapPinned } from 'lucide-react'

import { type LiveAreaModuleState } from '../db/modules/modules'
import { BuildingStateCounts } from './BuildingStateCounts'

interface Props {
  state: LiveAreaModuleState
}

export const LiveAreaStatus: React.FC<Props> = ({ state }) => {
  if (state.trackedBuildings === 0) {
    return (
      <section className="flex items-start gap-md rounded-lg border border-dashed border-border bg-transparent p-4">
        <MapPinned aria-hidden="true" className="mt-0.5 size-5 text-muted-foreground" />
        <div>
          <Text as="h2" variant="subheading">Live area connected</Text>
          <Text color="muted">
            Add or remove construction ghosts inside this game area to preview its module flows.
          </Text>
        </div>
      </section>
    )
  }

  return (
    <section className="space-y-sm" aria-label="Live area inventory">
      <div className="flex flex-wrap items-center gap-sm">
        <BuildingStateCounts
          active={state.activeBuildings}
          paused={state.pausedBuildings}
          ghosts={state.constructionGhosts}
        />
        <Text as="span" variant="caption">
          {state.constructedBuildings} constructed · snapshot synced
        </Text>
      </div>

      {state.issues.length > 0 && (
        <div className="rounded-lg border border-attention/40 bg-attention/10 p-3">
          <div className="flex items-center gap-sm text-sm font-medium text-attention-foreground">
            <CircleAlert aria-hidden="true" className="size-4" />
            Needs game configuration
          </div>
          <ul className="mt-1 space-y-xs text-sm text-muted-foreground">
            {state.issues.map(issue => (
              <li key={issue.id}>
                {issue.count > 1 ? `${issue.count}× ` : ''}{issue.building}: {issue.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
