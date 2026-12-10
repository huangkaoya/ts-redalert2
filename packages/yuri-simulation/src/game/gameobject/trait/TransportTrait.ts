import { fnv32a } from '../../../util/math';
import { LeaveTransportEvent } from '../../event/LeaveTransportEvent';
import type { MapTilePosition3d } from '../../map/TileTypes';
import { ScatterTask } from '../task/ScatterTask';
import type { ScatterTaskGame } from '../unit/ScatterPositionTypes';
import { DeathType } from '../common/DeathType';
import { ZoneType } from '../unit/ZoneType';
import { NotifyDestroy } from './interface/NotifyDestroy';
import { NotifySell } from './interface/NotifySell';
import { NotifyUnspawn } from './interface/NotifyUnspawn';
import { NotifyTick } from './interface/NotifyTick';
import { OpenToppedCombat } from './OpenToppedCombat';

export interface TransportPassenger {
  name: string;
  limboData?: { boardedTransport?: object };
  owner: { addOwnedObject(object: TransportPassenger): void };
  isDestroyed: boolean; isCrashing: boolean; onBridge: boolean; zone: ZoneType; deathType: DeathType;
  rules: { size: number; speedType: unknown }; position: { tileElevation: number; tile: MapTilePosition3d };
  armedTrait?: { deathWeapon?: unknown }; unitOrderTrait: { addTask(task: unknown): void };
  isInfantry(): boolean; getHash(): number; debugGetState(): unknown;
}
/** Transport host — position widened to overlap MoveObject/CrashableObject unit shapes. */
export interface TransportObject {
  tile: MapTilePosition3d; onBridge: boolean; zone: ZoneType; deathType: DeathType;
  rules: { sizeLimit: number; passengers: number; openTopped?: boolean; infantryAbsorb?: boolean; unitAbsorb?: boolean }; position: {
    tileElevation: number;
    worldPosition?: { x: number; y: number; z: number };
    moveByLeptons3?(vector: { x: number; y: number; z: number }): void;
    desiredSubCell?: number;
    subCell?: number;
    tile?: MapTilePosition3d;
    computeSubCellOffset?(subCell: number): unknown;
    getTileOffset?(): unknown;
  };
  armedTrait?: { deathWeapon?: unknown; primaryWeapon?: unknown; secondaryWeapon?: unknown };
}
export interface TransportGame extends ScatterTaskGame {
  map: ScatterTaskGame['map'] & {
    terrain: ScatterTaskGame['map']['terrain'] & {
      getPassableSpeed(tile: MapTilePosition3d, speed: unknown, infantry: boolean, bridge: boolean, ignoredBlockers?: TransportObject[]): number;
    };
    tileOccupation: ScatterTaskGame['map']['tileOccupation'] & {
      getBridgeOnTile(tile: MapTilePosition3d): { tileElevation: number };
    };
    getTileZone(tile: MapTilePosition3d, includeBridge: boolean): ZoneType;
  };
  destroyObject(object: TransportPassenger, attacker: unknown, force?: boolean): void; unlimboObject(object: TransportPassenger, tile: MapTilePosition3d): void;
  getUnitSelection(): { isSelected(object: TransportObject): boolean; addToSelection(object: TransportPassenger): void }; events: { dispatch(event: unknown): void };
}
export interface TransportAttacker { weapon?: { warhead: { rules: { parasite: boolean } } } }

