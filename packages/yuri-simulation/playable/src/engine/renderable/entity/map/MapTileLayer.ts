import { Coords } from '../../../../game/Coords';
import type { IndexedBitmap } from '../../../../data/Bitmap';
import { getRandomInt } from '../../../../util/math';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import { BufferGeometryUtils } from '../../../gfx/BufferGeometryUtils';
import { SpriteUtils } from '../../../gfx/SpriteUtils';
import { TextureUtils } from '../../../gfx/TextureUtils';
import { TmpDrawable, getTmpDrawableDimensions } from '../../../gfx/drawable/TmpDrawable';
import { PaletteBasicMaterial } from '../../../gfx/material/PaletteBasicMaterial';
import { TextureAtlas } from '../../../gfx/TextureAtlas';
import { LightingType } from '../../../type/LightingType';
import { Anim } from '../Anim';
import type { MapLayerTile } from './MapLayerTypes';
import { ViewportResidentTiles, type ResidentTileBounds, type ResidentTileChunk, type ViewportResidencyCamera } from './ViewportResidentTiles';
import type { ViewportResourceLease } from '../../../ViewportEntityResidency';
import {
  type MapTileLayerArt,
  type MapTileLayerBufferAttribute,
  type MapTileLayerDependencies,
  type MapTileLayerGeometry,
  type MapTileLayerLighting,
  type MapTileLayerMap,
  type MapTileLayerMaterial,
  type MapTileLayerObject,
  type MapTileLayerTheater,
  type MapTileLayerThreeRuntime,
  type MapTileLayerTile,
  type MapTmpImage,
  type MapTileLayerOptions,
  type PreparedMapTileImage,
} from './MapTileLayerTypes';

const ThreeRuntime = THREE as never as MapTileLayerThreeRuntime;

export class MapTileLayer {
  private readonly theater: MapTileLayerTheater;
  private readonly art: MapTileLayerArt;
  private readonly imageFinder: MapTileLayerDependencies['imageFinder'];
  private readonly camera: MapTileLayerDependencies['camera'];
  private readonly debugFrame: MapTileLayerDependencies['debugFrame'];
  private readonly gameSpeed: MapTileLayerDependencies['gameSpeed'];
  private readonly worldSound: MapTileLayerDependencies['worldSound'];
  private readonly lighting: MapTileLayerLighting;
  private readonly useSpriteBatching: boolean;
  private readonly tileIndexes: Map<MapLayerTile, number>;
  private readonly tileAnimLightMultsByTile: Map<MapLayerTile, ThreeVector3Like>;
  private readonly disposables: CompositeDisposable;
  private readonly allTiles: MapTileLayerTile[];
  private target: MapTileLayerObject | undefined;
  private anims: Anim[] = [];
  private colorMultAttribute!: MapTileLayerBufferAttribute;
  private viewportTiles: ViewportResidentTiles<MapTileLayerTile> | undefined;
  private preparedTileImages: ReadonlyMap<MapTileLayerTile, PreparedMapTileImage> | undefined;
  private readonly residentChunks = new Map<ResidentTileChunk<MapTileLayerTile>, true>();
  private residentLayer: MapTileLayer | undefined;
  private residentLease: ViewportResourceLease | undefined;
  private preparation: AbortController | undefined;
  private residencyGeneration = 0;
  private disposed = false;

  constructor(
    map: MapTileLayerMap,
    theater: MapTileLayerTheater,
    art: MapTileLayerArt,
    imageFinder: MapTileLayerDependencies['imageFinder'],
    camera: MapTileLayerDependencies['camera'],
    debugFrame: MapTileLayerDependencies['debugFrame'],
    gameSpeed: MapTileLayerDependencies['gameSpeed'],
    worldSound: MapTileLayerDependencies['worldSound'],
    lighting: MapTileLayerLighting,
    useSpriteBatching: boolean,
    private readonly options?: MapTileLayerOptions,
  ) {
    this.theater = theater;
    this.art = art;
    this.imageFinder = imageFinder;
    this.camera = camera;
    this.debugFrame = debugFrame;
    this.gameSpeed = gameSpeed;
    this.worldSound = worldSound;
    this.lighting = lighting;
    this.useSpriteBatching = useSpriteBatching;
    this.tileIndexes = new Map();
    this.tileAnimLightMultsByTile = new Map();
    this.disposables = new CompositeDisposable();
    this.theater = theater;
    this.camera = camera;
    this.allTiles = map.tiles.getAll();
  }

