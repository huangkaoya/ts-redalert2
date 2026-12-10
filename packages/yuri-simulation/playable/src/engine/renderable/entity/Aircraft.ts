import { Coords } from '../../../game/Coords';
import { WithPosition } from '../WithPosition';
import { DebugUtils } from '../../gfx/DebugUtils';
import { getRandomInt } from '../../../util/math';
import { VeteranLevel } from '../../../game/gameobject/unit/VeteranLevel';
import { HighlightAnimRunner } from './HighlightAnimRunner';
import { AnimationState } from '../../Animation';
import { DeathType } from '../../../game/gameobject/common/DeathType';
import { InvulnerableAnimRunner } from './InvulnerableAnimRunner';
import { BoxIntersectObject3D } from './BoxIntersectObject3D';
import { RotorHelper, type RotorAnimation } from './unit/RotorHelper';
import { ExtraLightHelper } from './unit/ExtraLightHelper';
import { DebugRenderable } from '../DebugRenderable';
import type { Palette } from '../../../data/Palette';
import type { AnimRunnerSpeed } from './AnimRunnerTypes';
import type {
  AircraftGameObject,
  AircraftLighting,
  AircraftObjectArt,
  AircraftObjectRules,
  AircraftPlugin,
  AircraftPosition,
  AircraftRenderableManager,
  AircraftRoot,
  AircraftRules,
  AircraftThreeRuntime,
  AircraftVector,
  AircraftVxlBuilder,
  AircraftVxlBuilderFactory,
} from './AircraftTypes';
import type { PipOverlayRenderable } from './PipOverlayTypes';

const ThreeRuntime = THREE as never as AircraftThreeRuntime;
const warnedMissingRotorSections = new Set<string>();

function warnMissingRotorSection(objectName: string, sectionName: string): void {
  const key = `${objectName}:${sectionName}`;
  if (warnedMissingRotorSections.has(key)) return;
  warnedMissingRotorSections.add(key);
  console.warn(`Aircraft "${objectName}" VXL section "${sectionName}" not found. Skipping configured rotor.`);
}

let __export_Aircraft: typeof f;

class f {
  private readonly objectArt: AircraftObjectArt;
  private readonly objectRules: AircraftObjectRules;
  private readonly label: string;
  private readonly rotorSpeeds: number[] = [];
  private readonly vxlBuilders: AircraftVxlBuilder[] = [];
  private readonly highlightAnimRunner: InstanceType<typeof HighlightAnimRunner>;
  private readonly invulnAnimRunner: InstanceType<typeof InvulnerableAnimRunner>;
  private readonly plugins: AircraftPlugin[] = [];
  private paletteRemaps!: Palette[];
  private lastOwnerColor!: Parameters<Palette['remap']>[0];
  private withPosition!: AircraftPosition;
  private baseExtraLight!: AircraftVector;
  private extraLight!: AircraftVector;
  private target: AircraftRoot | undefined;
  private tiltObj!: AircraftRoot;
  private posObj: AircraftRoot | undefined;
  private rotors: AircraftRoot[] | undefined;
  private rotorDefs: (RotorAnimation & { axis: ThreeVector3Like; name: string })[] | undefined;
  private placeholder: DebugRenderable | undefined;
  private lastVeteranLevel: VeteranLevel | undefined;
  private lastInvulnerable: boolean | undefined;
  private lastWarpedOut: boolean | undefined;
  private lastCloaked: boolean | undefined;

  constructor(
    private readonly gameObject: AircraftGameObject,
    private readonly rules: AircraftRules,
    private readonly voxels: ReadonlyMap<string, unknown>,
    private readonly voxelAnims: ReadonlyMap<string, unknown>,
    private readonly palette: Palette,
    _camera: unknown,
    private readonly lighting: AircraftLighting,
    private readonly debugFrame: { value: boolean },
    private readonly gameSpeed: AnimRunnerSpeed,
    private readonly selectionModel: unknown,
    private readonly vxlBuilderFactory: AircraftVxlBuilderFactory,
    private readonly useSpriteBatching: boolean,
    private readonly pipOverlay: PipOverlayRenderable | undefined,
  ) {
    this.highlightAnimRunner = new HighlightAnimRunner(this.gameSpeed);
    this.invulnAnimRunner = new InvulnerableAnimRunner(this.gameSpeed);
    this.objectRules = gameObject.rules;
    this.objectArt = gameObject.art;
    this.label = 'aircraft_' + this.objectRules.name;
    this.init();
  }

  private init(): void {
    this.paletteRemaps = [...this.rules.colors.values()].map((color) => this.palette.clone().remap(color));
    this.palette.remap(this.gameObject.owner.color);
    this.lastOwnerColor = this.gameObject.owner.color;
    this.withPosition = new WithPosition();
    this.updateBaseLight();
    this.extraLight = new ThreeRuntime.Vector3().copy(this.baseExtraLight);
  }

