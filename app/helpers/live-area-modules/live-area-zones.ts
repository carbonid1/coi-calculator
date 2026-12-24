import { type SyncedLogisticsZoneRef } from '../../game-state'

export const defaultLiveAreaZone = { id: -1, name: 'Default' } as const
const defaultZones = [defaultLiveAreaZone] as const

export const getLiveAreaZones = (entity: { zones: readonly SyncedLogisticsZoneRef[] }) =>
  entity.zones.some(zone => zone.name) ? entity.zones : defaultZones