  get3DObject(): MapTileLayerObject | undefined { return this.target; }

  create3DObject(): void {
    let target = this.get3DObject();
    if (target) return;
    target = new ThreeRuntime.Object3D();
    target.name = 'map_tile_layer';
    target.matrixAutoUpdate = false;
    this.target = target;
    if (this.options?.kind === 'viewport') {
      this.prepareViewportTiles();
      if (!this.options.resources) this.createTileAnimations(target);
    } else this.createTileObjects(target);
  }

  private prepareViewportTiles(): void {
    // Match the original ordering before getTmpFile consumes Math.random;
    // creating the palette texture may itself allocate a Three UUID.
    TextureUtils.textureFromPalette(this.theater.isoPalette);
    const prepared = new Map<MapTileLayerTile, PreparedMapTileImage>();
    const boundsByImage = new Map<MapTmpImage, ResidentTileBounds>();
    for (const tile of this.allTiles) {
      const tileSet = this.theater.tileSets.getTile(tile.tileNum);
      if (!tileSet) throw new Error(`Tile set ${tile.tileNum} not found`);
      const file = tileSet.getTmpFile(tile.subTile, getRandomInt);
      const image = file?.images[tile.subTile];
      if (!file || !image) throw new Error(`Missing tmp image for tile rx,ry=${tile.rx},${tile.ry}`);
      prepared.set(tile, { image, file });
    }
    // Preserve the original random-choice order. Bounds need only one temporary
    // sprite per unique image, never a decoded full-map atlas or tile geometry.
    for (const { image, file } of prepared.values()) {
      if (boundsByImage.has(image)) continue;
      const dimensions = getTmpDrawableDimensions(image, file.blockWidth, file.blockHeight);
      // TextureAtlas includes its even-pixel padding in the sprite rectangle.
      const width = dimensions.width + dimensions.width % 2;
      const height = dimensions.height + dimensions.height % 2;
      const geometry = SpriteUtils.createSpriteGeometry({
        texture: { image: { width, height } },
        textureArea: { x: 0, y: 0, width, height },
        align: { x: 0, y: -1 },
        offset: { x: -dimensions.offsetX, y: -dimensions.offsetY },
        camera: this.camera,
        scale: Coords.ISO_WORLD_SCALE,
      });
      const positions = geometry.getAttribute('position');
      const minimum = { x: Infinity, y: Infinity, z: Infinity };
      const maximum = { x: -Infinity, y: -Infinity, z: -Infinity };
      for (let vertex = 0; vertex < positions.count; vertex++) {
        const point = { x: positions.getX(vertex), y: positions.getY(vertex), z: positions.getZ(vertex) };
        for (const axis of ['x', 'y', 'z'] as const) {
          minimum[axis] = Math.min(minimum[axis], point[axis]);
          maximum[axis] = Math.max(maximum[axis], point[axis]);
        }
      }
      geometry.dispose();
      boundsByImage.set(image, { minimum, maximum });
    }
    this.preparedTileImages = prepared;
    this.viewportTiles = new ViewportResidentTiles<MapTileLayerTile>(
      { forEach: callback => this.allTiles.forEach(callback) },
      0,
      tile => {
        const entry = prepared.get(tile);
        if (!entry) throw new Error('Missing prepared tile image');
        const bounds = boundsByImage.get(entry.image);
        if (!bounds) throw new Error('Missing prepared tile bounds');
        const world = Coords.tile3dToWorld(tile.rx, tile.ry, tile.z);
        return {
          minimum: { x: Math.fround(bounds.minimum.x + world.x), y: Math.fround(bounds.minimum.y + world.y), z: Math.fround(bounds.minimum.z + world.z) },
          maximum: { x: Math.fround(bounds.maximum.x + world.x), y: Math.fround(bounds.maximum.y + world.y), z: Math.fround(bounds.maximum.z + world.z) },
        };
      },
    );
  }

