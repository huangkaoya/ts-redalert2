import { isBetween } from '../../util/math';
import * as BufferGeometryUtilsModule from './BufferGeometryUtils';
import type { BatchAttribute, BatchGeometry } from './batch/BatchMeshTypes';

interface SpritePoint {
  x: number;
  y: number;
}

interface SpriteRect extends SpritePoint {
  width: number;
  height: number;
}

interface SpriteSize {
  width: number;
  height: number;
}

interface SpriteCamera {
  rotation: ThreeEulerLike;
}

interface SpriteTexture extends ThreeTextureLike {
  image: {
    width: number;
    height: number;
  };
}

interface SpriteGeometryOptions {
  camera: SpriteCamera;
  texture: SpriteTexture;
  textureArea?: SpriteRect;
  offset?: SpritePoint;
  scale?: number;
  flat?: boolean;
  depth?: boolean;
  depthOffset?: number;
  align: SpritePoint;
}

interface SpritePositionAttribute {
  count: number;
  getX(index: number): number;
  setZ(index: number, value: number): void;
}

interface SpriteBufferAttribute extends BatchAttribute, SpritePositionAttribute {
  array: Float32Array | Uint16Array;
}

interface SpriteBufferGeometry extends BatchGeometry {
  applyMatrix(matrix: ThreeMatrix4Like): SpriteBufferGeometry;
  getAttribute(name: 'position'): SpriteBufferAttribute;
  addAttribute(name: 'position' | 'uv', attribute: SpriteBufferAttribute): void;
  setIndex(attribute: SpriteBufferAttribute): void;
}

type SpriteBufferAttributeConstructor = new (array: Float32Array | Uint16Array, itemSize: number) => SpriteBufferAttribute;

interface SpriteBufferGeometryUtils {
  mergeBufferGeometries(geometries: SpriteBufferGeometry[]): SpriteBufferGeometry;
}

const BufferAttribute = THREE.BufferAttribute as unknown as SpriteBufferAttributeConstructor;
const BufferGeometryUtils = BufferGeometryUtilsModule.BufferGeometryUtils as unknown as SpriteBufferGeometryUtils;

let __export_SpriteUtils: o;
class o {
  readonly USE_INDEXED_GEOMETRY: boolean;
  readonly VERTICES_PER_SPRITE: number;
  readonly TRIANGLES_PER_SPRITE: number;

  constructor() {
    ((this.USE_INDEXED_GEOMETRY = !0),
      (this.VERTICES_PER_SPRITE = this.USE_INDEXED_GEOMETRY ? 8 : 12),
      (this.TRIANGLES_PER_SPRITE = 4));
  }

