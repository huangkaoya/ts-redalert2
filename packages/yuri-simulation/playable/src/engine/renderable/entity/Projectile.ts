import { WithPosition } from '../WithPosition';
import { ShpRenderable } from '../ShpRenderable';
import { ProjectileState } from '../../../game/gameobject/Projectile';
import { Coords } from '../../../game/Coords';
import { LaserFx } from '../fx/LaserFx';
import { WeaponType } from '../../../game/WeaponType';
import { TeslaFx } from '../fx/TeslaFx';
import { GameSpeed } from '../../../game/GameSpeed';
import { LineTrailFx } from '../fx/LineTrailFx';
import { SparkFx } from '../fx/SparkFx';
import { RadBeamFx } from '../fx/RadBeamFx';
import { BlobShadow } from './unit/BlobShadow';
import { NukeLightingFx } from '../../gfx/lighting/NukeLightingFx';
import { BatchedMesh } from '../../gfx/batch/BatchedMesh';
import { ObjectRules } from '../../../game/rules/ObjectRules';
import { quaternionFromVec3 } from '../../../game/math/geometry';
import { PaletteType } from '../../type/PaletteType';
import { ImageFinder } from '../../ImageFinder';
import { DebugRenderable } from '../DebugRenderable';
import type { Palette } from '../../../data/Palette';
import type { ShpFileLike } from '../../gfx/ImageUtils';
import type {
  ProjectileBlobShadow,
  ProjectileCamera,
  ProjectileGameObject,
  ProjectileLineTrailFx,
  ProjectileLighting,
  ProjectileObjectArt,
  ProjectilePlugin,
  ProjectilePosition,
  ProjectileRenderableManager,
  ProjectileRoot,
  ProjectileRules,
  ProjectileShpRenderable,
  ProjectileSonicGeometry,
  ProjectileTheater,
  ProjectileThreeRuntime,
  ProjectileVector,
  ProjectileVxlBuilder,
  ProjectileVxlBuilderFactory,
} from './ProjectileTypes';

const ThreeRuntime = THREE as never as ProjectileThreeRuntime;

let __export_Projectile: typeof S;

class S {
  static sonicWaveGeometry: ProjectileSonicGeometry | undefined;
  static sonicWaveMaterial: ThreeMaterialLike | undefined;

  private readonly objectArt: ProjectileObjectArt;
  private readonly label: string;
  private readonly plugins: ProjectilePlugin[] = [];
  private readonly withPosition: ProjectilePosition;
  private readonly extraLight: ProjectileVector;
  private paletteRemaps: Palette[];
  private target: ProjectileRoot | undefined;
  private vxlRotWrapper: ProjectileRoot | undefined;
  private sonicWaveMesh: ProjectileRoot | undefined;
  private vxlBuilder: ProjectileVxlBuilder | undefined;
  private shpRenderable: ProjectileShpRenderable | undefined;
  private blobShadow: ProjectileBlobShadow | undefined;
  private renderableManager: ProjectileRenderableManager | undefined;
  private lineTrailFx: ProjectileLineTrailFx | undefined;
  private hydratingViewport = false;
  private lastDirection: number | undefined;
  private lastState: number | undefined;