  refreshViewport(camera: ViewportResidencyCamera): void {
    if (this.options?.kind !== 'viewport') return;
    const target = this.target;
    const viewportTiles = this.viewportTiles;
    const prepared = this.preparedTileImages;
    if (!target || !viewportTiles || !prepared) throw new Error('Map tiles must be created before refreshing their viewport');
    const selected = viewportTiles.select(camera, target, this.residentChunks);
    if (!selected || (selected.size === this.residentChunks.size && [...selected].every(chunk => this.residentChunks.has(chunk)))) return;
    const generation = ++this.residencyGeneration;
    this.preparation?.abort();
    this.preparation = undefined;
    this.releaseResidentLayer();
    this.residentChunks.clear();
    if (!selected.size) return;
    const selectedTiles = new Set([...selected].flatMap(chunk => chunk.tiles));
    const tiles = this.allTiles.filter(tile => selectedTiles.has(tile));
    for (const chunk of selected) this.residentChunks.set(chunk, true);
    const resources = this.options.resources;
    if (resources) {
      const controller = this.preparation = new AbortController();
      const files = new Set(tiles.map(tile => {
        const entry = prepared.get(tile);
        if (!entry) throw new Error('Missing prepared viewport TMP file');
        return entry.file;
      }));
      void resources.prepareTiles(files, controller.signal).then(lease => {
        if (this.disposed || controller.signal.aborted || generation !== this.residencyGeneration) {
          lease.release();
          return;
        }
        this.residentLease = lease;
        try {
          this.createResidentLayer(target, tiles, prepared);
          lease.finishMount();
        } catch (error) {
          this.releaseResidentLayer();
          resources.onTileError(error);
        }
      }, error => {
        if (!controller.signal.aborted && !this.disposed && generation === this.residencyGeneration) resources.onTileError(error);
      }).finally(() => {
        if (this.preparation === controller) this.preparation = undefined;
      });
    } else this.createResidentLayer(target, tiles, prepared);
  }

  private createResidentLayer(
    target: MapTileLayerObject,
    tiles: MapTileLayerTile[],
    prepared: ReadonlyMap<MapTileLayerTile, PreparedMapTileImage>,
  ): void {
    const layer = new MapTileLayer(
      { tiles: { getAll: () => tiles } },
      this.theater, this.art, this.imageFinder, this.camera, this.debugFrame,
      this.gameSpeed, this.worldSound, this.lighting, this.useSpriteBatching,
      { kind: 'prepared', images: prepared, resources: this.options?.resources },
    );
    try {
      layer.create3DObject();
    } catch (error) {
      layer.dispose();
      throw error;
    }
    target.add(layer.get3DObject());
    this.residentLayer = layer;
  }

