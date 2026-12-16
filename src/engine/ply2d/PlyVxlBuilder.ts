import * as THREE from 'three';
import type { Volume } from 'ply2d';
import type { Section } from '../../data/vxl/Section';
import { getLasherRoller } from './LasherRoller';
import type { BattleFlash, WadingPose } from './BattleFx';
import type { Palette } from '../../data/Palette';
import type { VxlFile } from '../../data/VxlFile';
import type { HvaFile } from '../../data/HvaFile';
import { TextureUtils } from '../gfx/TextureUtils';
import { VxlBuilder } from '../renderable/builder/VxlBuilder';
import type { VxlGeometryPool } from '../renderable/builder/vxlGeometry/VxlGeometryPool';
import { preparePlyVolume, unitsPerSample } from './VoxelSprite';
import { spriteCache } from './SpriteCache';
import { vertexShader, fragmentShader, spriteUniforms } from './Composite';

/** Keep one node per named HVA section so the existing rotor, gun, recoil,
 * tilt, deployment and animation code continues to move the right pieces. */
export class PlyVxlBuilder extends VxlBuilder {
  advanceRoller?: (distance: number) => void;
  private castShadow = true;
  private opacity = 1;
  private extraLight?: THREE.Vector3;
  private waterLine = -1e6;
  private readonly materials: THREE.ShaderMaterial[] = [];
  private shadowMaterial?: THREE.ShaderMaterial;
  private readonly planes: THREE.BufferGeometry[] = [];

  constructor(
    private readonly file: VxlFile, private readonly hva: HvaFile | undefined,
    private palette: Palette, private readonly pool: VxlGeometryPool, camera: THREE.Camera,
  ) { super(camera); }

  createVxlMeshes(): Map<string, THREE.Mesh> {
    const meshes = new Map<string, THREE.Mesh>();
    // Keep the pooled mesh for Three's directional shadow pass and hit tests.
    // Clip it out of the colour pass so only the pixel sprite is visible.
    const shadow = this.shadowMaterial = new THREE.ShaderMaterial({
      colorWrite: false, depthWrite: false, visible: this.castShadow,
      vertexShader: 'void main(){ gl_Position=vec4(2.0,2.0,2.0,1.0); }',
      fragmentShader: 'void main(){ gl_FragColor=vec4(0.0); }',
    });
    this.file.sections.forEach((section, index) => {
      const volume = preparePlyVolume(section, this.file.filename)!;
      const source = this.pool.get(section);
      const node = new THREE.Mesh(source, shadow);
      const hva = this.hva?.sections[index];
      node.applyMatrix4(hva ? section.scaleHvaMatrix(hva.getMatrix(0)) : section.transfMatrix);
      node.castShadow = this.castShadow;
      meshes.set(section.name, node);

      node.add(this.buildSprite(section, volume, false));
      const roller = getLasherRoller(section);
      if (roller) {
        // Only the small axle-centred child gets a new
        // projection. The original pool geometry remains the shadow proxy.
        const drum = this.buildSprite(roller.section, roller.volume, true);
        drum.position.set(...roller.axle);
        drum.updateMatrix();
        node.add(drum);
        let angle = 0;
        const turn = Math.PI * 2;
        const step = turn / 48;
        this.advanceRoller = distance => {
          if (!distance) return;
          angle = (angle + distance / roller.radius) % turn;
          const frame = Math.round(angle / step) * step;
          if (frame === drum.rotation.y) return;
          drum.rotation.y = frame;
          drum.updateMatrix();
          // BattleFx receives interpolated transforms after the scene pass.
          drum.updateMatrixWorld(true);
        };
      }
    });
    return meshes;
  }

