import { Coords } from '../../Coords';
import { GameSpeed } from '../../GameSpeed';
import { RangeHelper, type RangeTileOccupation } from '../unit/RangeHelper';
import type { MapTilePosition3d } from '../../map/TileTypes';
import type { LowPowerTrait } from '../../player/trait/PowerTrait';
import { NotifyTick } from './interface/NotifyTick';
import { NotifyWarpChange } from './interface/NotifyWarpChange';

export interface PsychicTargetObject {
  id: number;
  tile: MapTilePosition3d;
}
export interface PsychicTarget {
  obj?: PsychicTargetObject;
  tile: MapTilePosition3d & { id: number };
  getWorldCoords(): ThreeVector3Like;
}
export interface PsychicPathNode {
  tile: MapTilePosition3d;
  onBridge: PsychicTargetObject | undefined;
}
export interface PsychicTargetLinesConfig {
  target?: PsychicTargetObject;
  pathNodes: PsychicPathNode[];
}
export interface PsychicDetectionSource {
  id: number;
  owner: PsychicDetectorPlayer;
  position: { worldPosition: ThreeVector3Like };
  attackTrait?: { currentTarget?: PsychicTarget };
  isUnit(): boolean;
  unitOrderTrait: { targetLinesConfig?: PsychicTargetLinesConfig };
}
export interface PsychicDetectorPlayer {
  color: { asHex(): number | string };
  powerTrait?: LowPowerTrait;
  getOwnedObjects(): PsychicDetectionSource[];
}
export interface PsychicDetectorObject {
  owner: PsychicDetectorPlayer;
  tile: MapTilePosition3d;
}
export interface PsychicDetectionLine {
  source: PsychicDetectionSource;
  target: PsychicTarget;
}
export interface PsychicDetectorGame {
  map: { tileOccupation: RangeTileOccupation };
  alliances: { areAllied(first: PsychicDetectorPlayer, second: PsychicDetectorPlayer): boolean };
  getCombatants(): PsychicDetectorPlayer[];
  createTarget(object: PsychicTargetObject | undefined, tile: MapTilePosition3d): PsychicTarget;
}

const scanInterval = GameSpeed.BASE_TICKS_PER_SECOND;

let __export_PsychicDetectorTrait: typeof n;
class n {
  radiusTiles: number;
  detectionLines: PsychicDetectionLine[];
  nextScan: number;
  constructor(e: number) {
    ((this.radiusTiles = e), (this.detectionLines = []), (this.nextScan = scanInterval));
  }
  [NotifyTick.onTick](e: PsychicDetectorObject, t: PsychicDetectorGame): void {
    e.owner.powerTrait?.isLowPower()
      ? this.disable()
      : (0 < this.nextScan && this.nextScan--,
        this.nextScan <= 0 && ((this.nextScan = scanInterval), (this.detectionLines = this.scan(e, t))));
  }
  [NotifyWarpChange.onChange](_e: PsychicDetectorObject, _t: PsychicDetectorGame, i: boolean): void {
    i && this.disable();
  }
  disable(): void {
    this.detectionLines.length && ((this.detectionLines = []), (this.nextScan = 0));
  }
  scan(t: PsychicDetectorObject, i: PsychicDetectorGame): PsychicDetectionLine[] {
    const e = i.getCombatants().filter((e) => e !== t.owner && !i.alliances.areAllied(t.owner, e));
    const r: PsychicDetectionLine[] = [];
    const s = new RangeHelper(i.map.tileOccupation);
    const isInRadius = (location: MapTilePosition3d | PsychicTargetObject) =>
      s.distance2(location, t) / Coords.LEPTONS_PER_TILE <= this.radiusTiles;
    for (const a of e)
      for (const c of a.getOwnedObjects())
        if (c.attackTrait?.currentTarget) {
          const n = c.attackTrait.currentTarget;
          isInRadius(n.obj ?? n.tile) && r.push({ source: c, target: n });
        } else if (c.isUnit() && c.unitOrderTrait.targetLinesConfig) {
          const o = c.unitOrderTrait.targetLinesConfig;
          if (o.target) {
            isInRadius(o.target) &&
              r.push({
                source: c,
                target: i.createTarget(o.target, o.target.tile),
              });
          } else {
            const pathNode = c.unitOrderTrait.targetLinesConfig.pathNodes[0];
            pathNode &&
              isInRadius(pathNode.tile) &&
              r.push({
                source: c,
                target: i.createTarget(pathNode.onBridge, pathNode.tile),
              });
          }
        }
    return r;
  }
}
__export_PsychicDetectorTrait = n;
export { __export_PsychicDetectorTrait as PsychicDetectorTrait };
