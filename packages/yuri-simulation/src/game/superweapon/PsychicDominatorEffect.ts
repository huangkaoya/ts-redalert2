import { Coords } from '../Coords';
import { PsychicDominatorPhase, PsychicDominatorPhaseEvent } from '../event/PsychicDominatorPhaseEvent';
import type { MindControlGame, MindControlPlayer } from '../gameobject/trait/MindControlTypes';
import { ZoneType } from '../gameobject/unit/ZoneType';
import { nativeCellSpread } from '../map/NativeCellSpread';
import type { MapTilePosition, MapTilePosition3d } from '../map/TileTypes';
import { SpecialWarheadType } from '../SpecialWarheadType';
import { Warhead, type WarheadGame, type WarheadTarget } from '../Warhead';
import type { WarheadRulesInstance } from '../rules/WarheadRules';
import { SuperWeaponEffect } from './SuperWeaponEffect';
import type { DominatorAnimationTiming } from './prepareBattleDominatorAnimations';

interface DominatorVictim extends WarheadTarget {
  onBridge?: boolean;
  rules: WarheadTarget['rules'] & { immuneToPsionics: boolean; balloonHover: boolean };
  mindControllableTrait?: { capturePermanently(owner: MindControlPlayer, game: MindControlGame): void };
}

export interface PsychicDominatorGame<Tile extends MapTilePosition3d> extends WarheadGame, Pick<MindControlGame, 'changeObjectOwner' | 'getCivilianPlayer'> {
  currentTick: number;
  dominatorAnimations: ReadonlyMap<string, DominatorAnimationTiming>;
  queueAiHunt(unit: object): void;
  map: WarheadGame['map'] & {
    getGroundObjectsOnTile(tile: MapTilePosition): DominatorVictim[];
    getTileZone(tile: Tile, ignoreBridge?: boolean): ZoneType;
    getLighting(): { ambient: number };
    getDominatorLighting(): { ambient: number };
    getDominatorAmbientChangeRate(): number;
  };
  rules: WarheadGame['rules'] & {
    animationNames: ReadonlySet<string>;
    general: {
      dominatorCaptureRange: number;
      dominatorDamage: number;
      dominatorWarhead: string;
      dominatorFirstAnim: string;
      dominatorSecondAnim: string;
      dominatorFireAtPercentage: number;
    };
    audioVisual: WarheadGame['rules']['audioVisual'] & { ambientChangeRate?: number; ambientChangeStep?: number };
    combatDamage: WarheadGame['rules']['combatDamage'] & NonNullable<MindControlGame['rules']>['combatDamage'];
    getWarhead(name: string): WarheadRulesInstance;
  };
}

enum State { NotConfigured, Started, Rising, Struck, Ending, Fading }

// PsyDom::MindControlArea caps the native sweep at band 10.
const captureCellCounts = [1, 9, 21, 37, 61, 89, 121, 161, 205, 253, 309];

function animationStage(timing: DominatorAnimationTiming | undefined, age: number): number | undefined {
  if (!timing?.frames) return undefined;
  const stage = timing.start + Math.floor(age / timing.ticksPerFrame);
  return stage <= timing.end ? stage : undefined;
}