  private updateBaseLight(): void {
    this.baseExtraLight = new ThreeRuntime.Vector3().setScalar(
      this.lighting.computeNoAmbient(this.objectArt.lightingType, this.gameObject.tile) +
        this.rules.audioVisual.extraAircraftLight,
    );
  }

  updateLighting(): void {
    this.plugins.forEach((plugin) => plugin.updateLighting?.());
    this.updateBaseLight();
    this.extraLight.copy(this.baseExtraLight);
  }

  get3DObject(): AircraftRoot | undefined { return this.target; }
  getIntersectTarget(): AircraftRoot | undefined { return this.target; }

  getUiName(): string {
    const name = this.plugins.reduce<string | undefined>((result, plugin) => plugin.getUiNameOverride?.() ?? result, undefined);
    return name !== undefined ? name : this.gameObject.getUiName();
  }

  create3DObject(): void {
    let target = this.get3DObject();
    if (target) return;
    target = new BoxIntersectObject3D(
      new ThreeRuntime.Vector3(1, 1 / 3, 1).multiplyScalar(
        Coords.LEPTONS_PER_TILE * (this.gameObject.rules.spawned ? 0.5 : 1),
      ),
    ) as AircraftRoot;
    target.name = this.label;
    target.userData.id = this.gameObject.id;
    this.target = target;
    target.matrixAutoUpdate = false;
    this.withPosition.matrixUpdate = true;
    this.withPosition.applyTo(this);
    this.createObjects(target);
    this.vxlBuilders.forEach((builder) => builder.setExtraLight(this.extraLight));
    if (this.pipOverlay) {
      this.pipOverlay.create3DObject();
      this.posObj?.add(this.pipOverlay.get3DObject());
    }
  }

  get onPositionUpdate() {
    return this.withPosition.onPositionUpdate;
  }
  setPosition(position: ThreeVector3Like): void { this.withPosition.setPosition(position.x, position.y, position.z); }
  getPosition(): AircraftVector { return this.withPosition.getPosition(); }
  registerPlugin(plugin: import('./plugin/EntityPluginTypes').RenderableEntityPlugin): void { this.plugins.push(plugin as AircraftPlugin); }

  highlight(): void {
    if (this.plugins.some((plugin) => plugin.shouldDisableHighlight?.())) return;
    if (this.highlightAnimRunner.animation.getState() !== AnimationState.RUNNING) this.highlightAnimRunner.animate(2);
  }

  update(time: number): void {
    this.plugins.forEach((plugin) => plugin.update(time));
    this.pipOverlay?.update(time);
    if (this.gameObject.veteranLevel !== this.lastVeteranLevel) {
      if (this.gameObject.veteranLevel === VeteranLevel.Elite && this.lastVeteranLevel !== undefined)
        this.highlightAnimRunner.animate(30);
      this.lastVeteranLevel = this.gameObject.veteranLevel;
    }
    const highlightChanged = this.highlightAnimRunner.shouldUpdate();
    const invulnerable = this.gameObject.invulnerableTrait.isActive();
    const invulnerabilityChanged = invulnerable !== this.lastInvulnerable;
    if ((this.lastInvulnerable = invulnerable) && invulnerabilityChanged) this.invulnAnimRunner.animate();
    if (this.invulnAnimRunner.shouldUpdate()) this.invulnAnimRunner.tick(time);
    if (highlightChanged || invulnerabilityChanged) {
      if (highlightChanged) this.highlightAnimRunner.tick(time);
      const invulnerabilityAmount = invulnerable ? this.invulnAnimRunner.getValue() : 0;
      const highlightAmount = this.highlightAnimRunner.getValue() || invulnerabilityAmount;
      ExtraLightHelper.multiplyVxl(
        this.extraLight,
        this.baseExtraLight,
        this.lighting.getAmbientIntensity(),
        highlightAmount,
      );
    }
    const warpedOut = this.gameObject.warpedOutTrait.isActive();
    const warpedOutChanged = warpedOut !== this.lastWarpedOut;
    this.lastWarpedOut = warpedOut;
    const cloaked = this.gameObject.cloakableTrait?.isCloaked();
    const cloakedChanged = cloaked !== this.lastCloaked;
    this.lastCloaked = cloaked;
    if (warpedOutChanged || cloakedChanged) {
      const opacity = warpedOut || cloaked ? 0.5 : 1;
      this.vxlBuilders.forEach((builder) => builder.setOpacity(opacity));
      this.placeholder?.setOpacity(opacity);
    }
    const ownerColor = this.gameObject.owner.color;
    if (this.lastOwnerColor !== ownerColor) {
      this.palette.remap(ownerColor);
      this.lastOwnerColor = ownerColor;
      this.vxlBuilders.forEach((builder) => builder.setPalette(this.palette));
      this.placeholder?.setPalette(this.palette);
    }
    this.updateVxlRotation();
  }

