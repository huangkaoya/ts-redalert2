import { ObjectType } from '../../../engine/type/ObjectType';
import type { IniSection } from '../../../data/IniSection';
import { fnv32a } from '../../../util/math';
import type { GameMap, GameObject, GamePlayer, GameRules, GameRulesObject, GameTechnoObject, GameTile } from '../../GameContracts';
import { GameSpeed } from '../../GameSpeed';
import { LocomotorType } from '../../type/LocomotorType';
import { SpeedType } from '../../type/SpeedType';
import { Infantry } from '../Infantry';
import { ZoneType } from '../unit/ZoneType';
import { InfDeathType } from './InfDeathType';
import { StanceType } from './StanceType';

interface MutationGame {
  currentTick: number;
  rules: GameRules;
  map: GameMap;
  getCivilianPlayer(): GamePlayer | undefined;
  createUnitForPlayer(rules: GameRulesObject, owner: GamePlayer): GameTechnoObject;
  spawnObject(object: GameObject, tile: GameTile): void;
  queueAiHunt(unit: GameTechnoObject): void;
}

interface Mutation {
  owner: GamePlayer | undefined;
  tick: number;
  tile: GameTile;
  onBridge: boolean;
  subCell: number;
}

export class InfantryMutationSystem {
  private animation: { infantryIndex: number; duration: number } | undefined;
  private readonly pending: Mutation[] = [];

  registerAnimation(art: IniSection, frames: number): void {
    const start = art.getNumber('Start');
    const last = art.getNumber('End', (art.getBool('Shadow') ? frames / 2 : frames) - 1);
    const loopCount = art.getNumber('LoopCount', 1);
    const rate = art.getNumber('Rate', 60 * GameSpeed.BASE_TICKS_PER_SECOND);
    const loopFrames = art.getNumber('LoopEnd', last + 1) - art.getNumber('LoopStart');
    const count = last - start + 1 + Math.max(0, loopCount - 1) * Math.max(0, loopFrames);
    const infantryIndex = art.getNumber('MakeInfantry', -1);
    if (count > 0 && loopCount >= 0 && rate > 0 && infantryIndex >= 0) {
      this.animation = { infantryIndex, duration: Math.ceil(count * 60 * GameSpeed.BASE_TICKS_PER_SECOND / rate) };
    }
  }

  onInfantryDeath(object: GameObject, owner: GamePlayer | undefined, game: MutationGame): void {
    const rules = object.rules as GameObject['rules'] & { isHuman?: boolean; locomotor?: LocomotorType };
    if (rules.locomotor === LocomotorType.Jumpjet || object.zone === ZoneType.Air || object.stance === StanceType.Paradrop) {
      object.infDeathType = InfDeathType.ExplodeAlt;
      return;
    }
    if (rules.isHuman === false) {
      object.infDeathType = InfDeathType.Gunfire;
      return;
    }
    const { tile, position } = object;
    const onBridge = !!object.onBridge;
    // ReceiveDamage checks the raw land speed (unless on the deck) and asks
    // PlaceInfantryInCell about the ground list. The animation keeps the
    // victim's position, independent of the spot used for that check.
    const footSpeed = game.rules.getLandRules(tile.landType).getSpeedModifier(SpeedType.Foot);
    if ((!onBridge && footSpeed <= 0) ||
        this.findSubCell(game, tile, false, position.subCell, object) === undefined) {
      object.infDeathType = InfDeathType.Explode;
      return;
    }
    if (!this.animation) return;
    object.mutationOwner = owner;
    this.pending.push({ owner, tick: game.currentTick + this.animation.duration, tile, onBridge, subCell: position.subCell });
  }

  update(game: MutationGame): void {
    const infantry = this.animation && game.rules.general.animToInfantry?.[this.animation.infantryIndex];
    if (!infantry || !game.rules.hasObject(infantry, ObjectType.Infantry)) return;
    for (let index = 0; index < this.pending.length;) {
      const mutation = this.pending[index];
      if (mutation.tick > game.currentTick) { index++; continue; }
      const owner = mutation.owner && !mutation.owner.defeated ? mutation.owner : game.getCivilianPlayer();
      const bridge = mutation.onBridge ? game.map.tileOccupation.getBridgeOnTile(mutation.tile) : undefined;
      const tile = mutation.tile;
      const passable = game.map.terrain.getPassableSpeed(tile, SpeedType.Foot, true, !!bridge) > 0;
      const subCell = passable ? this.findSubCell(game, tile, !!bridge, mutation.subCell) : undefined;
      if (owner && subCell === undefined) { index++; continue; }
      this.pending.splice(index, 1);
      if (!owner || subCell === undefined) continue;
      const mutant = game.createUnitForPlayer(game.rules.getObject(infantry, ObjectType.Infantry), owner);
      mutant.position.subCell = subCell;
      mutant.onBridge = !!bridge;
      mutant.position.tileElevation = bridge?.tileElevation ?? 0;
      mutant.zone = ZoneType.Ground;
      mutant.direction = 225;
      game.spawnObject(mutant, tile);
      // AnimClass::AI assigns Hunt after a successful placement by a nonhuman house.
      game.queueAiHunt(mutant);
    }
  }

  getHash(): number {
    if (!this.pending.length) return 0;
    return fnv32a(this.pending.flatMap(({ owner, tick, tile, onBridge, subCell }) =>
      [tick, tile.rx, tile.ry, Number(onBridge), subCell, ...(owner?.name.split('').map(char => char.charCodeAt(0)) ?? [])]));
  }

  private findSubCell(game: MutationGame, tile: GameTile, onBridge: boolean, preferred: number, leaving?: GameObject): number | undefined {
    const occupants = game.map.getGroundObjectsOnTile(tile)
      .filter(object => object !== leaving && !object.isDestroyed && (object.isBuilding() || object.tile === tile));
    if (occupants.some(object => object.isBuilding() || (object.isVehicle() && !!object.onBridge === onBridge))) return;
    const occupied = new Set(occupants.filter(object => object.isInfantry() && !!object.onBridge === onBridge)
      .map(object => object.position.subCell));
    return Infantry.SUB_CELLS.includes(preferred) && !occupied.has(preferred)
      ? preferred : Infantry.SUB_CELLS.find(subCell => !occupied.has(subCell));
  }
}
