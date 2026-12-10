import type { IniFile } from '../../data/IniFile';

/**
 * The light of a spark ParticleSystem (`LightSize=`), from the spark branch of ParticleSystemClass::AI
 * (gamemd 0x62E840) and its draw (0x62E280).
 *
 * Without `OneFrameLight=` it is one fading flash, lit on the system's first frame and only when that frame
 * spawns sparks: always for a one-frame system, otherwise on the `SpawnSparkPercentage=` roll. With it the
 * light is redrawn every frame the system still has sparks, scaled by how many.
 */
export type SparkLight =
  | { size: number; oneFrame: false; chance: number }
  | { size: number; oneFrame: true };

/** One spark ParticleSystem as the renderer emits it, at a world position. */
export interface SparkBurst {
  x: number;
  y: number;
  z: number;
  particleCount: number;
  spawnFrames: number;
  color: number;
  light: SparkLight | undefined;
}

export type SparkSystem = Pick<SparkBurst, 'particleCount' | 'spawnFrames' | 'color' | 'light'>;

/** `[CombatDamage] DefaultSparkSystem=`, when it names a BehavesLike=Spark system that emits. */
export function readDefaultSparkSystem(ini: Pick<IniFile, 'getSection'>): SparkSystem | undefined {
  const systemName = ini.getSection('CombatDamage')?.getString('DefaultSparkSystem');
  const system = systemName ? ini.getSection(systemName) : undefined;
  if (system?.getString('BehavesLike').toLowerCase() !== 'spark') return undefined;
  const particle = ini.getSection(system.getString('HoldsWhat'));
  const firstColor = particle?.getString('ColorList').match(/\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/);
  const color = firstColor ? (Number(firstColor[1]) << 16) | (Number(firstColor[2]) << 8) | Number(firstColor[3]) : 0xffffff;
  // ParticleSystemTypeClass defaults (0x6440DB, 0x644171): a cap of 50 and no spark frames at all.
  const particleCount = Math.trunc(system.getNumber('ParticleCap', 50));
  const spawnFrames = Math.trunc(system.getNumber('SparkSpawnFrames'));
  if (particleCount <= 0 || spawnFrames <= 0) return undefined;
  const size = Math.trunc(system.getNumber('LightSize'));
  const light: SparkLight | undefined = size <= 0 ? undefined
    : system.getBool('OneFrameLight') ? { size, oneFrame: true }
      : { size, oneFrame: false, chance: spawnFrames === 1 ? 1 : system.getNumber('SpawnSparkPercentage') };
  return { particleCount, spawnFrames, color, light };
}
