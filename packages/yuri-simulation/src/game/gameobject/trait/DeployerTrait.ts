import { StanceType } from '../infantry/StanceType';
import type { MapTilePosition3d } from '../../map/TileTypes';
import { NotifyTick } from './interface/NotifyTick';

export enum DeployFireState {
  None,
  PreparingToFire,
  FiringUp,
  Firing,
}

export interface DeployFireWeapon {
  rules: { areaFire: boolean; radLevel: number | undefined; fireOnce: boolean };
  getCooldownTicks(): number;
  resetCooldown(): void;
  fire(target: unknown, game: DeployerGame): void;
}
export interface DeployerObject {
  rules: { undeployDelay: number | undefined };
  art: { fireUp: number };
  isInfantry(): boolean;
  stance: StanceType;
  armedTrait?: { getDeployFireWeapon(): DeployFireWeapon | undefined };
  primaryWeapon: DeployFireWeapon | undefined;
  secondaryWeapon: DeployFireWeapon | undefined;
  ammo: number;
  isFiring: boolean;
  onBridge: boolean;
  tile: MapTilePosition3d;
}
export interface DeployerGame {
  map: { tileOccupation: { getBridgeOnTile(tile: MapTilePosition3d): unknown } };
  mapRadiationTrait: { getRadSiteLevel(tile: MapTilePosition3d): number | undefined };
  rules: { radiation: { radDurationMultiple: number; radLevelDelay: number } };
  createTarget(bridge: unknown, tile: MapTilePosition3d): unknown;
}

let __export_DeployerTrait: typeof a;
class a {
  gameObject: DeployerObject | undefined;
  deployed: boolean;
  deployFireDelay: number;
  deployFireState: DeployFireState;
  fireUpDelay: number;
  deployFireCount: number;
  deployWeapon: DeployFireWeapon | undefined;
  undeployDelay: number | undefined;
  landDeploymentFrame?: { image: string; frame: number };
  constructor(e: DeployerObject) {
    ((this.gameObject = e),
      (this.deployed = !1),
      (this.deployFireDelay = 0),
      (this.deployFireState = DeployFireState.None),
      (this.fireUpDelay = 0),
      (this.deployFireCount = 0));
  }
  isDeployed(): boolean {
    return this.deployed;
  }
  setDeployed(t: boolean): void {
    const wasDeployed = this.deployed;
    if ((this.deployed = t) !== wasDeployed) {
      const e = this.gameObject!;
      e.isInfantry() && (e.stance = t ? StanceType.Deployed : StanceType.None);
      if (t) {
        this.deployFireState = DeployFireState.PreparingToFire;
        const deployFireWeapon = this.gameObject!.armedTrait?.getDeployFireWeapon();
        this.deployWeapon = deployFireWeapon?.rules.areaFire ? deployFireWeapon : void 0;
        this.deployFireDelay =
          15 + ((deployFireWeapon === e.primaryWeapon ? e.secondaryWeapon : e.primaryWeapon)?.getCooldownTicks() ?? 0);
        this.deployFireCount = 0;
        this.undeployDelay = this.gameObject!.rules.undeployDelay || void 0;
      } else {
        this.deployFireState === DeployFireState.FiringUp && (e.isFiring = !1);
        this.deployFireState = DeployFireState.None;
        this.deployWeapon = void 0;
      }
    }
  }
  toggleDeployed(): void {
    this.setDeployed(!this.isDeployed());
  }
  [NotifyTick.onTick](e: DeployerObject, t: DeployerGame): void {
    if (
      void 0 !== this.undeployDelay &&
      (0 < this.undeployDelay && this.undeployDelay--,
      this.undeployDelay <= 0 && [DeployFireState.None, DeployFireState.PreparingToFire].includes(this.deployFireState))
    )
      return ((this.undeployDelay = void 0), void this.setDeployed(!1));
    if (this.deployWeapon && this.deployFireState !== DeployFireState.None) {
      if (this.deployFireState === DeployFireState.PreparingToFire) {
        if (0 < this.deployFireDelay-- || 0 === e.ammo) return;
        if (0 < this.computeDeployFireCooldown(this.deployWeapon, t)) return;
        ((this.fireUpDelay = Math.max(1, e.art.fireUp)), (this.deployFireState = DeployFireState.FiringUp));
      }
      if (this.deployFireState === DeployFireState.FiringUp) {
        if (((e.isFiring = !0), 0 < this.fireUpDelay--)) return;
        this.deployFireState = DeployFireState.Firing;
      }
      let i: unknown;
      this.deployFireState === DeployFireState.Firing &&
        ((e.isFiring = !1),
        (i = e.onBridge ? t.map.tileOccupation.getBridgeOnTile(e.tile) : void 0),
        this.deployWeapon.fire(t.createTarget(i, e.tile), t),
        this.deployFireCount++,
        (this.deployWeapon === e.primaryWeapon ? e.secondaryWeapon : e.primaryWeapon)?.resetCooldown(),
        this.deployWeapon.rules.fireOnce
          ? ((this.deployFireState = DeployFireState.None), (this.deployWeapon = void 0))
          : (this.deployFireState = DeployFireState.PreparingToFire));
    }
  }
  computeDeployFireCooldown(t: DeployFireWeapon, i: DeployerGame): number {
    if (t.rules.radLevel && t.rules.areaFire) {
      let r = i.mapRadiationTrait.getRadSiteLevel(this.gameObject!.tile);
      if (!r) return 0;
      const s = i.rules.radiation;
      let e = Math.max(0, r * s.radDurationMultiple - s.radLevelDelay);
      return (
        1 === this.deployFireCount &&
          ((r = s.radDurationMultiple * t.rules.radLevel), (e = Math.max(0, e - Math.floor(0.25 * r)))),
        e
      );
    }
    return t.getCooldownTicks();
  }
  getHash(): number {
    return this.deployed ? 1 : 0;
  }
  debugGetState(): { deployed: boolean } {
    return {
      deployed: this.deployed,
    };
  }
  dispose(): void {
    this.gameObject = void 0;
  }
}
__export_DeployerTrait = a;
export { __export_DeployerTrait as DeployerTrait };
