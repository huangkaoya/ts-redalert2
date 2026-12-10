import { Coords } from '../../../../game/Coords';
import { TextureUtils } from '../../../gfx/TextureUtils';
import { SpriteUtils } from '../../../gfx/SpriteUtils';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import { ShpTextureAtlas } from '../../builder/ShpTextureAtlas';
import { Palette } from '../../../../data/Palette';
import { Color } from '../../../../util/Color';
import { ShroudType } from '../../../../game/map/MapShroud';
import { BufferGeometryUtils } from '../../../gfx/BufferGeometryUtils';
import { PaletteBasicMaterial } from '../../../gfx/material/PaletteBasicMaterial';
import { Engine } from '../../../Engine';
import { runtimePerformanceMonitor } from '../../../../util/RuntimePerformanceMonitor';
import type {
  ShroudAtlas,
  ShroudAttribute,
  ShroudChange,
  ShroudCoord,
  ShroudGeometry,
  ShroudImageFinder,
  ShroudMaterial,
  ShroudObject,
  ShroudModel,
  ShroudThreeRuntime,
} from './MapShroudLayerTypes';
import type { MapLayerCamera } from './MapLayerTypes';

const cornerFrames = [[1, 32], [4, 33], [8, 34], [2, 35], [5, 36], [12, 37], [10, 38], [3, 39], [13, 40], [14, 41], [11, 42], [7, 43], [9, 44], [6, 45], [15, 46]].reduce<number[]>((frames, [corner, frame]) => { frames[corner] = frame; return frames; }, new Array(16).fill(undefined));
const cornerEdgeFrames = [[24, 16], [34, 17], [50, 18], [65, 19], [97, 20], [132, 21], [152, 22], [196, 23], [18, 24], [33, 25], [68, 26], [136, 27], [26, 28], [35, 29], [69, 30], [140, 31]].reduce<number[]>((frames, [corner, frame]) => { frames[corner] = frame; return frames; }, new Array(256).fill(undefined));
const edgeCornerMask = [0, 5, 12, 13, 10, 15, 14, 15, 3, 7, 15, 15, 11, 15, 15, 15];
const ThreeRuntime = THREE as never as ShroudThreeRuntime;

export class MapShroudLayer {
  private readonly disposables = new CompositeDisposable();
  private readonly needsIncrementalUpdate: ShroudCoord[] = [];
  private needsFullUpdate: ShroudChange['type'] | false = false;
  private target: ShroudObject | undefined;
  private uvAttribute!: ShroudAttribute;
  private uvElemsPerPiece!: number;
  private uvLookup!: Float32Array;
  private portraitUvLookup!: Float32Array;
  private portraitSampling = false;
  private readonly onShroudChange = (change: ShroudChange): void => {
    if (change.type === 'incremental') this.needsIncrementalUpdate.push(...change.coords);
    else this.needsFullUpdate = change.type;
  };

  constructor(private shroud: ShroudModel, private imageFinder: ShroudImageFinder, private camera: MapLayerCamera) {}

  get3DObject(): ShroudObject | undefined { return this.target; }

  create3DObject(): void {
    if (this.target) return;
    const target = this.target = new ThreeRuntime.Object3D();
    target.name = 'map_shroud_layer';
    target.matrixAutoUpdate = false;
    this.createTileObjects(target);
    this.shroud.onChange.subscribe(this.onShroudChange);
    this.disposables.add(() => this.shroud.onChange.unsubscribe(this.onShroudChange));
  }

  setShroud(shroud: ShroudModel): void {
    this.shroud.onChange.unsubscribe(this.onShroudChange);
    this.shroud = shroud;
    this.shroud.onChange.subscribe(this.onShroudChange);
    this.needsFullUpdate = 'full';
  }

  setPortraitSampling(enabled: boolean): void {
    if (enabled === this.portraitSampling) return;
    this.portraitSampling = enabled;
    if (this.target) {
      this.updateAllTiles();
      this.uvAttribute.needsUpdate = true;
    }
  }

