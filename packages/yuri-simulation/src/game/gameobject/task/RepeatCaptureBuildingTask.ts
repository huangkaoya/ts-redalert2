import type { Game } from '../../Game';
import type { GameBuildingObject, GameObject, GameTechnoObject, GameTile } from '../../GameContracts';
import { UnitConsumedEvent } from '../../event/UnitConsumedEvent';
import { ObjectType } from '../../../engine/type/ObjectType';
import { isRepeatCaptureEnabled } from '../../gameopts/RepeatCaptureOption';
import { hasWarFactoryApron } from '../../map/WarFactoryApron';
import type { Building } from '../Building';
import { BuildStatus } from '../BuildStatus';
import { canTransferRepeatCaptureUnit, transferRepeatCaptureUnits } from '../trait/RepeatCaptureTransfer';
import { ZoneType } from '../unit/ZoneType';
import { EnterBuildingTask } from './EnterBuildingTask';
import type { EnterBuildingUnit } from './EnterBuildingTaskTypes';

export type RepeatCaptureGame = InstanceType<typeof Game>;
export type RepeatCaptureEngineer = GameTechnoObject & EnterBuildingUnit & { rules: { engineer?: boolean } };
type CommandShroud = ReturnType<RepeatCaptureGame['mapShroudTrait']['getCommandShroud']>;

type Facility = GameBuildingObject & Pick<
  InstanceType<typeof Building>,
  'factoryTrait' | 'dockTrait' | 'warpedOutTrait'
> & { rules: { capturable: boolean; repairable: boolean; unitRepair: boolean; refinery: boolean; weaponsFactory: boolean } };

type Candidate = GameTechnoObject & {
  rules: { speedType: number };
  cloakableTrait?: { isCloaked(): boolean; isDetectedBy(viewer: unknown): boolean | undefined };
};

function usesPlatform(building: Facility): boolean {
  if (building.rules.weaponsFactory && building.factoryTrait) return hasWarFactoryApron(building.rules);
  return !!building.dockTrait && (building.rules.unitRepair || building.rules.refinery);
}

function getServiceTiles(game: RepeatCaptureGame, building: Facility): GameTile[] {
  if (building.rules.weaponsFactory && building.factoryTrait) {
    const factory = building.factoryTrait;
    // The production lane owns door geometry, including rules/art overrides.
    const door = factory.getWarFactoryDoorTile(
      building as unknown as Parameters<typeof factory.getWarFactoryDoorTile>[0],
      game.map as unknown as Parameters<typeof factory.getWarFactoryDoorTile>[1],
    );
    const tile = door && game.map.tiles.getByMapCoords(door.rx, door.ry);
    return tile ? [tile] : [];
  }
  if (building.rules.unitRepair && building.dockTrait) {
    return building.dockTrait.getAllDockTiles().flatMap(dock => {
      const tile = game.map.tiles.getByMapCoords(dock.rx, dock.ry);
      return tile ? [tile] : [];
    });
  }
  return [];
}

function getFunctionalTiles(game: RepeatCaptureGame, building: Facility): Set<GameTile> {
  const tiles = new Set(getServiceTiles(game, building));
  if (usesPlatform(building)) {
    for (const tile of game.map.tileOccupation.calculateTilesForGameObject(building.tile, building)) tiles.add(tile);
  }
  return tiles;
}

function canUseRepeatCapture(game: RepeatCaptureGame, engineer: RepeatCaptureEngineer): boolean {
  return isRepeatCaptureEnabled(game) && engineer.isSpawned && !engineer.isDestroyed &&
    engineer.isInfantry() && !!engineer.rules.engineer && !engineer.moveTrait.isDisabled();
}

function canUseFacility(engineer: RepeatCaptureEngineer, building: Facility): boolean {
  return building.owner === engineer.owner && building.isSpawned && !building.isDestroyed &&
    building.buildStatus === BuildStatus.Ready && building.rules.capturable && !building.rules.naval &&
    !building.warpedOutTrait.isActive();
}