let __export_TransportTrait: typeof c;
class c {
  obj: TransportObject | undefined; units: TransportPassenger[];
  loadQueue: Array<{ unit: TransportPassenger; onUnavailable?: () => void }>;
  private readonly openToppedCombat?: OpenToppedCombat;
  constructor(object: TransportObject) {
    this.obj = object;
    this.units = [];
    this.loadQueue = [];
    if (object.rules.openTopped) this.openToppedCombat = new OpenToppedCombat();
  }
  unitFitsInside(unit: TransportPassenger): boolean {
    return !!this.obj && unit.rules.size <= this.obj.rules.sizeLimit && unit.rules.size <= this.getAvailableCapacity();
  }
  getOccupiedCapacity(): number { return this.units.reduce((capacity, unit) => capacity + unit.rules.size, 0); }
  getMaxCapacity(): number { return this.obj!.rules.passengers; }
  getAvailableCapacity(): number { return this.getMaxCapacity() - this.getOccupiedCapacity(); }
  addToLoadQueue(unit: TransportPassenger, onUnavailable?: () => void): number {
    return this.loadQueue.push({ unit, onUnavailable }) - 1;
  }
  unitIsFirstInLoadQueue(unit: TransportPassenger): boolean { return this.loadQueue[0]?.unit === unit; }
  removeFromLoadQueue(unit: TransportPassenger): void {
    const index = this.loadQueue.findIndex((reservation) => reservation.unit === unit);
    if (index >= 0) this.loadQueue.splice(index, 1);
  }
  private cancelBoarding(): void {
    for (const reservation of this.loadQueue.splice(0)) reservation.onUnavailable?.();
  }
  resetForControlTransfer(): void {
    this.cancelBoarding();
    this.openToppedCombat?.clearTargets(this.units);
  }
  [NotifyUnspawn.onUnspawn](): void {
    this.cancelBoarding();
  }
  [NotifyTick.onTick](object: TransportObject, game: TransportGame): void {
    this.loadQueue = this.loadQueue.filter(({ unit }) => !unit.isDestroyed && !unit.isCrashing);
    this.openToppedCombat?.tick(object, this.units, game);
  }
  [NotifyDestroy.onDestroy](object: TransportObject, game: TransportGame, attacker: TransportAttacker | undefined, silent: boolean): void {
    const deathWeapon = !!object.armedTrait?.deathWeapon;
    const parasite = attacker?.weapon?.warhead.rules.parasite;
    if (silent || deathWeapon || object.zone === ZoneType.Air || parasite) {
      for (const unit of this.units) {
        if (deathWeapon && unit.armedTrait) unit.armedTrait.deathWeapon = undefined;
        unit.position.tileElevation = object.position.tileElevation;
        unit.zone = object.zone;
        unit.onBridge = object.onBridge;
        unit.position.tile = object.tile;
        unit.deathType = object.deathType;
        game.destroyObject(unit, attacker, true);
      }
      this.units = [];
      return;
    }
    // BuildingClass::SpawnSurvivors (gamemd 0x00442EDE–0x00442FA7)
    // releases absorbed cargo at the dying building under placement priority.
    // The destroy notification runs before its footprint is unregistered.
    const absorbsPassengers = object.rules.infantryAbsorb || object.rules.unitAbsorb;
    this.spawnSurvivors(game, absorbsPassengers ? object : undefined);
  }
  [NotifySell.onSell](object: TransportObject, game: TransportGame): void {
    // Mission_Selling ejects absorbed passengers while the building still stands
    // (gamemd 0x0044A389). Release them before the transport trait is disposed.
    if (object.rules.infantryAbsorb || object.rules.unitAbsorb) this.spawnSurvivors(game, object);
  }

  spawnSurvivors(game: TransportGame, ignoredBlocker?: TransportObject): void {
    const object = this.obj!;
    const passengers = this.units.splice(0);
    if (!passengers.length) return;
    const ignoredBlockers = ignoredBlocker ? [ignoredBlocker] : undefined;

    for (const unit of passengers) {
      if (game.map.terrain.getPassableSpeed(object.tile, unit.rules.speedType, unit.isInfantry(), object.onBridge, ignoredBlockers) > 0) {
        unit.owner.addOwnedObject(unit);
        unit.position.tileElevation = object.onBridge ? game.map.tileOccupation.getBridgeOnTile(object.tile).tileElevation : 0;
        unit.onBridge = object.onBridge;
        unit.zone = game.map.getTileZone(object.tile, !object.onBridge);
        game.unlimboObject(unit, object.tile);
        unit.unitOrderTrait.addTask(new ScatterTask(game, undefined, ignoredBlockers ? { ignoredBlockers } : undefined));
        const selection = game.getUnitSelection();
        if (selection.isSelected(object)) selection.addToSelection(unit);
      } else {
        unit.position.tileElevation = object.position.tileElevation;
        unit.zone = object.zone;
        unit.onBridge = object.onBridge;
        unit.position.tile = object.tile;
        if (unit.zone === ZoneType.Water) unit.deathType = DeathType.Sink;
        if (unit.armedTrait?.deathWeapon) unit.armedTrait.deathWeapon = undefined;
        game.destroyObject(unit, { player: unit.owner });
      }
    }
    game.events.dispatch(new LeaveTransportEvent(object));
  }
  getHash(): number {
    return fnv32a(this.units.flatMap(unit => this.obj?.rules.openTopped
      ? [unit.getHash(), Number(unit.limboData?.boardedTransport === this.obj)] : [unit.getHash()]));
  }
  debugGetState(): unknown[] { return this.units.map((unit) => unit.debugGetState()); }
  dispose(): void {
    this.cancelBoarding();
    this.obj = undefined;
  }
}
__export_TransportTrait = c;
export { __export_TransportTrait as TransportTrait };
