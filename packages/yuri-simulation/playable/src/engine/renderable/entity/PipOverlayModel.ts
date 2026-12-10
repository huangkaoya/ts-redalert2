import type {
  PipOverlayAlliances,
  PipOverlayBuildingHealthInput,
  PipOverlayBuildingHealthState,
  PipOverlayCacheState,
  PipOverlayDataKey,
  PipOverlayPipDataObject,
  PipOverlayPipColorValues,
  PipOverlayPipSpriteData,
  PipOverlayPipSpriteObject,
  PipOverlayPlayer,
  PipOverlayPrimaryFactoryObject,
  PipOverlayElement,
  PipOverlayFlyerHelperModes,
  PipOverlayMapShroud,
  PipOverlayNameTagAlliances,
  PipOverlayNameTagObject,
  PipOverlayNameTagPlayer,
  PipOverlaySelectionLevels,
  PipOverlayUnitHealthInput,
  PipOverlayUnitHealthState,
  VeteranIndicatorScreenOffset,
  VeteranIndicatorScreenOffsetInput,
} from './PipOverlayTypes';

export function computeRepairWrenchFrame(tick: number, gameSpeed: number): number {
  // TechnoClass::DrawExtras (0x6F52D8–0x6F532B) divides SpeedNormalize(14)
  // by four. The native speed index runs in reverse of the Web slider.
  const nativeSpeed = 6 - gameSpeed;
  const normalizedDelay = Math.trunc(14 * 8 / (nativeSpeed + 1));
  const cycle = Math.max(2, Math.trunc(normalizedDelay / 4));
  return Math.trunc((tick % cycle) * 6 / (cycle - 1));
}

export function clearPipOverlayCaches(caches: PipOverlayCacheState): void {
  caches.material?.dispose();
  caches.material = undefined;
  caches.houseSelfHealPulseMaterial?.dispose();
  caches.houseSelfHealPulseMaterial = undefined;
  caches.atlasCache?.dispose();
  caches.atlasCache = undefined;
  caches.atlasImageHandles.clear();
  // The cached UVs belong to the retired texture layout.
  for (const cache of [
    caches.geometries,
    caches.buildingHealthGeoCache,
    caches.unitHealthGeoCache,
    caches.unitHealthTextures,
    caches.unitHealthMaterials,
    caches.controlGroupTextures,
    caches.controlGroupMaterials,
    caches.primaryFactoryTextures,
    caches.primaryFactoryMaterials,
  ]) {
    for (const resource of cache.values()) resource.dispose();
    cache.clear();
  }
}

export function computePipsDataKey(object: PipOverlayPipDataObject): PipOverlayDataKey {
  const regular = computeRegularPipsDataKey(object);
  const mindControl = computeMindControlPipState(object);
  return mindControl
    ? `mind:${mindControl.occupied}/${mindControl.capacity}:${mindControl.overloadFrame ?? ''}:${regular ?? ''}`
    : regular;
}

function computeRegularPipsDataKey(object: PipOverlayPipDataObject): PipOverlayDataKey {
  if (object.isBuilding()) {
    // Building passenger/absorber arm (709D1D): Pip= color frames, not OccupyPip.
    const passengers = object.rules?.passengers ?? 0;
    if (object.transportTrait && passengers > 0) {
      const units = object.transportTrait.units as Array<{
        isVehicle?: () => boolean;
        rules?: { pip?: number | string };
      }>;
      return (
        units
          .map((unit) => {
            if (unit.isVehicle?.()) return 'u4';
            return String(unit.rules?.pip ?? 'g');
          })
          .join(',') +
        ':p' +
        units.length +
        '/' +
        passengers
      );
    }
    // Native Drawing709B61 suppresses Building Tiberium tails (YAREFN included).
    const units = object.garrisonTrait?.units;
    if (!units?.length) return units?.length;
    // Include OccupyPip frames so PersonPurple/Blue/Red swaps rebuild the bar.
    return units.map((unit) => unit.rules?.occupyPip ?? 7).join(',') + ':' + units.length;
  }
  if (object.isVehicle()) {
    if (object.harvesterTrait) return object.harvesterTrait.ore + '_' + object.harvesterTrait.gems;
    if (object.transportTrait) return object.transportTrait.units.length;
    return object.airSpawnTrait?.availableSpawns;
  }
  // Infantry Tiberium (SLAV): GetPipMax=3, fill from slaveCargo / Storage.
  if (object.isInfantry?.() && (object.rules?.storage ?? 0) > 0 && object.slaveCargo !== undefined) {
    return 'slav' + object.slaveCargo + '/' + object.rules!.storage;
  }
  return object.isAircraft() ? object.ammo : undefined;
}

