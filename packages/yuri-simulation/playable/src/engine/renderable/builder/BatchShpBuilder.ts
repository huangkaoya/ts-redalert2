import * as __dep0 from "./ShpTextureAtlas";
import * as __dep1 from "../../gfx/SpriteUtils";
import * as __dep2 from "../../gfx/TextureUtils";
import * as __dep3 from "../../gfx/material/PaletteBasicMaterial";
import type { Palette } from "../../../data/Palette";
import type { ShpFileLike } from "../../gfx/ImageUtils";
import type {
  BatchShpBuilder,
  BatchShpCamera,
  BatchShpMesh,
  BatchShpSpriteSpec,
  BatchShpTexture,
} from "./BatchShpBuilderTypes";
import { isMemoryCompressionEnabled } from '../../../util/MemoryCompressionRuntime';
import { memoryCompressionResourceBudget, type MemoryReservation, type MemoryResourceLease } from '../../../util/MemoryResourceBudget';

interface BatchShpAtlas extends BatchShpTexture {
  getTexture(): unknown;
  getTextureArea(frameNo: number): ScreenRect;
  retain?(): MemoryResourceLease | undefined;
  onDispose?: () => void;
}

interface BatchShpAttribute extends ThreeBufferAttributeLike {
  needsUpdate: boolean;
}

interface BatchShpFloatAttribute extends BatchShpAttribute {
  array: Float32Array;
}

interface BatchShpIndexAttribute extends BatchShpAttribute {
  array: Uint32Array;
}

interface BatchShpGeometry extends ThreeBufferGeometryLike {
  attributes: Record<string, BatchShpAttribute>;
  index: BatchShpIndexAttribute | null;
  merge(geometry: ThreeBufferGeometryLike, offset: number): void;
  setDrawRange(start: number, count: number): void;
}

interface BatchShpMaterial extends ThreeMaterialLike {
  palette: unknown;
}

interface BatchShpThreeRuntime {
  BufferAttribute: new (
    array: Float32Array | Uint32Array,
    itemSize: number,
  ) => BatchShpAttribute;
  BufferGeometry: new () => BatchShpGeometry;
  Matrix4: new () => ThreeMatrix4Like;
  Mesh: new (
    geometry: BatchShpGeometry,
    material: BatchShpMaterial,
  ) => BatchShpMesh;
  Vector3: new (x?: number, y?: number, z?: number) => ThreeVector3Like;
}

const ThreeRuntime = THREE as never as BatchShpThreeRuntime;

let __export_BatchShpBuilder: typeof r;
let i: typeof __dep0;
let l: typeof __dep1;
let c: typeof __dep2;
let h: typeof __dep3;
(function (e) {
  i = e;
})(__dep0);
(function (e) {
  l = e;
})(__dep1);
(function (e) {
  c = e;
})(__dep2);
(function (e) {
  h = e;
})(__dep3);
class r implements BatchShpBuilder {
  private readonly compressed = isMemoryCompressionEnabled();
  private textureLease: MemoryResourceLease | undefined;
  private geometryLease: MemoryResourceLease | undefined;
  private geometryBeingBuilt: BatchShpGeometry | undefined;
  private readonly shpFile: ShpFileLike;
  private palette: Palette;
  private readonly camera: BatchShpCamera;
  private readonly textureCache: Map<ShpFileLike, BatchShpTexture>;
  private readonly opacity: number;
  private readonly transparent: boolean;
  private readonly batchSize: number;
  private readonly scale: number;
  private readonly specIndexes = new Map<
    BatchShpSpriteSpec,
    number | undefined
  >();
  private atlas: BatchShpAtlas | undefined;
  private mesh: BatchShpMesh | undefined;
  private positionAttribute: BatchShpFloatAttribute | undefined;
  private colorMultAttribute: BatchShpFloatAttribute | undefined;
  private firstFreeSpriteIdx: number | undefined;
  private occupiedSpriteIndexes: Uint8Array | undefined;
  private highestOccupiedSpriteIndex = -1;