  constructor(
    private readonly gameObject: ProjectileGameObject,
    private readonly rules: ProjectileRules,
    private readonly imageFinder: { findByObjectArt(art: ProjectileObjectArt): ShpFileLike },
    private readonly voxels: ReadonlyMap<string, unknown>,
    private readonly voxelAnims: ReadonlyMap<string, unknown>,
    private readonly theater: ProjectileTheater,
    private palette: Palette,
    private readonly specialPalette: { getColorAsHex(index: number): number },
    private readonly camera: ProjectileCamera,
    private readonly gameSpeed: { value: number },
    private readonly lighting: ProjectileLighting,
    private readonly lightingDirector: { addEffect(effect: unknown): void },
    private readonly vxlBuilderFactory: ProjectileVxlBuilderFactory,
    private readonly useSpriteBatching: boolean,
    private readonly useMeshInstancing: boolean,
  ) {
    this.objectArt = gameObject.art;
    this.label = 'projectile_' + gameObject.rules.name;
    this.withPosition = new WithPosition();
    this.extraLight = new ThreeRuntime.Vector3();
    this.updateLighting();
    if (this.gameObject.rules.firersPalette) {
      const sourceArt = this.gameObject.fromObject?.art;
      const paletteType = sourceArt?.paletteType ?? PaletteType.Unit;
      this.palette = this.theater.getPalette(paletteType, sourceArt?.customPaletteName);
      if (this.gameObject.art.remapable) {
        this.palette = this.palette.clone();
        this.palette.remap(this.gameObject.fromPlayer.color);
      }
    }
    this.paletteRemaps = this.gameObject.rules.firersPalette && this.objectArt.remapable
      ? [...this.rules.colors.values()].map((color) => this.palette.clone().remap(color))
      : [this.palette];
  }

  registerPlugin(plugin: import('./plugin/EntityPluginTypes').RenderableEntityPlugin): void { this.plugins.push(plugin as ProjectilePlugin); }

  updateLighting(): void {
    this.plugins.forEach((plugin) => plugin.updateLighting?.());
    if (this.objectArt.isVoxel)
      this.extraLight.setScalar(
        this.lighting.computeNoAmbient(this.objectArt.lightingType, this.gameObject.tile, this.gameObject.tileElevation),
      );
    else
      this.extraLight
        .copy(this.lighting.compute(this.objectArt.lightingType, this.gameObject.tile, this.gameObject.tileElevation))
        .addScalar(-1);
  }

  getIntersectTarget(): undefined {}
  get3DObject(): ProjectileRoot | undefined { return this.target; }

  create3DObject(): void {
    let target = this.get3DObject();
    if (target) return;
    target = new ThreeRuntime.Object3D();
    target.name = this.label;
    this.target = target;
    target.matrixAutoUpdate = false;
    this.withPosition.matrixUpdate = true;
    this.withPosition.applyTo(this);
    this.createObjects(target);
  }

  get onPositionUpdate() {
    return this.withPosition.onPositionUpdate;
  }

  setPosition(position: ThreeVector3Like): void {
    this.withPosition.setPosition(position.x, position.y, position.z);
  }

  getPosition(): ProjectileVector { return this.withPosition.getPosition(); }

  update(time: number, delta: number): void {
    this.plugins.forEach((plugin) => plugin.update(time));
    if (0 < delta && !this.gameObject.isDestroyed) {
      const velocity = this.gameObject.velocity.clone();
      const offset = velocity.multiplyScalar(delta);
      this.setPosition(offset.add(this.gameObject.position.worldPosition));
    }
    this.blobShadow?.update(time, delta);
    const direction = this.gameObject.direction;
    if (
      !(!this.vxlRotWrapper && this.lastDirection !== undefined && this.lastDirection === direction)
    ) {
      if (this.shpRenderable && 2 < this.shpRenderable.frameCount) {
        this.lastDirection = direction;
        this.updateShapeFrame(direction);
      } else if (this.vxlRotWrapper) {
        const rotation = quaternionFromVec3(this.gameObject.velocity.clone().negate());
        this.vxlRotWrapper.rotation.setFromQuaternion(rotation, 'YXZ');
        if (this.gameObject.rules.vertical)
          this.vxlRotWrapper.rotation.y = ThreeRuntime.Math.degToRad(180 + direction);
        this.vxlRotWrapper.updateMatrix();
      } else if (this.sonicWaveMesh) {
        this.sonicWaveMesh.rotation.y = ThreeRuntime.Math.degToRad(direction);
        this.sonicWaveMesh.updateMatrix();
      }
    }
    if (this.gameObject.state !== this.lastState) {
      this.lastState = this.gameObject.state;
      if (this.gameObject.state === ProjectileState.Impact) {
        this.target!.visible = false;
        this.renderableManager!.createTransientAnim(this.gameObject.impactAnim, (anim) => {
          anim.setPosition(this.withPosition.getPosition());
        });
        if (this.gameObject.isNuke)
          this.lightingDirector.addEffect(new NukeLightingFx());
      }
    }
  }

