// Temperate woodlands. Each batch shares two draws and one
// small atlas. No per-tree updates or sprite uploads are needed for wind.
import { Coords } from '../../game/Coords';
import { TheaterType } from '../TheaterType';
import * as THREE from 'three';
import { createAtlas, hasAtlas } from './atlases';
import type { MapDetail, DetailObject, DetailLighting } from './MapDetail';
import { plyEnabled } from './config';

const vertex = `
  uniform float seconds;
  uniform float pixel;
  attribute vec3 plant;
  attribute vec3 sunlight;
  varying vec2 atlasUV;
  varying vec3 tint;
  void main() {
    vec4 p = modelViewMatrix * vec4(position, 1.);
    vec2 spriteUV = uv;
    vec2 origin = vec2(mod(plant.x, 4.), floor(plant.x * .25));
    float scale = pixel * plant.y;
    #ifdef GROUND_SHADOW
      // Flat world quad with the same 30 degree pitch as the map.
      vec2 shift = (uv * 64. - vec2(24., 32.)) * scale;
      p.xyz += vec3(shift.x, shift.y * .5, .5 - shift.y * .8660254);
      origin.x += 4.;
    #else
      // Keep the standard 1x1 terrain SHP depth, anchored at the front
      // corner. Only the crown bends. Its trunk stays planted on the tile.
      vec2 shift = uv * 64. - vec2(32., 5.);
      float height = max(0., shift.y / 52.);
      float phase = plant.z + seconds * 1.85;
      float gust = sin(phase) + .38 * sin(phase * 1.65 + .52);
      shift.x += height * gust * .94;
      float flutter = sin(phase * 2.32 + uv.x * 4.) * .38;
      spriteUV.y += height * flutter / 64.;
      p.xyz += vec3(shift * scale, 25.98076 * pixel);
    #endif
    atlasUV = (origin + spriteUV) / vec2(8., 4.);
    tint = min(sunlight, vec3(1.)) + clamp((sunlight - 1.) * .22, vec3(0.), vec3(.09));
    gl_Position = projectionMatrix * p;
  }
`;
const fragment = `
  uniform sampler2D atlas;
  varying vec2 atlasUV;
  varying vec3 tint;
  uniform float opacity;
  void main() {
    vec4 texel = texture2D(atlas, atlasUV);
    if (texel.a < .01) discard;
    // Coverage fade for a disguised vehicle without changing the forest material.
    if (opacity < 1. && fract(dot(floor(gl_FragCoord.xy), vec2(.375, .625))) >= opacity) discard;
    #ifdef GROUND_SHADOW
      gl_FragColor = vec4(.029, .077, .146, texel.a);
    #else
      gl_FragColor = vec4(texel.rgb * tint, 1.);
    #endif
  }
`;

const tree = /^TREE(?:0[1-9]|[12][0-9]|30)$/i;
const capacity = 1024;
// Keep disguises indistinguishable from terrain objects even after moving or
// scrolling. Every original tree ID always uses the same species and silhouette.
const variants = [
  0, 9, 2, 5, 3, 12, 4, 1, 8, 6, 7, 13, 2, 4, 11,
  0, 3, 14, 1, 5, 10, 7, 6, 15, 0, 8, 1, 4, 2, 9,
];

class Woodland {
  readonly atlas: THREE.Texture;
  readonly materials: THREE.ShaderMaterial[];
  readonly seconds = { value: 0 };
  references = 0;

  constructor(readonly camera: THREE.Camera) {
    this.atlas = createAtlas('foliage');
    this.materials = this.createMaterials();
  }

  createMaterials(): THREE.ShaderMaterial[] {
    const uniforms = {
      seconds: this.seconds, opacity: { value: 1 }, atlas: { value: this.atlas },
      pixel: { value: Coords.ISO_WORLD_SCALE * Math.cos(this.camera.rotation.y) },
    };
    return [false, true].map(shadow => new THREE.ShaderMaterial({
      defines: shadow ? { GROUND_SHADOW: 1 } : {}, uniforms,
      vertexShader: vertex, fragmentShader: fragment,
      transparent: shadow, depthTest: true, depthWrite: !shadow,
    }));
  }

  release(): void {
    if (--this.references) return;
    this.atlas.dispose();
    this.materials.forEach(material => material.dispose());
    woodlands.delete(this.camera);
  }
}
const woodlands = new WeakMap<object, Woodland>();
function retain(camera: THREE.Camera): Woodland {
  let forest = woodlands.get(camera);
  if (!forest) woodlands.set(camera, forest = new Woodland(camera));
  forest.references++;
  return forest;
}

class Page {
  readonly geometry = new THREE.BufferGeometry();
  readonly meshes: THREE.Mesh[];
  private readonly positions: THREE.BufferAttribute;
  private readonly shape: THREE.BufferAttribute;
  private readonly light: THREE.BufferAttribute;

