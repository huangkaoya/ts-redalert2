import { BuildStatus } from '../BuildStatus';
import type { IniFile } from '../../../data/IniFile';
import { NotifyTick } from './interface/NotifyTick';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { readDefaultSparkSystem, type SparkBurst } from '../../particle/sparkSystem';

/**
 * YR Robot Tank path: PoweredUnit= vehicles stay online only while their house
 * owns an operational PowersUnit= building for this type (Robot Control Center).
 */

export interface PoweredUnitBuilding {
  name: string;
  isDestroyed: boolean;
  isSpawned: boolean;
  buildStatus: BuildStatus;
  rules: { powersUnit?: string };
  poweredTrait?: { isPoweredOn(): boolean };
  warpedOutTrait?: { isActive(): boolean };
}

export interface PoweredUnitOwner {
  buildings: Iterable<PoweredUnitBuilding>;
}

export interface PoweredUnitObject {
  id: number;
  name: string;
  owner: PoweredUnitOwner;
  rules: { poweredUnit: boolean };
  position: { worldPosition: { x: number; y: number; z: number } };
  moveTrait: { setPowerDisabled(disabled: boolean): void };
  attackTrait?: { setPowerDisabled(disabled: boolean): void };
  unitOrderTrait: { clearOrders(): void; cancelAllTasks(): void };
}

export interface PoweredUnitGame {
  currentTick: number;
  generateRandomInt(minimum: number, maximum: number): number;
  rules: { getIni(): IniFile };
}

export type PoweredUnitSpark = SparkBurst;

let __export_PoweredUnitTrait: typeof PoweredUnitTrait;
class PoweredUnitTrait {
  offline = false;
  lastSpark: PoweredUnitSpark | undefined;

  isOffline(): boolean {
    return this.offline;
  }

  private hasPoweredCenter(object: PoweredUnitObject): boolean {
    for (const building of object.owner.buildings) {
      if (
        building.isSpawned && !building.isDestroyed &&
        building.buildStatus === BuildStatus.Ready &&
        building.rules.powersUnit?.toLowerCase() === object.name.toLowerCase() &&
        !building.warpedOutTrait?.isActive() &&
        (!building.poweredTrait || building.poweredTrait.isPoweredOn())
      ) {
        return true;
      }
    }
    return false;
  }

  private setOffline(object: PoweredUnitObject, offline: boolean): void {
    if (this.offline === offline) return;
    this.offline = offline;
    object.moveTrait.setPowerDisabled(offline);
    object.attackTrait?.setPowerDisabled(offline);
    if (offline) {
      object.unitOrderTrait.clearOrders();
      object.unitOrderTrait.cancelAllTasks();
    } else this.lastSpark = undefined;
  }

  [NotifySpawn.onSpawn](object: PoweredUnitObject): void {
    this.setOffline(object, !this.hasPoweredCenter(object));
  }

  [NotifyOwnerChange.onChange](object: PoweredUnitObject): void {
    this.setOffline(object, !this.hasPoweredCenter(object));
  }

  [NotifyTick.onTick](object: PoweredUnitObject, game: PoweredUnitGame): void {
    if (!object.rules.poweredUnit) return;
    this.setOffline(object, !this.hasPoweredCenter(object));
    if (!this.offline) return;
    const { x, y, z } = object.position.worldPosition;
    const phase = (Math.trunc(x / 10) + (Math.trunc(z / 10) << 16) + game.currentTick + object.id) | 0;
    if (phase % 30 !== 0) return;
    const offsetZ = game.generateRandomInt(-100, 100);
    const offsetX = game.generateRandomInt(-100, 100);
    const system = readDefaultSparkSystem(game.rules.getIni());
    if (!system) return;
    this.lastSpark = { x: x + offsetX, y, z: z + offsetZ, ...system };
  }

  dispose(): void {
    this.offline = false;
    this.lastSpark = undefined;
  }
}
__export_PoweredUnitTrait = PoweredUnitTrait;
export { __export_PoweredUnitTrait as PoweredUnitTrait };