  private updateVxlRotation(): void {
    const { pitch, yaw, roll } = this.gameObject;
    this.tiltObj.rotation.z = ThreeRuntime.Math.degToRad(roll);
    this.tiltObj.rotation.x = ThreeRuntime.Math.degToRad(pitch);
    this.tiltObj.rotation.y = ThreeRuntime.Math.degToRad(yaw);
    this.rotors?.forEach((rotor, index) => {
      const definition = this.rotorDefs?.[index] ?? this.objectArt.rotors![index];
      this.rotorSpeeds[index] = RotorHelper.computeRotationStep(
        this.gameObject,
        this.rotorSpeeds[index] ?? 0,
        definition,
      );
      if (this.rotorSpeeds[index]) {
        rotor.rotateOnAxis(definition.axis, this.rotorSpeeds[index]);
        rotor.updateMatrix();
      }
    });
  }

  private createObjects(target: AircraftRoot): void {
    if (this.debugFrame.value) {
      const debugFrame = DebugUtils.createWireframe({ width: 1, height: 1 }, 1);
      debugFrame.translateX(-Coords.getWorldTileSize() / 2);
      debugFrame.translateZ(-Coords.getWorldTileSize() / 2);
      target.add(debugFrame);
    }
    const tilt = this.tiltObj = new ThreeRuntime.Object3D();
    tilt.rotation.order = 'YXZ';
    tilt.add(this.createMainObject());
    const position = this.posObj = new ThreeRuntime.Object3D();
    position.matrixAutoUpdate = false;
    position.add(tilt);
    target.add(position);
  }

  private createMainObject(): AircraftRoot {
    const imageName = this.objectArt.imageName.toLowerCase();
    const vxlName = imageName + '.vxl';
    const voxel = this.voxels.get(vxlName);
    if (!voxel) {
      console.warn(`VXL missing for aircraft ${this.objectRules.name}. Vxl file ${vxlName} not found. `);
      this.placeholder = new DebugRenderable(
        { width: 0.5, height: 0.5 },
        this.objectArt.height,
        this.palette,
        { centerFoundation: true },
      );
      this.placeholder.setBatched(this.useSpriteBatching);
      if (this.useSpriteBatching) this.placeholder.setBatchPalettes(this.paletteRemaps);
      this.placeholder.create3DObject();
      return this.placeholder.get3DObject()! as AircraftRoot;
    }
    const hva = this.objectArt.noHva ? undefined : this.voxelAnims.get(imageName + '.hva');
    const palettes = [...this.rules.colors.values()].map((color) => this.palette.clone().remap(color));
    const builder = this.vxlBuilderFactory.create(voxel, hva, palettes, this.palette);
    this.vxlBuilders.push(builder);
    if (this.objectArt.hasShadow === false) builder.setShadow(false);
    const mainObject = builder.build();
    if (this.objectArt.rotors) {
      this.rotors = [];
      this.rotorDefs = [];
      this.objectArt.rotors.forEach((rotor) => {
        const section = builder.getSection(rotor.name);
        if (section) {
          this.rotors!.push(section);
          this.rotorDefs!.push(rotor);
        } else warnMissingRotorSection(this.objectRules.name, rotor.name);
      });
      if (!this.rotors.length) {
        this.rotors = undefined;
        this.rotorDefs = undefined;
      }
    }
    return mainObject;
  }

  onCreate(manager: AircraftRenderableManager): void {
    this.plugins.forEach((plugin) => plugin.onCreate(manager));
  }

  onRemove(manager: AircraftRenderableManager): void {
    this.plugins.forEach((plugin) => plugin.onRemove(manager));
    if (
      this.gameObject.isDestroyed &&
      this.objectRules.explosion.length &&
      this.gameObject.deathType !== DeathType.Temporal &&
      this.gameObject.deathType !== DeathType.None
    ) {
      const animation = this.objectRules.explosion[getRandomInt(0, this.objectRules.explosion.length - 1)];
      manager.createTransientAnim(animation, (anim) => {
        let position = this.withPosition.getPosition();
        if (this.gameObject.rules.missileSpawn)
          position = position.clone().add(
            this.gameObject.moveTrait.velocity
              .clone()
              .setLength(this.rules.general.getMissileRules(this.gameObject.name).bodyLength),
          );
        anim.setPosition(position);
      });
    }
  }

  onViewportEnter(): void {
    this.plugins.forEach(plugin => plugin.onViewportEnter?.());
  }

  onViewportLeave(manager: AircraftRenderableManager): void {
    this.plugins.forEach(plugin => plugin.onViewportLeave ? plugin.onViewportLeave(manager) : plugin.onRemove?.(manager));
  }

  dispose(): void {
    this.plugins.forEach((plugin) => plugin.dispose());
    this.pipOverlay?.dispose();
    this.vxlBuilders.forEach((builder) => builder.dispose());
    this.placeholder?.dispose();
  }
}

__export_Aircraft = f;
export { __export_Aircraft as Aircraft };