  private createTileObjects(target: MapTileLayerObject): void {
    const drawables = new Map<MapTmpImage, IndexedBitmap>();
    const imagesByTile = new Map<MapTileLayerTile, MapTmpImage>();
    const palette = this.theater.isoPalette;
    const paletteTexture = TextureUtils.textureFromPalette(palette);
    const tileSets = this.theater.tileSets;
    for (const tile of this.allTiles) {
      const prepared = this.options?.kind === 'prepared' ? this.options.images.get(tile) : undefined;
      if (this.options?.kind === 'prepared' && !prepared) throw new Error('Missing prepared tile image');
      const tileSet = prepared ? undefined : tileSets.getTile(tile.tileNum);
      if (!prepared && !tileSet) return;
      const tmpFile = prepared ? prepared.file : tileSet!.getTmpFile(tile.subTile, getRandomInt);
      if (!tmpFile || tile.subTile >= tmpFile.images.length) return;
      const image = prepared ? prepared.image : tmpFile.images[tile.subTile]!;
      imagesByTile.set(tile, image);
      if (!drawables.get(image)) drawables.set(image, new TmpDrawable().draw(image, tmpFile.blockWidth, tmpFile.blockHeight));
    }
    const atlas = new TextureAtlas();
    const atlasImages: IndexedBitmap[] = [];
    drawables.forEach((image) => { atlasImages.push(image); });
    atlas.pack(atlasImages);
    this.disposables.add(atlas);

    const geometries = [];
    const lightMultipliers: number[] = [];
    for (let tileIndex = 0, tileCount = this.allTiles.length; tileIndex < tileCount; tileIndex++) {
      const tile = this.allTiles[tileIndex]!;
      const image = imagesByTile.get(tile);
      if (!image) throw new Error(`Missing tmp image for tile rx,ry=${tile.rx},` + tile.ry);
      let offsetX = 0;
      let offsetY = 0;
      if (image.hasExtraData) {
        offsetX += Math.max(0, image.x - image.extraX);
        offsetY += Math.max(0, image.y - image.extraY);
      }
      const worldPosition = Coords.tile3dToWorld(tile.rx, tile.ry, tile.z);
      const drawable = drawables.get(image)!;
      const geometry = SpriteUtils.createSpriteGeometry({
        texture: atlas.getTexture(),
        textureArea: atlas.getImageRect(drawable),
        align: { x: 0, y: -1 },
        offset: { x: -offsetX, y: -offsetY },
        camera: this.camera,
        scale: Coords.ISO_WORLD_SCALE,
      }) as unknown as MapTileLayerGeometry;
      geometry.applyMatrix(new ThreeRuntime.Matrix4().makeTranslation(worldPosition.x, worldPosition.y, worldPosition.z));
      geometries.push(geometry);
      const light = this.lighting.compute(LightingType.Full, tile);
      lightMultipliers.push(light.x, light.y, light.z);
      this.tileIndexes.set(tile, tileIndex);
    }
    const material = new PaletteBasicMaterial({ map: atlas.getTexture(), palette: paletteTexture, alphaTest: 0.5, flatShading: true, useVertexColorMult: true }) as MapTileLayerMaterial;
    const geometry = BufferGeometryUtils.mergeBufferGeometries(geometries) as MapTileLayerGeometry;
    const vertexCount = geometry.getAttribute('position').count;
    if (vertexCount !== (SpriteUtils.VERTICES_PER_SPRITE * lightMultipliers.length) / 3) throw new Error('Vertex count mismatch');
    const colorMultipliers = new Float32Array(4 * vertexCount);
    this.updateColorMultBuffer(lightMultipliers, colorMultipliers);
    const colorMultAttribute = new ThreeRuntime.BufferAttribute(colorMultipliers, 4);
    geometry.addAttribute('vertexColorMult', colorMultAttribute);
    this.colorMultAttribute = colorMultAttribute;
    geometries.forEach((spriteGeometry) => spriteGeometry.dispose());
    const mesh = new ThreeRuntime.Mesh(geometry, material);
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    target.add(mesh);
    this.disposables.add(geometry, material);

    if (this.options?.kind !== 'prepared' || this.options.resources) this.createTileAnimations(target);
  }

  private createTileAnimations(target: MapTileLayerObject): void {
    const tileSets = this.theater.tileSets;
    const palette = this.theater.isoPalette;
    const anims: Anim[] = [];
    for (const tile of this.allTiles) {
      const tileSet = tileSets.getTile(tile.tileNum);
      if (!tileSet) return;
      const animation = tileSet.getAnimation();
      if (animation && tile.subTile === animation.subTile) {
        const extraLight = this.lighting.compute(LightingType.Full, tile).addScalar(-1);
        this.tileAnimLightMultsByTile.set(tile, extraLight);
        const anim = new Anim(
          animation.name,
          this.art.getAnimation(animation.name),
          { x: animation.offsetX, y: animation.offsetY + (Coords.ISO_TILE_SIZE + 1) / 2 },
          this.imageFinder,
          this.theater,
          this.camera,
          this.debugFrame,
          this.gameSpeed,
          this.useSpriteBatching,
          extraLight,
          this.worldSound,
          palette,
          this.options?.resources ? {
            prepare: signal => this.options!.resources!.prepareAnimation(animation.name, signal),
            onError: error => this.options!.resources!.onAnimationError(error, animation.name),
          } : undefined,
        );
        const position = Coords.tile3dToWorld(tile.rx, tile.ry, tile.z);
        anim.setPosition(position);
        anim.create3DObject();
        anims.push(anim);
        target.add(anim.get3DObject());
        this.disposables.add(anim);
      }
    }
    this.anims = anims;
  }