  private buildSprite(section: Section, volume: Volume, roller: boolean): THREE.Mesh {
    const uniforms = spriteUniforms();
    uniforms.palette.value = TextureUtils.textureFromPalette(this.palette);
    const material = new THREE.ShaderMaterial({
      uniforms, vertexShader, fragmentShader, transparent: true, side: THREE.DoubleSide,
    });
    material.forceSinglePass = true;
    this.materials.push(material);
    // Bounds are used only for frustum culling. The shader positions the
    // corners from the projected sprite dimensions and the source pivot.
    const radius = Math.max(1, ...section.minBounds.toArray().map(Math.abs),
      ...section.maxBounds.toArray().map(Math.abs)) * 2;
    const plane = new THREE.PlaneGeometry(radius * 2, radius * 2);
    this.planes.push(plane);
    const mesh = new THREE.Mesh(plane, material);
    mesh.name = 'ply2d_' + section.name;
    mesh.raycast = () => {}; // Picking belongs to the original hit box.
    mesh.matrixAutoUpdate = false;
    const hull = !roller && !/(?:tur\d*|barl)\.vxl$/i.test(this.file.filename ?? '');
    mesh.onBeforeRender = (_renderer, scene, camera) => {
      const e = mesh.matrixWorld.elements;
      const frame = spriteCache(scene).get(section, volume, e);
      const s = unitsPerSample;
      uniforms.sprite.value = frame.texture;
      uniforms.extent.value.set(frame.width * s, frame.height * s);
      uniforms.offset.value.set(frame.x * s, frame.y * s, frame.z * s);
      uniforms.depthScale.value = frame.depthScale * s;
      // Orthographic depth coefficient in WebGL window coordinates.
      uniforms.inverseRange.value = -0.5 * camera.projectionMatrix.elements[10];
      uniforms.waterLine.value = this.waterLine;
      uniforms.opacity.value = this.opacity;
      const sun = scene.userData.plySun as THREE.DirectionalLight | undefined;
      const intensity = sun?.intensity ?? 1;
      const tint = sun?.color;
      uniforms.sun.value.set(
        (tint?.r ?? 1) * intensity + (this.extraLight?.x ?? 0),
        (tint?.g ?? 1) * intensity + (this.extraLight?.y ?? 0),
        (tint?.b ?? 1) * intensity + (this.extraLight?.z ?? 0),
      );
      let brightness = 0, violet = 0;
      const flashes = scene.userData.plyFlashes as BattleFlash[] | undefined;
      if (flashes) for (const flash of flashes) {
        const distance = Math.hypot(e[12]-flash.x, e[13]-flash.y, e[14]-flash.z);
        const amount = flash.intensity * Math.max(0, 1 - distance / flash.radius);
        if (flash.violet) violet += amount;
        else brightness += amount;
      }
      brightness = Math.min(1.5, brightness);
      violet = Math.min(1.18, violet);
      uniforms.flash.value.set(brightness + violet * .87, brightness * .61 + violet * .08, brightness * .23 + violet);
      // Share the visible hull's draft with guns and turrets.
      let parent = mesh.parent;
      while (parent && !parent.userData.plyWade && !parent.userData.plyTracked && !parent.userData.plyDisk) parent = parent.parent;
      const diskTime = parent?.userData.plyDiskTime;
      uniforms.discPhase.value = typeof diskTime === 'number' ? diskTime*.003 : -1;
      const wade = parent?.userData.plyWade as WadingPose | undefined;
      uniforms.wading.value.set(wade?.sink ?? 0, wade?.waterY ?? 0, wade?.wet ?? 0);
      if (hull && parent?.userData.plyTracked && !wade?.wet) {
        const phase = Number(parent.userData.plyTreadPhase ?? 0) / 4;
        uniforms.phase.value = phase - Math.floor(phase);
      } else uniforms.phase.value = -1;
    };
    mesh.onAfterRender = () => { uniforms.sprite.value = null; };
    return mesh;
  }

  setPalette(palette: Palette): void {
    this.palette = palette;
    for (const material of this.materials) material.uniforms.palette.value = TextureUtils.textureFromPalette(palette);
  }

  setExtraLight(light: THREE.Vector3): void { this.extraLight = light; }
  setOpacity(opacity: number): void { this.opacity = opacity; }
  setClippingPlanes(planes: THREE.Plane[]): void {
    this.waterLine = planes.length ? -planes[0].constant : -1e6;
  }
  setShadow(cast: boolean): void {
    this.castShadow = cast;
    if (this.shadowMaterial) this.shadowMaterial.visible = cast;
    this.sections?.forEach(node => { node.castShadow = cast; });
  }
  dispose(): void {
    this.shadowMaterial?.dispose();
    for (const material of this.materials) material.dispose();
    for (const plane of this.planes) plane.dispose();
    this.planes.length = this.materials.length = 0;
    this.advanceRoller = undefined;
    this.shadowMaterial = undefined;
    this.localBoundingBox = undefined;
    this.object = undefined;
    this.sections = undefined;
  }
}