function computeMindControlPipState(object: PipOverlayPipDataObject) {
  if (!object.rules?.mindControlPips || (object.rules.passengers ?? 0) > 0) return;

  // 0x716290 reads current Primary.Damage for the drawn maximum. 0x708C30
  // counts retained capture nodes, and 0x4726C0 uses the manager's own limit.
  const capacity = Math.min(256, Math.max(0, Math.trunc(object.primaryWeapon?.rules.damage ?? 0)));
  const controller = object.mindControllerTrait;
  const count = controller?.getTargets().length ?? 0;
  const overloadFrame = controller?.infinite && count > controller.maxCapacity
    ? (controller.overloadPipCountdown > 0 ? 3 : 4)
    : undefined;
  if (capacity > 0 || overloadFrame !== undefined) {
    return { capacity, occupied: Math.min(count, capacity), overloadFrame };
  }
}

export function computeMindControlPipFrames(object: PipOverlayPipDataObject): number[] | undefined {
  const state = computeMindControlPipState(object);
  if (!state) return;
  const frames = Array.from({ length: state.capacity }, (_, slot) => Number(slot < state.occupied));
  if (state.overloadFrame !== undefined) frames.push(state.overloadFrame);
  return frames;
}

function computePassengerPipSpriteData(
  object: PipOverlayPipSpriteObject,
  colors: PipOverlayPipColorValues,
): PipOverlayPipSpriteData | undefined {
  if (!object.transportTrait || !(0 < object.rules.passengers)) return undefined;
  const pips = [];
  for (const unit of object.transportTrait.units) {
    const vehicleSize = unit.isVehicle() ? 1 : 0;
    if (vehicleSize) pips.push(colors.Blue);
    pips.push(...new Array(unit.rules.size - vehicleSize).fill(unit.isVehicle() ? colors.Red : unit.rules.pip));
  }
  return { alternatePalette: false, colors: pips, slotCount: object.rules.passengers };
}

export function computePipSpriteData(
  object: PipOverlayPipSpriteObject,
  paradropPlane: string,
  colors: PipOverlayPipColorValues,
): PipOverlayPipSpriteData | undefined {
  // Building passenger draws go through createBuildingOccupationInfo (PIPS
  // absorber/passenger arm). Mobile transports keep the pips2 Size-filler path.
  if (object.isBuilding()) {
    return undefined;
  }
  if (object.isVehicle()) {
    if (object.harvesterTrait && 0 < object.rules.storage) {
      const slots = 5;
      const gems = Math.floor((object.harvesterTrait.gems / object.rules.storage) * slots);
      const ore = Math.floor((object.harvesterTrait.ore / object.rules.storage) * slots);
      return {
        alternatePalette: false,
        colors: [...new Array(gems).fill(colors.Blue), ...new Array(ore).fill(colors.Yellow)],
        slotCount: slots,
      };
    }
    const passengers = computePassengerPipSpriteData(object, colors);
    if (passengers) return passengers;
    if (object.airSpawnTrait) {
      return {
        alternatePalette: false,
        colors: new Array(object.airSpawnTrait.availableSpawns).fill(colors.Yellow),
        slotCount: object.rules.spawnsNumber,
      };
    }
    return undefined;
  }
  // Infantry PipScale=Tiberium (native GetPipMax716290 → 3 slots). Fill uses
  // amount/Storage*max + 0.5 then truncate (rounded_pip_quantity / 70A230).
  if (object.isInfantry?.() && object.rules.storage > 0 && object.slaveCargo !== undefined) {
    const slots = 3;
    const filled = Math.min(
      slots,
      Math.max(0, Math.floor((object.slaveCargo / object.rules.storage) * slots + 0.5)),
    );
    return {
      alternatePalette: false,
      colors: new Array(filled).fill(colors.Yellow),
      slotCount: slots,
    };
  }
  if (object.isAircraft() && object.ammo && object.name !== paradropPlane && !object.rules.missileSpawn) {
    return {
      alternatePalette: true,
      colors: new Array(object.ammo).fill(colors.Green),
      slotCount: object.ammo,
    };
  }
  return undefined;
}

export function computeBuildingHealthState({
  conditionRed,
  conditionYellow,
  foundationHeight,
  health,
  isoWorldScale,
  worldTileSize,
}: PipOverlayBuildingHealthInput): PipOverlayBuildingHealthState {
  const pipSize = 4 * isoWorldScale;
  const totalPipCount = Math.floor((foundationHeight * worldTileSize) / pipSize);
  const filledPipCount = Math.max(1, Math.floor((health / 100) * totalPipCount));
  const filledPipImageIndex =
    health > 100 * conditionYellow ? 1 : health > 100 * conditionRed ? 2 : 4;
  return {
    cacheKey: filledPipImageIndex + '_' + foundationHeight + '_' + filledPipCount,
    emptyPipImageIndex: 0,
    filledPipCount,
    filledPipImageIndex,
    pipSize,
    totalPipCount,
  };
}

