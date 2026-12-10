import { GameSpeed } from '../../GameSpeed';
import { NotifyTick } from './interface/NotifyTick';

export enum GateState {
  Closed,
  Opening,
  Open,
  Closing,
}

export interface GateBuilding {
  art: { gateStages: number };
  rules: { deployTime: number; gateCloseDelay: number };
  tile?: { rx: number; ry: number };
}

export interface GateGame {
  currentTick: number;
  areFriendly?(left: object, right: object): boolean;
  getAllPlayers?(): Array<{
    getOwnedObjects(): Array<{
      isAircraft?(): boolean;
      isDestroyed?: boolean;
      isSpawned?: boolean;
      isUnit?(): boolean;
      tile?: { rx: number; ry: number };
    }>;
  }>;
  map?: {
    tileOccupation: {
      calculateTilesForGameObject(
        tile: { rx: number; ry: number },
        object: GateBuilding,
      ): Array<{ rx: number; ry: number }>;
    };
  };
}

/**
 * Runtime state for RA2 gates. GateStages is the highest source SHP stage, so
 * a value of 9 addresses ten frames (0..9); the second ten-frame bank is the
 * damaged animation. DeployTime and GateCloseDelay are expressed in minutes.
 */
export class GateTrait {
  readonly gateStages: number;
  readonly transitionTicks: number;
  readonly closeDelayTicks: number;
  state = GateState.Closed;
  stage = 0;
  private transitionStartedTick = 0;
  private lastOpenRequestTick = Number.NEGATIVE_INFINITY;

  constructor(building: GateBuilding) {
    this.gateStages = Math.max(0, Math.floor(building.art.gateStages));
    this.transitionTicks = Math.max(
      1,
      Math.round(60 * Math.max(0, building.rules.deployTime) * GameSpeed.BASE_TICKS_PER_SECOND),
    );
    this.closeDelayTicks = Math.max(
      0,
      Math.round(60 * Math.max(0, building.rules.gateCloseDelay) * GameSpeed.BASE_TICKS_PER_SECOND),
    );
  }

  requestOpen(currentTick: number): void {
    this.lastOpenRequestTick = currentTick;
    if (this.state === GateState.Closed) {
      this.state = GateState.Opening;
      this.transitionStartedTick = currentTick;
    } else if (this.state === GateState.Closing) {
      this.state = GateState.Opening;
      this.transitionStartedTick = currentTick - Math.round(
        (this.stage / Math.max(1, this.gateStages)) * this.transitionTicks,
      );
    }
  }

  isPassable(): boolean {
    return this.state === GateState.Open;
  }

  getFrame(damaged: boolean): number {
    return this.stage + (damaged ? this.gateStages + 1 : 0);
  }

  [NotifyTick.onTick](building: GateBuilding, game: GateGame): void {
    if (this.hasFriendlyGroundUnitNearby(building, game)) this.requestOpen(game.currentTick);
    switch (this.state) {
      case GateState.Opening: {
        const elapsed = Math.max(0, game.currentTick - this.transitionStartedTick);
        if (elapsed >= this.transitionTicks) {
          this.stage = this.gateStages;
          this.state = GateState.Open;
          this.lastOpenRequestTick = game.currentTick;
        } else {
          this.stage = Math.min(
            this.gateStages,
            Math.floor((elapsed * this.gateStages) / this.transitionTicks),
          );
        }
        break;
      }
      case GateState.Open:
        if (game.currentTick - this.lastOpenRequestTick >= this.closeDelayTicks) {
          this.state = GateState.Closing;
          this.transitionStartedTick = game.currentTick;
        }
        break;
      case GateState.Closing: {
        const elapsed = Math.max(0, game.currentTick - this.transitionStartedTick);
        if (elapsed >= this.transitionTicks) {
          this.stage = 0;
          this.state = GateState.Closed;
        } else {
          this.stage = Math.max(
            0,
            this.gateStages - Math.floor((elapsed * this.gateStages) / this.transitionTicks),
          );
        }
        break;
      }
      case GateState.Closed:
      default:
        break;
    }
  }

  private hasFriendlyGroundUnitNearby(building: GateBuilding, game: GateGame): boolean {
    if (!building.tile || !game.getAllPlayers || !game.areFriendly) return false;
    const foundation = game.map?.tileOccupation.calculateTilesForGameObject(building.tile, building) ?? [building.tile];
    return game.getAllPlayers().some((player) => player.getOwnedObjects().some((candidate) => {
      if (
        candidate.isUnit?.() !== true || candidate.isAircraft?.() === true ||
        candidate.isSpawned !== true || candidate.isDestroyed === true || !candidate.tile ||
        !game.areFriendly!(building, candidate)
      ) return false;
      return foundation.some((tile) =>
        Math.max(Math.abs(tile.rx - candidate.tile!.rx), Math.abs(tile.ry - candidate.tile!.ry)) <= 2);
    }));
  }

  debugGetState(): Record<string, unknown> {
    return {
      closeDelayTicks: this.closeDelayTicks,
      gateStages: this.gateStages,
      passable: this.isPassable(),
      stage: this.stage,
      state: GateState[this.state],
      transitionTicks: this.transitionTicks,
    };
  }
}