function isEligibleVehicle(
  game: RepeatCaptureGame,
  engineer: RepeatCaptureEngineer,
  object: GameObject,
  tile: GameTile,
  shroud: NonNullable<CommandShroud>,
): object is Candidate {
  if (!object.isTechno() || !object.isVehicle() || object.tile !== tile ||
      object.zone !== ZoneType.Ground || object.onBridge) return false;
  const candidate = object as Candidate;
  const cloak = candidate.cloakableTrait;
  return !shroud.isShrouded(tile, candidate.tileElevation) &&
    (!cloak?.isCloaked() || !!cloak.isDetectedBy(engineer.owner)) &&
    game.map.terrain.getPassableSpeed(tile, candidate.rules.speedType, false, false) > 0 &&
    canTransferRepeatCaptureUnit(candidate, engineer.owner, game);
}

function getTargets(
  game: RepeatCaptureGame,
  engineer: RepeatCaptureEngineer,
  building: Facility,
  shroud: CommandShroud,
): GameTechnoObject[] {
  if (!shroud || !canUseRepeatCapture(game, engineer) || !canUseFacility(engineer, building)) return [];
  const targets: GameTechnoObject[] = [];
  for (const tile of getFunctionalTiles(game, building)) {
    if (!game.map.isWithinBounds(tile)) continue;
    for (const object of game.map.getGroundObjectsOnTile(tile)) {
      if (isEligibleVehicle(game, engineer, object, tile, shroud)) targets.push(object);
    }
  }
  return targets.sort((first, second) => first.id - second.id);
}

export function findRepeatCaptureFacility(
  game: RepeatCaptureGame,
  engineer: RepeatCaptureEngineer,
  target: GameObject | undefined,
): Facility | undefined {
  if (!target || !canUseRepeatCapture(game, engineer)) return;
  const shroud = game.mapShroudTrait.getCommandShroud(engineer.owner);
  if (!shroud) return;
  if (target.isBuilding()) {
    const building = target as Facility;
    return getTargets(game, engineer, building, shroud).length ? building : undefined;
  }
  const { tile } = target;
  if (!isEligibleVehicle(game, engineer, target, tile, shroud)) return;
  const platform = game.map.getObjectsOnTile(tile)
    .filter((object): object is Facility => object.isBuilding() &&
      canUseFacility(engineer, object as Facility) && usesPlatform(object as Facility))
    .sort((first, second) => first.id - second.id)[0];
  if (platform) return platform;

  // The production door or a declared repair dock can lie outside the footprint.
  return engineer.owner.getOwnedObjectsByType(ObjectType.Building)
    .filter((object): object is Facility => object.isBuilding() &&
      canUseFacility(engineer, object as Facility) && getServiceTiles(game, object as Facility).includes(tile))
    .sort((first, second) => first.id - second.id)[0];
}

export class RepeatCaptureBuildingTask extends EnterBuildingTask<RepeatCaptureGame, Facility, RepeatCaptureEngineer> {
  protected readonly dispatchEnterObject = false;
  private readonly intendedTargets: ReadonlySet<GameTechnoObject>;
  private readonly commandShroud: CommandShroud;

  constructor(game: RepeatCaptureGame, building: Facility, engineer: RepeatCaptureEngineer) {
    super(game, building);
    this.commandShroud = game.mapShroudTrait.getCommandShroud(engineer.owner);
    this.intendedTargets = new Set(getTargets(game, engineer, building, this.commandShroud));
  }

  private getRemainingTargets(engineer: RepeatCaptureEngineer): GameTechnoObject[] {
    if (engineer.zone !== ZoneType.Ground || engineer.onBridge) return [];
    return getTargets(this.game, engineer, this.target, this.commandShroud)
      .filter(target => this.intendedTargets.has(target));
  }

  isAllowed(engineer: RepeatCaptureEngineer): boolean {
    return this.getRemainingTargets(engineer).length > 0;
  }

  onEnter(engineer: RepeatCaptureEngineer): boolean {
    const transferred = transferRepeatCaptureUnits(this.getRemainingTargets(engineer), engineer.owner, this.game);
    if (!transferred) return false;
    this.game.unspawnObject(engineer);
    this.game.events.dispatch(new UnitConsumedEvent(engineer));
    return true;
  }
}