  private createTileObjects(target: ShroudObject): void {
    const file = this.imageFinder.find(Engine.shroudFileName.split('.')[0], false);
    const atlas = new ShpTextureAtlas().fromShpFile(file);
    this.disposables.add(atlas);
    const palette = new Palette();
    const colors = [new Color(0, 0, 0), new Color(0, 0, 0)];
    for (let index = 0; index < 254; index++) { const value = Math.min(255, Math.floor(index / 125 * 255)); colors.push(new Color(value, value, value)); }
    palette.setColors(colors);
    const geometries: ShroudGeometry[] = [];
    const size = this.shroud.getSize();
    for (let sy = 0; sy < size.height; sy++) for (let sx = 0; sx < size.width; sx++) {
      const coords = { sx, sy };
      geometries.push(this.createTileGeometry(coords, atlas, this.getFrameNo(coords)));
    }
    const material = new PaletteBasicMaterial({ map: atlas.getTexture(), palette: TextureUtils.textureFromPalette(palette), alphaTest: .01, flatShading: true, transparent: true, depthTest: false, blending: ThreeRuntime.MultiplyBlending }) as ShroudMaterial;
    const geometry = BufferGeometryUtils.mergeBufferGeometries(geometries) as ShroudGeometry;
    if (geometry.getAttribute('position').count !== SpriteUtils.VERTICES_PER_SPRITE * geometries.length) throw new Error('Vertex count mismatch');
    this.uvAttribute = geometry.getAttribute('uv');
    this.uvElemsPerPiece = this.uvAttribute.count * this.uvAttribute.itemSize / geometries.length;
    this.uvLookup = new Float32Array(47 * this.uvElemsPerPiece);
    this.portraitUvLookup = new Float32Array(this.uvLookup.length);
    for (let frame = 0; frame < 47; frame++) {
      const item = SpriteUtils.createSpriteGeometry(this.getTileGeometryOptions(atlas, frame)) as unknown as ShroudGeometry;
      this.uvLookup.set(item.getAttribute('uv').array, frame * this.uvElemsPerPiece);
      this.writePortraitFrameUvs(atlas, frame);
    }
    if (this.portraitSampling) this.updateAllTiles();
    geometries.forEach((item) => item.dispose());
    const mesh = new ThreeRuntime.Mesh(geometry, material);
    mesh.renderOrder = 999999;
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    target.add(mesh);
    this.disposables.add(geometry, material);
  }

  private createTileGeometry(coords: ShroudCoord, atlas: ShroudAtlas, frame: number): ShroudGeometry {
    const world = this.shroud.shroudCoordsToWorld(coords);
    const position = Coords.tile3dToWorld(world.rx, world.ry, 0);
    const geometry = SpriteUtils.createSpriteGeometry(this.getTileGeometryOptions(atlas, frame)) as unknown as ShroudGeometry;
    return geometry.applyMatrix(new ThreeRuntime.Matrix4().makeTranslation(position.x, position.y, position.z));
  }

  private getTileGeometryOptions(atlas: ShroudAtlas, frame: number): Record<string, unknown> {
    return { texture: atlas.getTexture(), textureArea: atlas.getTextureArea(frame), flat: true, align: { x: 0, y: -1 }, camera: this.camera, scale: Coords.ISO_WORLD_SCALE };
  }

  private writePortraitFrameUvs(atlas: ShroudAtlas, frame: number): void {
    const area = atlas.getTextureArea(frame);
    const texture = atlas.getTexture().image;
    const left = area.x / texture.width;
    const bottom = 1 - (area.y + area.height) / texture.height;
    const scaleX = (area.width - 1) / area.width;
    const scaleY = (area.height - 1) / area.height;
    const start = frame * this.uvElemsPerPiece;
    // Atlas frames have no padding. Keep UVs inside the outer texel centers so
    // subpixel projection cannot sample an adjacent, differently shaded frame.
    // Geometry and the original landscape lookup remain byte-for-byte intact.
    for (let offset = start; offset < start + this.uvElemsPerPiece; offset += 2) {
      this.portraitUvLookup[offset] = left + 0.5 / texture.width + (this.uvLookup[offset] - left) * scaleX;
      this.portraitUvLookup[offset + 1] = bottom + 0.5 / texture.height + (this.uvLookup[offset + 1] - bottom) * scaleY;
    }
  }

