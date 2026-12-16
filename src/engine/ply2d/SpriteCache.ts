import * as THREE from 'three';
import type { Volume } from 'ply2d';
import type { Section } from '../../data/vxl/Section';
import { projectionMatrix, rasterizeSection, type PackedSprite } from './VoxelSprite';

const caches = new WeakMap<object, SpriteCache>();
const maxBytes = 24 * 1024 * 1024;
type Frame = Omit<PackedSprite, 'pixels'> & { texture: THREE.DataTexture };

class SpriteCache {
  private readonly ids = new WeakMap<Volume, number>();
  private readonly frames = new Map<string, Frame>();
  private count = 0;
  private bytes = 0;

  get(section: Section, volume: Volume, matrix: ArrayLike<number>): Frame {
    let id = this.ids.get(volume);
    if (id === undefined) this.ids.set(volume, id = ++this.count);
    const projection = projectionMatrix(matrix, section);
    let key = String(id);
    for (const value of projection) key += '/' + Math.round(value * 64);
    const hit = this.frames.get(key);
    if (hit) {
      this.frames.delete(key);
      this.frames.set(key, hit);
      return hit;
    }
    const { pixels, ...size } = rasterizeSection(volume, section, projection);
    const texture = new THREE.DataTexture(pixels, size.width, size.height, THREE.RGBAFormat);
    texture.minFilter = texture.magFilter = THREE.NearestFilter;
    texture.needsUpdate = true;
    const frame = { ...size, texture };
    this.bytes += pixels.byteLength;
    while (this.frames.size && (this.bytes > maxBytes || this.frames.size >= 768)) {
      const [oldKey, old] = this.frames.entries().next().value!;
      this.bytes -= old.texture.image.data.byteLength;
      old.texture.dispose();
      this.frames.delete(oldKey);
    }
    this.frames.set(key, frame);
    return frame;
  }

  dispose(): void {
    for (const frame of this.frames.values()) frame.texture.dispose();
    this.frames.clear();
    this.bytes = 0;
  }
}

export function spriteCache(scene: object): SpriteCache {
  let cache = caches.get(scene);
  if (!cache) caches.set(scene, cache = new SpriteCache());
  return cache;
}

export function disposeSprites(scene: object): void {
  caches.get(scene)?.dispose();
  caches.delete(scene);
}