  get verticesPerSprite(): number {
    return l.SpriteUtils.VERTICES_PER_SPRITE;
  }
  get trianglesPerSprite(): number {
    return l.SpriteUtils.TRIANGLES_PER_SPRITE;
  }
  constructor(
    e: ShpFileLike,
    t: Palette,
    i: BatchShpCamera,
    r: Map<ShpFileLike, BatchShpTexture>,
    s = 1,
    a = !1,
    n = 1e4,
    o = 1,
  ) {
    ((this.shpFile = e),
      (this.palette = t),
      (this.camera = i),
      (this.textureCache = r),
      (this.opacity = s),
      (this.transparent = a),
      (this.batchSize = n),
      (this.scale = o),
      void 0);
  }
  private initTexture(): void {
    var e;
    this.textureCache.has(this.shpFile)
      ? (this.atlas = this.textureCache.get(this.shpFile) as BatchShpAtlas)
      : ((e = new i.ShpTextureAtlas().fromShpFile(
          this.shpFile,
        ) as BatchShpAtlas),
        this.textureCache.set(this.shpFile, e),
        (this.atlas = e));
    if (this.compressed) {
      const atlas = this.atlas!;
      atlas.onDispose = () => { if (this.textureCache.get(this.shpFile) === atlas) this.textureCache.delete(this.shpFile); };
      this.textureLease = atlas.retain?.();
      atlas.dispose();
    }
  }
  private getSpriteGeometryOptions(e: BatchShpSpriteSpec): unknown {
    const image = this.shpFile.getImage(e.frameNo);
    const offset = {
      x: image.x - e.shpFile.width / 2 + e.offset.x,
      y: image.y - e.shpFile.height / 2 + e.offset.y,
    };
    return {
      texture: this.atlas!.getTexture(),
      textureArea: this.atlas!.getTextureArea(e.frameNo),
      flat: e.flat,
      depth: e.depth,
      align: {
        x: 1,
        y: -1,
      },
      offset,
      camera: this.camera,
      scale: this.scale,
    };
  }
  setPalette(t: Palette): void {
    if (((this.palette = t), this.mesh)) {
      var i = c.TextureUtils.textureFromPalette(t);
      const e = this.mesh.material as BatchShpMaterial;
      e.palette = i;
    }
  }
  build(): BatchShpMesh {
    if (!this.compressed) return this.buildMesh();
    if (this.mesh) return this.mesh;
    let allocation: MemoryReservation | undefined;
    try {
      const vertexCapacity = this.batchSize * this.verticesPerSprite;
      const arrayBytes = 9 * vertexCapacity * Float32Array.BYTES_PER_ELEMENT +
        (l.SpriteUtils.USE_INDEXED_GEOMETRY ? this.batchSize * this.trianglesPerSprite * 3 * Uint32Array.BYTES_PER_ELEMENT : 0);
      const bytes = arrayBytes * 2 + this.batchSize;
      allocation = memoryCompressionResourceBudget.reserveNow(bytes, { label: 'SHP map batch CPU + GPU', stage: 'upload' });
      const mesh = this.buildMesh();
      const geometry = mesh.geometry as BatchShpGeometry;
      this.geometryLease = allocation.commit(geometry, () => {
        geometry.dispose();
        for (const name of Object.keys(geometry.attributes)) delete geometry.attributes[name];
        geometry.index = null;
        this.positionAttribute = undefined;
        this.colorMultAttribute = undefined;
        this.occupiedSpriteIndexes = undefined;
      });
      this.geometryBeingBuilt = undefined;
      return mesh;
    } catch (error) {
      this.disposeIncompleteBuild();
      throw error;
    } finally { allocation?.release(); }
  }

  private disposeIncompleteBuild(): void {
    if (this.geometryBeingBuilt) {
      this.geometryBeingBuilt.dispose();
      for (const name of Object.keys(this.geometryBeingBuilt.attributes)) delete this.geometryBeingBuilt.attributes[name];
      this.geometryBeingBuilt.index = null;
      this.geometryBeingBuilt = undefined;
    }
    if (this.mesh) (this.mesh.material as ThreeMaterialLike).dispose();
    this.positionAttribute = undefined;
    this.colorMultAttribute = undefined;
    this.occupiedSpriteIndexes = undefined;
    this.textureLease?.release(); this.textureLease = undefined;
    this.atlas = undefined;
    this.mesh = undefined;
  }

