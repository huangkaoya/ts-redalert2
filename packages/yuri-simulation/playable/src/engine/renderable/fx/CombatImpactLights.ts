import { Coords } from '../../../game/Coords';
import type { CombatImpactLightEvent } from '../../../game/event/CombatImpactLightEvent';

const textureSize = 64;
const rgbaFormat = (THREE as typeof THREE & { RGBAFormat: unknown }).RGBAFormat;

export type LightSprite = {
  sprite: ThreeSpriteLike;
  material: ThreeMaterialLike & { opacity: number };
};

type ActiveLight = LightSprite & {
  bornOnTick: number;
  size: number;
};

/** How bright a light is, in 64ths of its size, at each of its 80 stages (gamemd 0x83358C). */
export function lightStageScale(stage: number): number {
  return stage < 12 ? 5 * (stage + 1) : stage < 16 ? Math.min(63, 49 + stage) : 79 - stage;
}

/** A flash moves eight stages a tick: it grows rapidly for two simulation ticks, then fades over eight. */
export function flashScale(ticks: number): number | undefined {
  const stage = ticks * 8;
  return stage >= 0 && stage < 80 ? lightStageScale(stage) : undefined;
}

export function createLightTexture(): ThreeDataTextureLike {
  const pixels = new Uint8Array(textureSize * textureSize * 4).fill(255);
  for (let y = 0; y < textureSize; y++) {
    for (let x = 0; x < textureSize; x++) {
      const radius = Math.hypot(x + 0.5 - textureSize / 2, y + 0.5 - textureSize / 2) / (textureSize / 2);
      pixels[(y * textureSize + x) * 4 + 3] = Math.max(0, Math.round((1 - radius) * 255));
    }
  }
  const texture = new THREE.DataTexture(pixels, textureSize, textureSize, rgbaFormat);
  texture.needsUpdate = true;
  return texture;
}

/** A light at a world position, hidden until it is first shown. */
export function createLightSprite(texture: ThreeDataTextureLike, position: ThreeVector3Like): LightSprite {
  const material = new THREE.SpriteMaterial({
    color: 0xffffff, transparent: true, depthWrite: false, depthTest: false, map: texture,
  }) as LightSprite['material'];
  const sprite = new THREE.Sprite(material);
  sprite.position.copy(position);
  sprite.renderOrder = 999998; // Compose the light over the world and below the shroud.
  sprite.visible = false;
  return { sprite, material };
}

export function showLight(light: LightSprite, size: number, scale: number): void {
  const step = Math.trunc(size * scale / 64);
  const radius = 2 * step + 1;
  light.sprite.visible = true;
  light.sprite.scale.set(radius * 2 * Coords.ISO_WORLD_SCALE, radius * Coords.ISO_WORLD_SCALE, 1);
  light.material.opacity = (12 + step * 4) / 255;
}

export class CombatImpactLights {
  private readonly root = new THREE.Object3D();
  private lights: ActiveLight[] = [];
  private texture?: ThreeDataTextureLike;

  constructor(private readonly currentTick: () => number) {}

  get3DObject(): ThreeObject3DLike { return this.root; }
  create3DObject(): void {}

  add(event: CombatImpactLightEvent): void {
    this.texture ??= createLightTexture();
    const light = createLightSprite(this.texture, event.position);
    this.root.add(light.sprite);
    this.lights.push({ ...light, bornOnTick: this.currentTick(), size: event.size });
  }

  update(): void {
    if (!this.lights.length) return;
    const tick = this.currentTick();
    this.lights = this.lights.filter(light => {
      const scale = flashScale(tick - light.bornOnTick);
      if (scale === undefined) {
        this.remove(light);
        return false;
      }
      showLight(light, light.size, scale);
      return true;
    });
  }

  dispose(): void {
    for (const light of this.lights) this.remove(light);
    this.lights = [];
    this.texture?.dispose();
    this.texture = undefined;
  }

  private remove(light: ActiveLight): void {
    this.root.remove(light.sprite);
    light.material.dispose();
  }
}