  createSpriteGeometry(options: SpriteGeometryOptions | unknown): BatchGeometry {
    if ('object' != typeof options) throw new Error('Invalid argument');
    const spriteOptions = options as SpriteGeometryOptions;
    const camera = spriteOptions.camera;
    const texture = spriteOptions.texture;
    (spriteOptions.textureArea ||
      (spriteOptions.textureArea = {
        x: 0,
        y: 0,
        width: texture.image.width,
        height: texture.image.height,
      }),
      spriteOptions.offset ||
        (spriteOptions.offset = {
          x: 0,
          y: 0,
        }));
    const textureArea = spriteOptions.textureArea;
    const offset = spriteOptions.offset;
    const textureSize = {
      width: texture.image.width,
      height: texture.image.height,
    };
    const spriteScale = Math.cos(camera.rotation.y) * (spriteOptions.scale ?? 1);
    const flatScale = spriteScale / Math.sin(-camera.rotation.x);
    const spriteWidth = textureArea.width * spriteScale;
    const spriteHeight = textureArea.height * (spriteOptions.flat ? flatScale : spriteScale);
    const hasDepth = spriteOptions.depth && !spriteOptions.flat;
    const leftWidth = hasDepth && isBetween(-offset.x, 0, spriteWidth / spriteScale) ? -offset.x : spriteWidth / spriteScale / 2;
    const leftGeometry = this.createRectGeometry(leftWidth * spriteScale, spriteHeight);
    const rightGeometry = this.createRectGeometry(spriteWidth - leftWidth * spriteScale, spriteHeight);
    (this.addRectUvs(
      leftGeometry,
      {
        ...textureArea,
        width: leftWidth,
      },
      textureSize,
    ),
      this.addRectUvs(
        rightGeometry,
        {
          ...textureArea,
          x: textureArea.x + leftWidth,
          width: textureArea.width - leftWidth,
        },
        textureSize,
      ),
      rightGeometry.applyMatrix(new THREE.Matrix4().makeTranslation(spriteWidth / 2, 0, 0)));
    const geometry = BufferGeometryUtils.mergeBufferGeometries([leftGeometry, rightGeometry]);
    geometry.applyMatrix(new THREE.Matrix4().makeTranslation(-(spriteWidth / 2 - (leftWidth * spriteScale) / 2), 0, 0));
    (geometry.applyMatrix(
      new THREE.Matrix4().makeTranslation(
        (spriteOptions.align.x * spriteWidth) / 2 + offset.x * spriteScale,
        (spriteOptions.align.y * spriteHeight) / 2 - offset.y * (spriteOptions.flat ? flatScale : spriteScale),
        0,
      ),
    ),
      hasDepth
        ? this.applyDepth(geometry, camera, spriteOptions.depthOffset ?? 0)
        : spriteOptions.depth && spriteOptions.flat && spriteOptions.depthOffset &&
          this.applyFlatDepth(geometry, spriteOptions.depthOffset));
    const rotation = new THREE.Euler(camera.rotation.x, camera.rotation.y, 0, 'YXZ');
    return (
      geometry.applyMatrix(
        new THREE.Matrix4()
          .makeRotationFromEuler(rotation)
          .multiply(
            spriteOptions.flat
              ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-camera.rotation.x - Math.PI / 2, 0, 0))
              : new THREE.Matrix4().identity(),
          ),
      ),
      geometry
    );
  }

  createRectGeometry(width: number, height: number): SpriteBufferGeometry {
    return this.USE_INDEXED_GEOMETRY ? this.createIndexedRectGeometry(width, height) : this.createNonIndexedRectGeometry(width, height);
  }

  createNonIndexedRectGeometry(width: number, height: number): SpriteBufferGeometry {
    const geometry = new THREE.BufferGeometry() as SpriteBufferGeometry;
    const positions = new Float32Array([
      -0.5 * width, 0.5 * height, 0,
      -0.5 * width, -0.5 * height, 0,
      0.5 * width, 0.5 * height, 0,
      -0.5 * width, -0.5 * height, 0,
      0.5 * width, -0.5 * height, 0,
      0.5 * width, 0.5 * height, 0,
    ]);
    return (geometry.addAttribute('position', new BufferAttribute(positions, 3)), geometry);
  }

  createIndexedRectGeometry(width: number, height: number): SpriteBufferGeometry {
    const geometry = new THREE.BufferGeometry() as SpriteBufferGeometry;
    const positions = new Float32Array([
      -0.5 * width, 0.5 * height, 0,
      0.5 * width, 0.5 * height, 0,
      -0.5 * width, -0.5 * height, 0,
      0.5 * width, -0.5 * height, 0,
    ]);
    geometry.addAttribute('position', new BufferAttribute(positions, 3));
    return (geometry.setIndex(new BufferAttribute(new Uint16Array([0, 2, 1, 2, 3, 1]), 1)), geometry);
  }

  addRectUvs(geometry: SpriteBufferGeometry, textureArea: SpriteRect, textureSize: { width: number; height: number }): void {
    const uvArray = new Float32Array(2 * geometry.getAttribute('position').count);
    (this.USE_INDEXED_GEOMETRY
      ? this.writeIndexedRectUvsIntoBuffer(uvArray, 0, textureArea, textureSize)
      : this.writeNonIndexedRectUvsIntoBuffer(uvArray, 0, textureArea, textureSize),
      geometry.addAttribute('uv', new BufferAttribute(uvArray, 2)));
  }

  writeNonIndexedRectUvsIntoBuffer(buffer: Float32Array, offset: number, textureArea: SpriteRect, textureSize: SpriteSize): void {
    const x = textureArea.x / textureSize.width;
    const y = 1 - (textureArea.y + textureArea.height) / textureSize.height;
    const width = textureArea.width / textureSize.width;
    const height = textureArea.height / textureSize.height;
    buffer.set([x, y + height, x, y, x + width, y + height, x, y, x + width, y, x + width, y + height], 12 * offset);
  }

  writeIndexedRectUvsIntoBuffer(buffer: Float32Array, offset: number, textureArea: SpriteRect, textureSize: SpriteSize): void {
    const x = textureArea.x / textureSize.width;
    const y = 1 - (textureArea.y + textureArea.height) / textureSize.height;
    const width = textureArea.width / textureSize.width;
    const height = textureArea.height / textureSize.height;
    buffer.set([x, y + height, x + width, y + height, x, y, x + width, y], 8 * offset);
  }

  applyDepth(geometry: SpriteBufferGeometry, camera: SpriteCamera, depthOffset: number): void {
    const positions = geometry.getAttribute('position');
    for (let index = 0, count = positions.count; index < count; index++) {
      const x = positions.getX(index) * o.MAGIC_DEPTH_SCALE;
      const depth =
        x < 0
          ? depthOffset - (Math.abs(x) / Math.cos(camera.rotation.x)) * Math.tan(camera.rotation.y)
          : depthOffset - x / Math.cos(camera.rotation.x) / Math.tan(camera.rotation.y);
      positions.setZ(index, depth);
    }
  }

  applyFlatDepth(geometry: SpriteBufferGeometry, depthOffset: number): void {
    const positions = geometry.getAttribute('position');
    for (let index = 0, count = positions.count; index < count; index++) positions.setZ(index, depthOffset);
  }

  static readonly MAGIC_DEPTH_SCALE = 0.8;
}
__export_SpriteUtils = new o();
export { __export_SpriteUtils as SpriteUtils };
