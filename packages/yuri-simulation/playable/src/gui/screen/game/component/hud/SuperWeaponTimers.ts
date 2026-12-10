import { jsx } from '../../../../jsx/jsx';
import { UiObject } from '../../../../UiObject';
import { UiComponent } from '../../../../jsx/UiComponent';
import { HtmlContainer } from '../../../../HtmlContainer';
import { SpriteUtils } from '../../../../../engine/gfx/SpriteUtils';
import { CanvasUtils } from '../../../../../engine/gfx/CanvasUtils';
import { GameSpeed } from '../../../../../game/GameSpeed';
import { formatTimeDuration } from '../../../../../util/format';
import type { CanvasSpriteMaterial, CanvasSpriteMesh, CanvasSpriteTexture } from '../../../../../engine/renderable/CanvasSpriteTypes';

interface TimerColor {
  asHexString(): string;
}

interface TimerSuperWeapon {
  rules: { showTimer: boolean; uiName: string };
  getTimerSeconds(): number;
}

interface TimerPlayer {
  defeated: boolean;
  color: TimerColor;
  superWeaponsTrait?: { getAll(): TimerSuperWeapon[] };
  powerTrait?: { getBlackoutDuration(): number };
}

interface SuperWeaponTimerProps {
  x?: number;
  y?: number;
  width: number;
  height: number;
  zIndex?: number;
  stalemateDetectTrait?: { isStale(): boolean; getCountdownTicks(): number };
  strings: StringLookup;
  countdownTimer: { isRunning(): boolean; getSeconds(): number; text?: string };
  localPlayer?: { color: TimerColor };
  players: TimerPlayer[];
}

interface TimerEntry {
  text: string;
  color: string;
  flash: boolean;
}

interface SuperWeaponTimersThreeRuntime {
  Texture: new (canvas: HTMLCanvasElement) => CanvasSpriteTexture;
  MeshBasicMaterial: new (parameters: { map: CanvasSpriteTexture; side: unknown; transparent: boolean }) => CanvasSpriteMaterial;
  Mesh: new (geometry: ThreeBufferGeometryLike, material: CanvasSpriteMaterial) => CanvasSpriteMesh;
  NearestFilter: unknown;
  DoubleSide: unknown;
}

const ThreeRuntime = THREE as never as SuperWeaponTimersThreeRuntime;

export class SuperWeaponTimers extends UiComponent<SuperWeaponTimerProps, UiObject> {
  private ctx!: CanvasRenderingContext2D;
  private texture!: CanvasSpriteTexture;
  private mesh!: CanvasSpriteMesh;
  private lastUpdate: number | undefined;
  private lastHasTimers: boolean | undefined;

  createUiObject(): UiObject {
    const object = new UiObject(new THREE.Object3D(), new HtmlContainer());
    object.setPosition(this.props.x || 0, this.props.y || 0);
    const canvas = document.createElement('canvas');
    canvas.width = this.props.width;
    canvas.height = this.props.height;
    this.ctx = canvas.getContext('2d', { alpha: true }) as CanvasRenderingContext2D;
    this.texture = this.createTexture(canvas);
    this.mesh = this.createMesh(this.props.width, this.props.height);
    return object;
  }

  private createTexture(canvas: HTMLCanvasElement): CanvasSpriteTexture {
    const texture = new ThreeRuntime.Texture(canvas);
    texture.needsUpdate = true;
    texture.flipY = false;
    texture.minFilter = ThreeRuntime.NearestFilter;
    texture.magFilter = ThreeRuntime.NearestFilter;
    return texture;
  }

  private createMesh(width: number, height: number): CanvasSpriteMesh {
    const spriteGeometry = SpriteUtils.createRectGeometry(width, height);
    SpriteUtils.addRectUvs(spriteGeometry, { x: 0, y: 0, width, height }, { width, height });
    spriteGeometry.translate(width / 2, height / 2, 0);
    const material = new ThreeRuntime.MeshBasicMaterial({ map: this.texture, side: ThreeRuntime.DoubleSide, transparent: true });
    const mesh = new ThreeRuntime.Mesh(spriteGeometry, material);
    mesh.frustumCulled = false;
    return mesh;
  }

  defineChildren() {
    return jsx('mesh', { zIndex: this.props.zIndex }, this.mesh);
  }

  onFrame(time: number): void {
    if (!this.lastUpdate || 100 <= time - this.lastUpdate) {
      this.lastUpdate = time;
      const timers: TimerEntry[] = [];
      if (this.props.stalemateDetectTrait?.isStale()) {
        const seconds = Math.floor(this.props.stalemateDetectTrait.getCountdownTicks() / GameSpeed.BASE_TICKS_PER_SECOND);
        timers.push({
          text: this.props.strings.get('TS:StalemateTimer') + '   ' + formatTimeDuration(seconds, true),
          color: 'red',
          flash: true,
        });
      }
      const countdownTimer = this.props.countdownTimer;
      if (countdownTimer.isRunning()) {
        const seconds = countdownTimer.getSeconds();
        const text = (countdownTimer.text !== undefined ? this.props.strings.get(countdownTimer.text) + '   ' : '') + formatTimeDuration(seconds, true);
        timers.push({ text, color: this.props.localPlayer?.color.asHexString() ?? 'white', flash: false });
      }
      for (const player of this.props.players) {
        if (!player.defeated) {
          const superWeapons = player.superWeaponsTrait?.getAll();
          const blackoutSeconds = (player.powerTrait?.getBlackoutDuration() ?? 0) / GameSpeed.BASE_TICKS_PER_SECOND;
          if (superWeapons?.length || blackoutSeconds) {
            const color = player.color.asHexString();
            const playerTimers: { seconds: number; label: string }[] = [];
            if (superWeapons) {
              for (const superWeapon of superWeapons) {
                if (superWeapon.rules.showTimer) {
                  playerTimers.push({ seconds: superWeapon.getTimerSeconds(), label: this.props.strings.get(superWeapon.rules.uiName) });
                }
              }
            }
            if (blackoutSeconds) playerTimers.push({ seconds: blackoutSeconds, label: this.props.strings.get('MSG:BlackoutTimer') });
            for (const { seconds, label } of playerTimers) {
              const roundedSeconds = Math.floor(seconds);
              timers.push({
                text: label + '   ' + formatTimeDuration(roundedSeconds, true),
                color,
                flash: roundedSeconds === 0,
              });
            }
          }
        }
      }
      const hasTimers = !!timers.length;
      if (hasTimers !== this.lastHasTimers || hasTimers) {
        this.lastHasTimers = hasTimers;
        this.ctx.clearRect(0, 0, this.props.width, this.props.height);
        let offset = this.props.height - 20;
        for (let { text, color, flash } of timers) {
          if (flash) color = Math.floor(time / 1000) % 2 ? color : 'orange';
          offset -= this.drawLine(text, color, offset);
        }
        this.texture.needsUpdate = true;
      }
    }
  }

  private drawLine(text: string, color: string, offset: number): number {
    return CanvasUtils.drawText(this.ctx, text, 0, offset, {
      color,
      fontFamily: "'Fira Sans Condensed', Arial, sans-serif",
      fontSize: 12,
      fontWeight: '500',
      paddingTop: 6,
      height: 20,
      backgroundColor: 'rgba(0, 0, 0, .75)',
      textAlign: 'right',
      paddingLeft: 4,
      paddingRight: 4,
    }).height;
  }

  onDispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}