  update(): void {
    const startedAt = runtimePerformanceMonitor.begin('shroudRender');
    try {
      if (this.needsFullUpdate) {
        runtimePerformanceMonitor.increment('shroudRenderFullUpdates');
        if (this.needsFullUpdate === 'cover' || this.needsFullUpdate === 'clear') this.toggleAllTiles(this.needsFullUpdate === 'cover' ? ShroudType.Unexplored : ShroudType.Explored);
        else { this.updateAllTiles(); this.needsIncrementalUpdate.length = 0; }
        this.uvAttribute.needsUpdate = true;
        this.needsFullUpdate = false;
      }
      if (this.needsIncrementalUpdate.length) {
        runtimePerformanceMonitor.increment('shroudRenderChangedTilesInput', this.needsIncrementalUpdate.length);
        const tiles = this.extendToAdjacentTiles(this.needsIncrementalUpdate);
        runtimePerformanceMonitor.increment('shroudRenderAdjacentTiles', tiles.length);
        this.updateTiles(tiles);
        this.uvAttribute.needsUpdate = true;
        this.needsIncrementalUpdate.length = 0;
      }
    } finally { runtimePerformanceMonitor.end('shroudRender', startedAt); }
  }

  private extendToAdjacentTiles(coords: ShroudCoord[]): ShroudCoord[] {
    const tiles = new Map<string, ShroudCoord>(); const size = this.shroud.getSize();
    for (const coord of coords) for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) {
      const sx = coord.sx + x, sy = coord.sy + y;
      if (sx >= 0 && sy >= 0 && sx < size.width && sy < size.height) tiles.set(sx + '_' + sy, { sx, sy });
    }
    return [...tiles.values()];
  }

  private updateTiles(coords: ShroudCoord[]): void { const size = this.shroud.getSize(); for (const coord of coords) this.updateTilePiece(coord.sx + coord.sy * size.width, this.getFrameNo(coord)); }
  private updateAllTiles(): void { const size = this.shroud.getSize(); for (let sy = 0; sy < size.height; sy++) for (let sx = 0; sx < size.width; sx++) this.updateTilePiece(sx + sy * size.width, this.getFrameNo({ sx, sy })); }
  private toggleAllTiles(type: number): void { const frame = type === ShroudType.Unexplored ? 15 : 0, lookup = this.portraitSampling ? this.portraitUvLookup : this.uvLookup, source = lookup.subarray(frame * this.uvElemsPerPiece, (frame + 1) * this.uvElemsPerPiece), size = this.shroud.getSize(); for (let index = 0; index < size.width * size.height; index++) this.uvAttribute.array.set(source, index * this.uvElemsPerPiece); }
  private updateTilePiece(index: number, frame: number): void { const lookup = this.portraitSampling ? this.portraitUvLookup : this.uvLookup; this.uvAttribute.array.set(lookup.subarray(frame * this.uvElemsPerPiece, (frame + 1) * this.uvElemsPerPiece), index * this.uvElemsPerPiece); }

  private getFrameNo(coords: ShroudCoord): number {
    if (this.shroud.getShroudTypeByShroudCoords(coords) === ShroudType.Unexplored) return 15;
    let edge = 0;
    if (this.hasShroudedNeighbour(coords, 0, -1)) edge += 1;
    if (this.hasShroudedNeighbour(coords, 1, 0)) edge += 2;
    if (this.hasShroudedNeighbour(coords, 0, 1)) edge += 4;
    if (this.hasShroudedNeighbour(coords, -1, 0)) edge += 8;
    let corners = 0;
    for (let x = -1; x <= 1; x += 2) for (let y = -1; y <= 1; y += 2) if (this.hasShroudedNeighbour(coords, x, y)) corners += 1 << (x + 1 + (y + 1 >> 1));
    if (corners > 0) {
      if (edge === 0) edge = cornerFrames[corners]!;
      else {
        const missingCorners = corners & ~edgeCornerMask[edge]!;
        if (missingCorners > 0) { const frame = cornerEdgeFrames[missingCorners + (edge << 4)]; if (frame === undefined) throw new Error(`Missing mapped corner frame number for cornerValue "${corners}",edgeFrameNo=${edge}`); edge = frame; }
      }
    }
    return edge;
  }

  private hasShroudedNeighbour(coords: ShroudCoord, x: number, y: number): boolean { return this.shroud.getShroudTypeByShroudCoords({ sx: coords.sx + x, sy: coords.sy + y }) === ShroudType.Unexplored; }
  dispose(): void { this.disposables.dispose(); }
}