export class PsychicDominatorEffect<Owner extends MindControlPlayer, Tile extends MapTilePosition3d>
  extends SuperWeaponEffect<unknown, Owner, Tile, PsychicDominatorGame<Tile>> {
  private state = State.NotConfigured;
  private launchTick = 0;
  private strikeTick = 0;
  private fadeEndTick = 0;

  constructor(type: unknown, owner: Owner, tile: Tile, private readonly getStormOwner?: () => Owner | undefined) {
    super(type, owner, tile);
  }

  onStart(game: PsychicDominatorGame<Tile>): void {
    const { animationNames, general: { dominatorFirstAnim, dominatorSecondAnim } } = game.rules;
    if (!animationNames.has(dominatorFirstAnim) || !animationNames.has(dominatorSecondAnim)) return;
    this.launchTick = game.currentTick;
    this.state = State.Started;
    game.events.dispatch(new PsychicDominatorPhaseEvent(PsychicDominatorPhase.Start, this.tile));
  }

  onTick(game: PsychicDominatorGame<Tile>): boolean {
    const rules = game.rules.general;
    switch (this.state) {
      case State.NotConfigured:
        return true;
      case State.Started:
        this.state = State.Rising;
        break;
      case State.Rising: {
        const timing = game.dominatorAnimations.get(rules.dominatorFirstAnim);
        const stage = animationStage(timing, game.currentTick - this.launchTick);
        if (stage !== undefined && stage / timing!.frames < rules.dominatorFireAtPercentage / 100) break;
        this.strikeTick = game.currentTick;
        this.state = State.Struck;
        this.strike(game);
        break;
      }
      case State.Struck:
      case State.Ending: {
        const timing = game.dominatorAnimations.get(rules.dominatorSecondAnim);
        const stage = animationStage(timing, game.currentTick - this.strikeTick);
        const left = stage === undefined ? 0 : timing!.frames - stage;
        if (this.state === State.Struck) {
          if (left <= 10) this.state = State.Ending;
        } else if (left <= 1) {
          this.fadeEndTick = this.computeFadeEndTick(game);
          this.state = State.Fading;
          game.events.dispatch(new PsychicDominatorPhaseEvent(PsychicDominatorPhase.Fade, this.tile));
        }
        break;
      }
      case State.Fading:
        return game.currentTick >= this.fadeEndTick;
    }
    return false;
  }

  private computeFadeEndTick(game: PsychicDominatorGame<Tile>): number {
    const elapsed = game.currentTick - this.launchTick;
    const { ambientChangeRate, ambientChangeStep } = game.rules.audioVisual;
    const step = Math.trunc((ambientChangeStep ?? 0) * 100);
    const base = Math.trunc(game.map.getLighting().ambient * 100);
    const alternate = Math.trunc(game.map.getDominatorLighting().ambient * 100);
    if (!ambientChangeRate || step <= 0 || base === alternate) return game.currentTick;
    const interval = Math.max(1, game.map.getDominatorAmbientChangeRate());
    const elapsedSteps = Math.floor((elapsed - 1) / interval) + 1;
    const returnSteps = Math.min(elapsedSteps, Math.ceil(Math.abs(alternate - base) / step));
    return this.launchTick + 1 + (elapsedSteps + returnSteps - 1) * interval;
  }

  private strike(game: PsychicDominatorGame<Tile>): void {
    game.events.dispatch(new PsychicDominatorPhaseEvent(PsychicDominatorPhase.Strike, this.tile));
    const { dominatorDamage, dominatorWarhead, dominatorCaptureRange } = game.rules.general;
    if (dominatorWarhead) {
      const warhead = new Warhead(game.rules.getWarhead(dominatorWarhead));
      // The stock strike's source house comes from the active Lightning Storm slot.
      const stormOwner = this.getStormOwner?.();
      warhead.detonate(game, dominatorDamage, this.tile, 0,
        Coords.tile3dToWorld(this.tile.rx + 0.5, this.tile.ry + 0.5, this.tile.z),
        game.map.getTileZone(this.tile, true), undefined, { areaDamage: true }, stormOwner && { player: stormOwner },
        SpecialWarheadType.None, undefined, undefined, true);
    }

    const band = Math.max(0, Math.min(10, Math.trunc(dominatorCaptureRange)));
    const captured: DominatorVictim[] = [];
    for (let index = 0; index < captureCellCounts[band]; index++) {
      const [dx, dy] = nativeCellSpread[index];
      const tile = game.map.tiles.getByMapCoords(this.tile.rx + dx, this.tile.ry + dy);
      if (!tile) continue;
      for (const object of game.map.getGroundObjectsOnTile(tile)) {
        if (!object.isTechno() || object.isBuilding() || !object.isSpawned || object.isDestroyed || object.onBridge ||
            object.rules.immuneToPsionics || object.rules.balloonHover || object.zone === ZoneType.Air ||
            object.invulnerableTrait.isActive() || !object.mindControllableTrait) continue;
        object.mindControllableTrait.capturePermanently(this.owner, game);
        captured.push(object);
      }
    }
    for (let index = captured.length - 1; index >= 0; index--) game.queueAiHunt(captured[index]);
  }
}