/**
 * Passenger / Tiberium / absorber row (PipScale). Same far-edge +X walk as
 * the classic garrison strip so empty capacity is readable on the lower-left,
 * not stacked on the roof health bar.
 */
export function buildingScalePipLocal(
  slot: number,
  foundationHeight: number,
  isoWorldScale: number,
  worldTileSize: number,
): { x: number; y: number; z: number } {
  const pipSize = 4 * isoWorldScale;
  // Match baseline garrison: slot 0 → pipSize*1 + pipSize/2 along +X.
  return {
    x: pipSize * (slot + 1) + pipSize / 2,
    y: 0,
    z: foundationHeight * worldTileSize,
  };
}

/**
 * Garrison OccupyPip row. Baseline PipOverlay walk: +X along the far
 * foundation edge (screen lower-left → lower-right). Slot 0 is the first
 * filled occupant — do not walk −Z (that reversed fill direction).
 */
export function buildingGarrisonPipLocal(
  slot: number,
  foundationHeight: number,
  isoWorldScale: number,
  worldTileSize: number,
): { x: number; y: number; z: number } {
  const pipSize = 4 * isoWorldScale;
  return {
    x: pipSize * (slot + 1) + pipSize / 2,
    y: 0,
    z: foundationHeight * worldTileSize,
  };
}

export function computeVeteranIndicatorScreenOffset({
  isBuilding,
  pipBrdHeight,
  pipBrdWidth,
  veteranPipWidth,
}: VeteranIndicatorScreenOffsetInput): VeteranIndicatorScreenOffset {
  return {
    x: Math.floor(pipBrdWidth / 2) - Math.floor(veteranPipWidth / 2),
    // Deployed buildings attach the overlay at the foundation origin, which
    // sits higher on screen than a vehicle center. Drop the chevrons by two
    // health-bar heights so they sit beside the hull instead of the barrel.
    y: isBuilding ? 2 * pipBrdHeight : 0,
  };
}

export function computeUnitHealthState({
  borderWidth,
  health,
  isInfantry,
  pipWidth,
}: PipOverlayUnitHealthInput): PipOverlayUnitHealthState {
  const totalPipCount = Math.floor((borderWidth - 2) / pipWidth);
  const filledPipCount = Math.max(1, Math.floor((health / 100) * totalPipCount));
  return {
    cacheKey: (isInfantry ? 0 : 1) + '_' + filledPipCount,
    filledPipCount,
    totalPipCount,
  };
}

export function isPrimaryFactory(object: PipOverlayPrimaryFactoryObject): boolean {
  const factory = object.rules.factory;
  return object.isBuilding() && !!factory && object.owner.production?.getPrimaryFactory(factory) === object;
}

export function isPipOverlayElementVisible(
  element: PipOverlayElement,
  selectionLevel: number,
  levels: PipOverlaySelectionLevels,
): boolean {
  const minimumSelectionLevel: Record<PipOverlayElement, number> = {
    0: levels.Hover,
    1: levels.Hover,
    2: levels.Selected,
    3: levels.Hover,
    4: levels.Selected,
    5: levels.Selected,
  };
  return selectionLevel >= minimumSelectionLevel[element];
}

export function isUnitNameTagVisible(
  enabled: boolean,
  object: PipOverlayNameTagObject,
  viewer: PipOverlayNameTagPlayer | undefined,
  alliances: PipOverlayNameTagAlliances,
  mapShroud: PipOverlayMapShroud | undefined,
): boolean {
  if (!enabled) return false;
  const shrouded = !!viewer && !!mapShroud?.isShrouded?.(object.tile, object.tileElevation);
  const sharedIntel = !viewer || alliances.haveSharedIntel(viewer, object.owner);
  const sharedDisguiseDetection =
    !viewer || sharedIntel || !!viewer.sharedDetectDisguiseTrait?.has?.(object);
  return (
    !shrouded &&
    (!object.cloakableTrait?.isCloaked?.() || sharedIntel) &&
    (!object.submergibleTrait?.isSubmerged?.() || sharedIntel) &&
    (!object.disguiseTrait?.getDisguise?.() || sharedDisguiseDetection)
  );
}

export function isFlyerHelperVisible(
  mode: number,
  selectionLevel: number,
  isInAir: boolean,
  modes: PipOverlayFlyerHelperModes,
  selectionLevels: PipOverlaySelectionLevels,
): boolean {
  const enabled =
    mode === modes.Always || (mode === modes.Selected && selectionLevel >= selectionLevels.Selected);
  return enabled && isInAir;
}

export function objectIsOpaqueToViewer(
  object: Pick<PipOverlayPipDataObject, 'owner'>,
  viewer: PipOverlayPlayer | undefined,
  alliances: PipOverlayAlliances,
): boolean {
  return !!viewer && !viewer.isObserver && object.owner !== viewer && !alliances.areAllied(object.owner, viewer);
}