  private updateShapeFrame(direction: number): void {
    let frame = 0;
    if (this.objectArt.rotates)
      frame = Math.round((((direction - 45 + 360) % 360) / 360) * 32) % 32;
    this.shpRenderable!.setFrame(frame);
  }

  private createObjects(target: ProjectileRoot): void {
    if (this.gameObject.fromWeapon.rules.isSonic) {
      const geometry = S.sonicWaveGeometry ?? (S.sonicWaveGeometry = this.createSonicWaveGeometry());
      const material = S.sonicWaveMaterial ?? (S.sonicWaveMaterial = new ThreeRuntime.MeshBasicMaterial({
        color: 48340,
        blending: ThreeRuntime.CustomBlending,
        blendEquation: ThreeRuntime.AddEquation,
        blendSrc: ThreeRuntime.DstColorFactor,
        blendDst: ThreeRuntime.OneFactor,
        transparent: true,
        opacity: 0.25,
        alphaTest: 0.01,
        depthTest: false,
        depthWrite: false,
      }));
      const mesh = this.useMeshInstancing
        ? new BatchedMesh(geometry, material)
        : new ThreeRuntime.Mesh(geometry, material);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.y = ThreeRuntime.Math.degToRad(this.gameObject.direction);
      mesh.updateMatrix();
      mesh.matrixAutoUpdate = false;
      target.add(mesh);
      this.sonicWaveMesh = mesh;
      return;
    }
    if (!this.gameObject.rules.inviso && this.gameObject.rules.imageName !== ObjectRules.IMAGE_NONE) {
      if (this.gameObject.art.isVoxel) {
        const imageName = this.objectArt.imageName.toLowerCase();
        const vxlName = imageName + '.vxl';
        const voxel = this.voxels.get(vxlName);
        if (!voxel) {
          console.warn(`VXL missing for projectile ${this.gameObject.rules.name}. Vxl file ${vxlName} not found. `);
          target.add(this.createMissingArtCube());
        } else {
        const hva = this.objectArt.noHva ? undefined : this.voxelAnims.get(imageName + '.hva');
        const builder = this.vxlBuilder = this.vxlBuilderFactory.create(voxel, hva, this.paletteRemaps, this.palette);
        builder.setExtraLight(this.extraLight);
        const model = builder.build();
        const wrapper = this.vxlRotWrapper = new ThreeRuntime.Object3D();
        wrapper.rotation.order = 'YXZ';
        wrapper.matrixAutoUpdate = false;
        wrapper.add(model);
        target.add(wrapper);
        }
      } else {
        let image: ShpFileLike | undefined;
        try {
          image = this.imageFinder.findByObjectArt(this.objectArt);
        } catch (error) {
          if (!(error instanceof ImageFinder.MissingImageError)) throw error;
          console.warn(`<${this.gameObject.rules.name}>: ` + error.message);
        }
        if (!image) {
          target.add(this.createMissingArtCube());
        } else {
        const offset = this.objectArt.getDrawOffset();
        const arcing = this.gameObject.rules.arcing;
        const shadow = this.gameObject.rules.shadow && !arcing && (image as { numImages: number }).numImages > 1;
        const renderable = ShpRenderable.factory(image, this.palette, this.camera, offset, shadow);
        renderable.setBatched(this.useSpriteBatching);
        if (this.useSpriteBatching) renderable.setBatchPalettes(this.paletteRemaps);
        renderable.setExtraLight(this.extraLight);
        renderable.create3DObject();
        this.shpRenderable = renderable;
        target.add(renderable.get3DObject());
        if (arcing) {
          const blobShadow = this.blobShadow = new BlobShadow(
            this.gameObject,
            1.5,
            this.useMeshInstancing,
          );
          blobShadow.create3DObject();
          target.add(blobShadow.get3DObject());
        }
        }
      }
      if (this.gameObject.fromWeapon.type === WeaponType.DeathWeapon) target.visible = false;
    }
  }

