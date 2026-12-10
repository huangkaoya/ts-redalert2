import { MapLighting } from '../data/map/MapLighting';
import { CompositeDisposable } from '../util/disposable/CompositeDisposable';
import { EventDispatcher } from '../util/event';
import { LightingType } from './type/LightingType';
import type { LightingTile, TileLight } from './LightingTypes';

export interface MapLightingSource {
  getAmbient(): MapLighting;
  onChange: { subscribe(listener: (lighting: MapLighting) => void): void; unsubscribe(listener: (lighting: MapLighting) => void): void };
}

const sharedTileTint: ThreeVector3Like = new THREE.Vector3();

let __export_Lighting: typeof n;
class n<Tile extends LightingTile = LightingTile> {
  baseAmbient: MapLighting;
  ambientOverride: MapLighting | undefined;
  tileLights: Map<Tile, Set<TileLight>>;
  disposables: CompositeDisposable;
  private _onChange: EventDispatcher<unknown, n<Tile>>;

  get onChange() {
    return this._onChange.asEvent();
  }

  get mapLighting(): MapLighting {
    return this.ambientOverride ?? this.baseAmbient;
  }

  constructor(source?: MapLightingSource) {
    ((this.baseAmbient = new MapLighting()),
      (this.tileLights = new Map()),
      (this.disposables = new CompositeDisposable()),
      (this._onChange = new EventDispatcher()),
      source &&
        (this.baseAmbient.copy(source.getAmbient()),
        (() => {
          const listener = (lighting: MapLighting) => {
            (this.baseAmbient.copy(lighting), this._onChange.dispatch(this, undefined));
          };
          (source.onChange.subscribe(listener), this.disposables.add(() => source.onChange.unsubscribe(listener)));
        })()));
  }

  forceUpdate(tiles: Tile[]): void {
    this._onChange.dispatch(this, tiles);
  }

  applyAmbientOverride(ambientOverride: MapLighting | undefined): void {
    ((this.ambientOverride = ambientOverride), this._onChange.dispatch(this, undefined));
  }

  getBaseAmbient(): MapLighting {
    return new MapLighting().copy(this.baseAmbient);
  }

  addTileLight(tile: Tile, light: TileLight): void {
    (this.tileLights.has(tile) || this.tileLights.set(tile, new Set()), this.tileLights.get(tile)!.add(light));
  }

  removeTileLight(tile: Tile, light: TileLight): void {
    const lights = this.tileLights.get(tile);
    lights && (lights.delete(light), lights.size || this.tileLights.delete(tile));
  }

  compute(type: LightingType, tile: Tile, zOffset = 0): ThreeVector3Like {
    return type === LightingType.None
      ? new THREE.Vector3(1, 1, 1)
      : this.computeTint(type)
          .add(this.computeTileTint(tile, type, sharedTileTint))
          .multiplyScalar(this.getAmbientIntensity() + this.computeNoAmbient(type, tile, zOffset));
  }

  computeNoAmbient(type: LightingType, tile: Tile, zOffset = 0): number {
    return this.computeLevel(type, tile.z + zOffset) + this.computeTileLightIntensity(tile);
  }

  computeLevel(type: LightingType, elevation: number): number {
    return type >= LightingType.Level ? this.mapLighting.level * elevation : 0;
  }

  computeTint(type: LightingType): ThreeVector3Like {
    let red = 1;
    let green = 1;
    let blue = 1;
    return (
      (type >= LightingType.Full || this.mapLighting.forceTint) &&
        ((red = this.mapLighting.red), (green = this.mapLighting.green), (blue = this.mapLighting.blue)),
      new THREE.Vector3(red, green, blue)
    );
  }

  computeTileTint(tile: Tile, type: LightingType, target: ThreeVector3Like = new THREE.Vector3()): ThreeVector3Like {
    let red = 0;
    let green = 0;
    let blue = 0;
    if (type >= LightingType.Full) {
      const lights = this.tileLights.get(tile);
      if (lights?.size) for (const light of lights) ((red += light.red), (green += light.green), (blue += light.blue));
    }
    return target.set(red, green, blue);
  }

  computeTileLightIntensity(tile: Tile): number {
    let intensity = 0;
    const lights = this.tileLights.get(tile);
    if (lights?.size) for (const light of lights) intensity += light.intensity;
    return intensity;
  }

  getAmbientIntensity(): number {
    // The native cell's base scalar subtracts Ground from the current ambient.
    // Terrain and SHPs sample it directly. Voxels get it through scene lights.
    return this.mapLighting.ambient - this.mapLighting.ground;
  }

  dispose(): void {
    this.disposables.dispose();
  }
}
__export_Lighting = n;
export { __export_Lighting as Lighting };
