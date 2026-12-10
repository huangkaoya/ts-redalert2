import { EventType } from './EventType';
import type { MapTilePosition3d } from '../map/TileTypes';

export enum PsychicDominatorPhase {
  Strike,
  Fade,
  Start,
}

export class PsychicDominatorPhaseEvent<Tile extends MapTilePosition3d = MapTilePosition3d> {
  readonly type = EventType.PsychicDominatorPhase;

  constructor(readonly phase: PsychicDominatorPhase, readonly tile: Tile) {}
}