  private createMissingArtCube(): ThreeObject3DLike {
    const placeholder = new DebugRenderable(
      { width: 0.25, height: 0.25 },
      1,
      this.palette,
      { centerFoundation: true },
    );
    placeholder.setBatched(this.useSpriteBatching);
    if (this.useSpriteBatching) placeholder.setBatchPalettes(this.paletteRemaps);
    placeholder.create3DObject();
    const object = placeholder.get3DObject();
    if (!object) throw new Error('Missing-art cube must create a 3D object');
    return object;
  }

  private createSonicWaveGeometry(): ProjectileSonicGeometry {
    const geometry = new ThreeRuntime.PlaneBufferGeometry(
      Coords.LEPTONS_PER_TILE,
      Coords.LEPTONS_PER_TILE / 3,
      10,
      10,
    );
    const position = geometry.getAttribute('position');
    for (let index = 0; index < position.count; index++)
      position.setY(
        index,
        position.getY(index) + Math.cos((position.getX(index) * Math.PI) / Coords.LEPTONS_PER_TILE) * Coords.ISO_WORLD_SCALE,
      );
    return geometry;
  }

  onCreate(manager: ProjectileRenderableManager): void {
    this.renderableManager = manager;
    this.plugins.forEach((plugin) => plugin.onCreate(manager));
    const prismSecondary = this.gameObject.fromObject?.name === this.rules.general.prism.type &&
      this.gameObject.fromWeapon.type === WeaponType.Secondary;
    const firePixelOffset = this.gameObject.fromObject
      ? this.gameObject.fromWeapon.type === WeaponType.Primary ||
        this.gameObject.fromWeapon.type === WeaponType.DeathWeapon ||
        prismSecondary
        ? this.gameObject.fromObject.art.primaryFirePixelOffset
        : this.gameObject.fromObject.art.secondaryFirePixelOffset
      : [];
    const weaponRules = this.gameObject.fromWeapon.rules;
    if (!this.hydratingViewport && !this.gameObject.firedFromGarrison &&
        this.gameObject.fromWeapon.type !== WeaponType.DeathWeapon && !weaponRules.limboLaunch) {
      const animations = this.gameObject.firedFromOpenTransport && weaponRules.openToppedAnim
        ? [weaponRules.openToppedAnim]
        : weaponRules.anim;
      let animation: string | undefined;
      if (animations.length)
        animation = animations.length === 1
          ? animations[0]
          : animations[Math.round((((45 - this.gameObject.direction + 360) % 360) / 360) * 8) % 8];
      else if (this.gameObject.fromWeapon.warhead.rules.nukeMaker)
        animation = this.rules.audioVisual.nukeTakeOff;
      if (animation)
        manager.createTransientAnim(animation, (anim) => {
          anim.setPosition(this.gameObject.position.worldPosition);
          if (firePixelOffset.length)
            anim.extraOffset = {
              x: firePixelOffset[0],
              y: -firePixelOffset[1] / 2,
            };
        });
    }
    if (weaponRules.isLaser) {
      const source = this.gameObject.position.worldPosition.clone();
      const fireOffset = new ThreeRuntime.Vector3();
      if (firePixelOffset.length) {
        // Building weapon pixel offsets are measured from the top foundation
        // corner. ObjectPosition stores buildings at their foundation center,
        // so restore the native anchor before applying the projected pixels.
        if (this.gameObject.fromObject?.isBuilding()) {
          const foundationCenter = this.gameObject.fromObject.getFoundationCenterOffset();
          fireOffset.x -= foundationCenter.x;
          fireOffset.z -= foundationCenter.y;
        }
        const screenOffset = Coords.screenDistanceToWorld(firePixelOffset[0], 0);
        fireOffset.x += screenOffset.x;
        fireOffset.z += screenOffset.y;
        fireOffset.y = Coords.tileHeightToWorld(-firePixelOffset[1] / (Coords.ISO_TILE_SIZE / 2));
      }
      const target = this.gameObject.target.getWorldCoords().clone();
      if (this.gameObject.fromObject?.name === this.rules.general.prism.type &&
        this.gameObject.fromWeapon.type === WeaponType.Secondary) {
        fireOffset.y += this.gameObject.fromObject.art.primaryFireFlh.vertical;
        target.add(fireOffset);
      }
      source.add(fireOffset);
      const color = new ThreeRuntime.Color(weaponRules.isHouseColor ? this.gameObject.fromPlayer.color.asHex() : 16711680);
      const duration = weaponRules.laserDuration / GameSpeed.BASE_TICKS_PER_SECOND / this.gameSpeed.value;
      const width = 2 * (1 < this.gameObject.baseDamageMultiplier ? 2 : 1);
      manager.addEffect(new LaserFx(this.camera, source, target, color, duration, width));
    }
    if (weaponRules.isElectricBolt) {
      const source = this.gameObject.position.worldPosition.clone();
      if (this.gameObject.fromObject?.isBuilding()) source.y += Coords.tileHeightToWorld(1);
      const target = this.gameObject.target.getWorldCoords();
      const primaryColor = new ThreeRuntime.Color(this.specialPalette.getColorAsHex(weaponRules.isAlternateColor ? 5 : 10));
      const secondaryColor = new ThreeRuntime.Color(this.specialPalette.getColorAsHex(15));
      const duration = 1 / this.gameSpeed.value;
      manager.addEffect(new TeslaFx(source, target, primaryColor, secondaryColor, duration));
    }
    if (weaponRules.isRadBeam) {
      const source = this.gameObject.position.worldPosition.clone();
      const target = this.gameObject.target.getWorldCoords().clone();
      const color = this.gameObject.fromWeapon.warhead.rules.temporal
        ? new ThreeRuntime.Color(...this.rules.audioVisual.chronoBeamColor.map((value) => value / 255) as [number, number, number])
        : new ThreeRuntime.Color(...this.rules.radiation.radColor.map((value) => value / 255) as [number, number, number]);
      const duration = 1 / this.gameSpeed.value;
      manager.addEffect(new RadBeamFx(this.camera, source, target, color, duration, 1));
    }
    if (this.objectArt.useLineTrail) {
      const color = new ThreeRuntime.Color().fromArray(this.objectArt.lineTrailColor.map((value) => value / 255));
      const lineTrail = new LineTrailFx(
        () => this.target,
        color,
        this.objectArt.lineTrailColorDecrement,
        this.gameSpeed,
        this.camera,
      );
      manager.addEffect(lineTrail);
      this.lineTrailFx = lineTrail;
    }
    if (weaponRules.useSparkParticles) {
      const position = this.gameObject.position.worldPosition.clone();
      const duration = 20 / GameSpeed.BASE_TICKS_PER_SECOND;
      manager.addEffect(new SparkFx(position, new ThreeRuntime.Color(1, 1, 1), duration, this.gameSpeed));
    }
  }

  onRemove(manager: ProjectileRenderableManager): void {
    this.renderableManager = undefined;
    this.plugins.forEach((plugin) => plugin.onRemove(manager));
    if (this.gameObject.overshootTiles) this.lineTrailFx?.stopTracking();
    this.lineTrailFx?.requestFinishAndDispose();
  }

  onViewportEnter(): void {
    this.hydratingViewport = true;
    this.plugins.forEach(plugin => plugin.onViewportEnter?.());
  }

  onViewportLeave(manager: ProjectileRenderableManager): void {
    this.renderableManager = undefined;
    this.plugins.forEach(plugin => plugin.onViewportLeave ? plugin.onViewportLeave(manager) : plugin.onRemove?.(manager));
    this.lineTrailFx?.removeAndDispose();
    this.lineTrailFx = undefined;
  }

  dispose(): void {
    this.plugins.forEach((plugin) => plugin.dispose());
    this.shpRenderable?.dispose();
    this.vxlBuilder?.dispose();
    this.blobShadow?.dispose();
  }
}

__export_Projectile = S;
export { __export_Projectile as Projectile };