  update(time: number): void {
    this.residentLayer?.update(time);
    for (const anim of this.anims) anim.update(time);
  }

  updateLighting(tiles?: Iterable<MapLayerTile | MapTileLayerTile>): void {
    if (this.options?.kind === 'viewport') {
      const changed = tiles ? [...tiles] : undefined;
      this.residentLayer?.updateLighting(changed);
      if (changed) {
        for (const tile of changed) this.tileAnimLightMultsByTile.get(tile)?.copy(this.lighting.compute(LightingType.Full, tile));
      } else this.tileAnimLightMultsByTile.forEach((light, tile) => light.copy(this.lighting.compute(LightingType.Full, tile)));
      return;
    }
    if (tiles) {
      for (const tile of tiles) {
        const tileIndex = this.tileIndexes.get(tile);
        if (tileIndex !== undefined) {
          const light = this.lighting.compute(LightingType.Full, tile);
          this.updateColorMultBufferAtIndex(tileIndex, light.x, light.y, light.z, this.colorMultAttribute.array);
          this.tileAnimLightMultsByTile.get(tile)?.copy(this.lighting.compute(LightingType.Full, tile));
        }
      }
      this.colorMultAttribute.needsUpdate = true;
    } else {
      const lightMultipliers: number[] = [];
      for (const tile of this.allTiles) {
        const light = this.lighting.compute(LightingType.Full, tile);
        lightMultipliers.push(light.x, light.y, light.z);
      }
      this.updateColorMultBuffer(lightMultipliers, this.colorMultAttribute.array);
      this.colorMultAttribute.needsUpdate = true;
      this.tileAnimLightMultsByTile.forEach((light, tile) => { light.copy(this.lighting.compute(LightingType.Full, tile)); });
    }
  }

  private updateColorMultBuffer(lightMultipliers: number[], buffer: Float32Array): void {
    const verticesPerSprite = SpriteUtils.VERTICES_PER_SPRITE;
    const tileCount = lightMultipliers.length / 3;
    let bufferIndex = 0;
    for (let tileIndex = 0; tileIndex < tileCount; tileIndex++) {
      const red = lightMultipliers[3 * tileIndex]!;
      const green = lightMultipliers[3 * tileIndex + 1]!;
      const blue = lightMultipliers[3 * tileIndex + 2]!;
      for (let vertexIndex = 0; vertexIndex < verticesPerSprite; vertexIndex++) {
        buffer[bufferIndex++] = red;
        buffer[bufferIndex++] = green;
        buffer[bufferIndex++] = blue;
        buffer[bufferIndex++] = 1;
      }
    }
  }

  private updateColorMultBufferAtIndex(tileIndex: number, red: number, green: number, blue: number, buffer: Float32Array): void {
    const verticesPerSprite = SpriteUtils.VERTICES_PER_SPRITE;
    let bufferIndex = tileIndex * verticesPerSprite * 4;
    for (let vertexIndex = 0; vertexIndex < verticesPerSprite; vertexIndex++) {
      buffer[bufferIndex++] = red;
      buffer[bufferIndex++] = green;
      buffer[bufferIndex++] = blue;
      buffer[bufferIndex++] = 1;
    }
  }

  dispose(): void {
    this.disposed = true;
    ++this.residencyGeneration;
    this.preparation?.abort();
    this.preparation = undefined;
    this.releaseResidentLayer();
    this.residentChunks.clear();
    this.viewportTiles = undefined;
    this.preparedTileImages = undefined;
    this.disposables.dispose();
  }

  private releaseResidentLayer(): void {
    if (this.residentLayer) {
      this.target?.remove(this.residentLayer.get3DObject());
      this.residentLayer.dispose();
      this.residentLayer = undefined;
    }
    this.residentLease?.release();
    this.residentLease = undefined;
  }
}
