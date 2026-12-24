import { type ComputingConfig } from "../../db/computing";
import {
  type SyncedLogisticsZoneRef,
  type SyncedProductionEntity,
} from "../../game-state";
import { getLiveAreaZones } from "../live-area-modules/live-area-zones";

export interface ResolvedComputingEntityInventory {
  built: ComputingConfig;
  running: ComputingConfig;
  entities: SyncedProductionEntity[];
}

const emptyConfig = (): ComputingConfig => ({
  dataCenterCount: 0,
  rackCount: 0,
  waterChillers: 0,
});

export const resolveComputingEntityInventory = (
  productionEntities: readonly SyncedProductionEntity[],
  zoneId?: number,
): ResolvedComputingEntityInventory => {
  const entities = productionEntities.filter(entity => (
    (entity.prototypeId === "DataCenter" || entity.prototypeId === "WaterChiller") &&
    (zoneId === undefined || getLiveAreaZones(entity).some(zone => zone.id === zoneId))
  ));
  const built = emptyConfig();
  const running = emptyConfig();

  for (const entity of entities) {
    if (entity.prototypeId === "DataCenter") {
      const racks = entity.dataCenterRacks ?? 0;

      built.dataCenterCount++;
      built.rackCount += racks;
      if (entity.running) {
        running.dataCenterCount++;
        running.rackCount += racks;
      }
      continue;
    }

    built.waterChillers++;
    running.waterChillers += Number(entity.running);
  }

  return { built, running, entities };
};

export const getComputingZones = (
  productionEntities: readonly SyncedProductionEntity[],
): SyncedLogisticsZoneRef[] => {
  const zones = new Map<number, SyncedLogisticsZoneRef>();

  for (const entity of productionEntities) {
    if (entity.prototypeId !== "DataCenter" && entity.prototypeId !== "WaterChiller") continue;

    for (const zone of getLiveAreaZones(entity)) {
      zones.set(zone.id, zone);
    }
  }

  return [...zones.values()];
};