  private buildMesh(): BatchShpMesh {
    if (this.mesh) return this.mesh;
    this.initTexture();
    const paletteTexture = c.TextureUtils.textureFromPalette(this.palette);
    const geometry = new ThreeRuntime.BufferGeometry();
    if (this.compressed) this.geometryBeingBuilt = geometry;
    const vertexCapacity = this.batchSize * this.verticesPerSprite;
    const positionAttribute = new ThreeRuntime.BufferAttribute(
      new Float32Array(3 * vertexCapacity),
      3,
    ) as BatchShpFloatAttribute;
    (geometry.addAttribute("position", positionAttribute),
      (this.positionAttribute = positionAttribute),
      geometry.addAttribute(
        "uv",
        new ThreeRuntime.BufferAttribute(
          new Float32Array(2 * vertexCapacity),
          2,
        ),
      ),
      l.SpriteUtils.USE_INDEXED_GEOMETRY &&
        geometry.setIndex(
          new ThreeRuntime.BufferAttribute(
            new Uint32Array(this.batchSize * this.trianglesPerSprite * 3),
            1,
          ),
        ));
    const colorMultAttribute = new ThreeRuntime.BufferAttribute(
      new Float32Array(4 * vertexCapacity),
      4,
    ) as BatchShpFloatAttribute;
    (geometry.addAttribute("vertexColorMult", colorMultAttribute),
      (this.colorMultAttribute = colorMultAttribute));
    this.occupiedSpriteIndexes = new Uint8Array(this.batchSize);
    let usedSpriteCount = 0;
    for (const spec of this.specIndexes.keys()) {
      this.specIndexes.set(spec, usedSpriteCount);
      this.setSpecGeometry(spec, geometry, usedSpriteCount);
      this.occupiedSpriteIndexes[usedSpriteCount] = 1;
      usedSpriteCount++;
    }
    this.highestOccupiedSpriteIndex = usedSpriteCount - 1;
    if (
      ((this.firstFreeSpriteIdx =
        usedSpriteCount < this.batchSize ? usedSpriteCount : -1),
      usedSpriteCount < this.batchSize)
    ) {
      const positions = positionAttribute.array;
      for (
        let spriteIndex = usedSpriteCount;
        spriteIndex < this.batchSize - 1;
        spriteIndex++
      )
        positions[spriteIndex * this.verticesPerSprite * 3] = spriteIndex + 1;
      positions[(this.batchSize - 1) * this.verticesPerSprite * 3] = -1;
    }
    this.setGeometryDrawRange(geometry);
    const material = new h.PaletteBasicMaterial({
      map: this.atlas!.getTexture(),
      palette: paletteTexture,
      alphaTest: this.transparent ? 0.05 : 0.5,
      flatShading: !0,
      transparent: this.transparent,
      opacity: this.opacity,
      useVertexColorMult: !0,
    });
    const mesh = new ThreeRuntime.Mesh(geometry, material as BatchShpMaterial);
    return (
      (mesh.matrixAutoUpdate = !1),
      (mesh.frustumCulled = !1),
      (this.mesh = mesh),
      mesh
    );
  }
  add(e: BatchShpSpriteSpec): void {
    if (!this.specIndexes.has(e)) {
      if (this.isFull()) throw new Error("Batch is full");
      const geometry = this.mesh?.geometry as BatchShpGeometry | undefined;
      if (geometry) {
        const spriteIndex = this.firstFreeSpriteIdx as number;
        if (-1 === spriteIndex) throw new Error("No free sprite index found");
        this.specIndexes.set(e, spriteIndex);
        const nextFreeSpriteIdx =
          this.positionAttribute!.array[
            spriteIndex * this.verticesPerSprite * 3
          ];
        (this.setSpecGeometry(e, geometry, spriteIndex),
          (this.firstFreeSpriteIdx = nextFreeSpriteIdx));
        this.occupiedSpriteIndexes![spriteIndex] = 1;
        this.highestOccupiedSpriteIndex = Math.max(
          this.highestOccupiedSpriteIndex,
          spriteIndex,
        );
        this.setGeometryDrawRange(geometry);
      } else this.specIndexes.set(e, void 0);
    }
  }
  private setSpecGeometry(
    e: BatchShpSpriteSpec,
    t: BatchShpGeometry,
    i: number,
  ): void {
    if (!this.compressed) { this.fillSpecGeometry(e, t, i); return; }
    const allocation = memoryCompressionResourceBudget.reserveNow(4096, { label: 'SHP batch quad staging', stage: 'upload' });
    try { this.fillSpecGeometry(e, t, i); }
    finally { allocation.release(); }
  }
  private fillSpecGeometry(e: BatchShpSpriteSpec, t: BatchShpGeometry, i: number): void {
    const options = this.getSpriteGeometryOptions(e);
    const spriteGeometry = l.SpriteUtils.createSpriteGeometry(options);
    const position = e.position;
    spriteGeometry.applyMatrix(
      new ThreeRuntime.Matrix4().makeTranslation(
        position.x,
        position.y,
        position.z,
      ),
    );
    if (
      spriteGeometry.getAttribute("position").count !== this.verticesPerSprite
    )
      throw new Error("Vertex count mismatch");
    (t.merge(spriteGeometry, i * this.verticesPerSprite),
      spriteGeometry.index &&
        (t.index!.array.set(
          Uint32Array.from(
            spriteGeometry.index.array,
            (value) => value + i * this.verticesPerSprite,
          ),
          i * spriteGeometry.index.array.length,
        ),
        (t.index!.needsUpdate = !0)));
    const lightMult = e.lightMult ?? new ThreeRuntime.Vector3(1, 1, 1);
    (this.setLightingAt(i, lightMult, this.colorMultAttribute!.array),
      this.setVisibilityAt(i, !0, this.colorMultAttribute!.array));
    for (const attribute of Object.values(t.attributes))
      attribute.needsUpdate = !0;
  }
  has(e: BatchShpSpriteSpec): boolean {
    return this.specIndexes.has(e);
  }
  remove(t: BatchShpSpriteSpec): void {
    if (this.specIndexes.has(t)) {
      if (this.mesh) {
        const geometry = this.mesh.geometry as BatchShpGeometry;
        const spriteIndex = this.specIndexes.get(t) as number;
        (this.setVisibilityAt(spriteIndex, !1, this.colorMultAttribute!.array),
          (this.colorMultAttribute!.needsUpdate = !0));
        const positions = this.positionAttribute!.array;
        ((positions[spriteIndex * this.verticesPerSprite * 3] =
          this.firstFreeSpriteIdx!),
          (this.firstFreeSpriteIdx = spriteIndex));
        this.occupiedSpriteIndexes![spriteIndex] = 0;
        if (spriteIndex === this.highestOccupiedSpriteIndex)
          while (
            this.highestOccupiedSpriteIndex >= 0 &&
            this.occupiedSpriteIndexes![this.highestOccupiedSpriteIndex] === 0
          )
            this.highestOccupiedSpriteIndex--;
        this.setGeometryDrawRange(geometry);
      }
      this.specIndexes.delete(t);
    }
  }
  update(e: BatchShpSpriteSpec): void {
    const geometry = this.mesh?.geometry as BatchShpGeometry | undefined;
    !this.specIndexes.has(e) ||
      (geometry &&
        this.setSpecGeometry(e, geometry, this.specIndexes.get(e) as number));
  }
  isFull(): boolean {
    return this.specIndexes.size === this.batchSize;
  }
  isEmpty(): boolean {
    return 0 === this.specIndexes.size;
  }
  private setGeometryDrawRange(geometry: BatchShpGeometry): void {
    const occupiedSpan = this.highestOccupiedSpriteIndex + 1;
    geometry.setDrawRange(
      0,
      occupiedSpan *
        (l.SpriteUtils.USE_INDEXED_GEOMETRY
          ? this.trianglesPerSprite * 3
          : this.verticesPerSprite),
    );
  }
  private setLightingAt(e: number, t: ThreeVector3Like, i: Float32Array): void {
    for (let r = 0; r < this.verticesPerSprite; r++)
      ((i[e * this.verticesPerSprite * 4 + 4 * r] = t.x),
        (i[e * this.verticesPerSprite * 4 + 4 * r + 1] = t.y),
        (i[e * this.verticesPerSprite * 4 + 4 * r + 2] = t.z));
  }
  private setVisibilityAt(e: number, t: boolean, i: Float32Array): void {
    for (let r = 0; r < this.verticesPerSprite; r++)
      i[e * this.verticesPerSprite * 4 + 4 * r + 3] = t ? 1 : 0;
  }
  updateLighting(): void {
    if (this.mesh) {
      const colors = this.colorMultAttribute!.array;
      (this.specIndexes.forEach((spriteIndex, spec) => {
        const lightMult = spec.lightMult ?? new ThreeRuntime.Vector3(1, 1, 1);
        this.setLightingAt(spriteIndex as number, lightMult, colors);
      }),
        (this.colorMultAttribute!.needsUpdate = !0));
    }
  }
  dispose(): void {
    if (this.compressed) {
      const mesh = this.mesh;
      if (mesh) {
        (mesh.material as ThreeMaterialLike).dispose();
        this.geometryLease?.release(); this.geometryLease = undefined;
        memoryCompressionResourceBudget.remove(mesh.geometry);
      }
      this.textureLease?.release(); this.textureLease = undefined;
      this.atlas = undefined;
      this.mesh = undefined;
      this.specIndexes.clear();
      return;
    }
    this.mesh &&
      (this.mesh.geometry.dispose(),
      (this.mesh.material as ThreeMaterialLike).dispose());
  }
}
__export_BatchShpBuilder = r;
export { __export_BatchShpBuilder as BatchShpBuilder };