  constructor(materials: THREE.ShaderMaterial[], private target: THREE.Object3D, size: number) {
    const attribute = (name: string) => {
      const attr = new THREE.BufferAttribute(new Float32Array(size * 12), 3);
      this.geometry.setAttribute(name, attr);
      return attr;
    };
    this.positions = attribute('position');
    this.shape = attribute('plant');
    this.light = attribute('sunlight');
    const uvs = new Float32Array(size * 8), indices = new Uint16Array(size * 6);
    for (let i = 0; i < size; i++) {
      const k = 4 * i;
      uvs.set([0,0, 1,0, 0,1, 1,1], 8 * i);
      indices.set([k,k+1,k+2, k+2,k+1,k+3], 6 * i);
    }
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    this.geometry.setDrawRange(0, 0);
    this.meshes = materials.map((material, i) => {
      const mesh = new THREE.Mesh(this.geometry, material);
      mesh.name = i ? 'ply_tree_shadow' : 'ply_foliage';
      mesh.matrixAutoUpdate = mesh.frustumCulled = false;
      // Picking still belongs to the simulation object on its own tile.
      mesh.raycast = () => {};
      target.add(mesh);
      return mesh;
    });
  }

  private fill(attr: THREE.BufferAttribute, slot: number, x: number, y: number, z: number): void {
    const a = attr.array;
    for (let i = slot * 12; i < slot * 12 + 12; i += 3) {
      a[i] = x; a[i+1] = y; a[i+2] = z;
    }
    attr.needsUpdate = true;
  }

  write(slot: number, name: string, x: number, y: number, z: number): void {
    this.fill(this.positions, slot, x, y, z);
    const n = variants[Number(name.slice(4)) - 1];
    const phase = (x + z * .65) / 740 + n * .17;
    this.fill(this.shape, slot, n, .96 + Math.sin(phase * 23) * .065, phase);
  }
  relight(slot: number, light: THREE.Vector3, bias = 0): void {
    this.fill(this.light, slot, light.x + bias, light.y + bias, light.z + bias);
  }
  dispose(): void {
    for (const mesh of this.meshes) this.target.remove(mesh);
    this.geometry.dispose();
  }
}

export class FoliageBatch implements MapDetail {
  static create(label: string, camera: THREE.Camera, lighting: DetailLighting,
    theater: { type?: TheaterType }): FoliageBatch | undefined {
    if (plyEnabled && label === 'map_terrain_layer' && theater.type === TheaterType.Temperate && hasAtlas('foliage')) {
      return new FoliageBatch(camera, lighting);
    }
  }

  private readonly pages: Page[] = [];
  private readonly slots = new Map<DetailObject, number>();
  private readonly objects: DetailObject[] = [];
  private forest?: Woodland;
  private constructor(private camera: THREE.Camera, private lighting: DetailLighting) {}

  matches(object: DetailObject): boolean {
    return !object.rules.isAnimated && tree.test(object.rules.name);
  }
  getObjectFrameCount(): number { return 1; }
  setObjectFrame(): void {}
  hasObject(object: DetailObject): boolean { return this.slots.has(object); }

  addObject(object: DetailObject, target: THREE.Object3D): void {
    if (this.hasObject(object)) return;
    const index = this.objects.length;
    if (index % capacity === 0) {
      this.forest ??= retain(this.camera);
      this.pages.push(new Page(this.forest.materials, target, capacity));
    }
    this.objects.push(object);
    this.slots.set(object, index);
    this.write(index, object);
    this.pages[this.pages.length - 1].geometry.setDrawRange(0, (index % capacity + 1) * 6);
  }

  private write(index: number, object: DetailObject): void {
    const page = this.pages[Math.floor(index / capacity)];
    const { x, y, z } = object.position.worldPosition;
    const center = Coords.LEPTONS_PER_TILE / 2;
    page.write(index % capacity, object.rules.name, x + center, y, z + center);
    page.relight(index % capacity, this.lighting.compute(object.art.lightingType, object.tile));
  }

  removeObject(object: DetailObject): void {
    const index = this.slots.get(object);
    if (index === undefined) return;
    const last = this.objects.pop()!;
    this.slots.delete(object);
    if (last !== object) {
      this.objects[index] = last;
      this.slots.set(last, index);
      this.write(index, last);
    }
    const count = this.objects.length % capacity;
    if (count) this.pages[this.pages.length - 1].geometry.setDrawRange(0, count * 6);
    else this.pages.pop()!.dispose();
  }

  update(time: number): void {
    if (this.forest) this.forest.seconds.value = time * .001;
  }

  updateLighting(): void {
    this.objects.forEach((o, i) => this.pages[Math.floor(i / capacity)].relight(
      i % capacity, this.lighting.compute(o.art.lightingType, o.tile)));
  }

  dispose(): void {
    for (const page of this.pages) page.dispose();
    this.slots.clear();
    this.objects.length = this.pages.length = 0;
    this.forest?.release();
    this.forest = undefined;
  }
}

// The cloak plugin retains visibility control on the original vehicle root.
export function createTreeDisguise(theater: { type?: TheaterType }, camera: THREE.Camera, name: string) {
  if (!plyEnabled || !hasAtlas('foliage') || theater.type !== TheaterType.Temperate || !tree.test(name)) return;
  const forest = retain(camera);
  const target = new THREE.Object3D();
  // Each disguise fades independently. Share the atlas and wind clock.
  const materials = forest.createMaterials();
  const page = new Page(materials, target, 1);
  page.write(0, name, 0, 0, 0);
  page.geometry.setDrawRange(0, 6);
  let active = true;
  return {
    target,
    setOpacity(opacity: number) { for (const m of materials) m.uniforms.opacity.value = opacity; },
    setExtraLight(light: THREE.Vector3) { page.relight(0, light, 1); },
    updateWind(time: number) { forest.seconds.value = time * .001; },
    dispose() {
      if (!active) return;
      active = false;
      page.dispose();
      for (const material of materials) material.dispose();
      forest.release();
    },
  };
}
