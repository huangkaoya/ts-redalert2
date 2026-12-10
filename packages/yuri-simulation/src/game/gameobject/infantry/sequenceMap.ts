import { ZoneType } from '../unit/ZoneType';
import { SequenceType } from '../../art/SequenceType';
import { StanceType } from './StanceType';
import { InfDeathType } from './InfDeathType';

export interface InfantrySequenceArt { sequences: ReadonlyMap<SequenceType, unknown>; }
export interface InfantrySequenceObject { zone: ZoneType; rules: { isHuman: boolean }; art: InfantrySequenceArt; isCrashing: boolean; }
export interface InfantryAnimationRules {
  audioVisual: {
    infantryExplode?: string;
    flamingInfantry?: string;
    infantryHeadPop?: string;
    infantryNuked?: string;
    infantryVirus?: string;
    infantryMutate?: string;
    infantryBrute?: string;
  };
  animationNames: Iterable<string>;
}

export const getFireSequenceBy = (zone: ZoneType, stance: StanceType = StanceType.None): SequenceType => stance === StanceType.Deployed ? SequenceType.DeployedFire : zone === ZoneType.Water ? SequenceType.WetAttack : zone === ZoneType.Air ? SequenceType.FireFly : stance === StanceType.Prone ? SequenceType.FireProne : SequenceType.FireUp;
export const getMoveSequenceBy = (zone: ZoneType, stance: StanceType, panicking: boolean, carrying = false): SequenceType => {
  if (carrying && zone !== ZoneType.Air && zone !== ZoneType.Water && stance !== StanceType.Prone)
    return SequenceType.Carry;
  return zone === ZoneType.Air ? SequenceType.Fly : zone === ZoneType.Water ? SequenceType.Swim : stance === StanceType.Prone ? SequenceType.Crawl : panicking ? SequenceType.Panic : SequenceType.Walk;
};
export const getIdleSequenceBy = (zone: ZoneType, stance: StanceType = StanceType.None): SequenceType[] | undefined => stance === StanceType.Deployed ? [SequenceType.DeployedIdle] : zone === ZoneType.Water ? [SequenceType.WetIdle1, SequenceType.WetIdle2] : zone !== ZoneType.Air ? [SequenceType.Idle1, SequenceType.Idle2] : undefined;
export const getStillSequenceBy = (zone: ZoneType, stance: StanceType = StanceType.None): SequenceType => stance === StanceType.Deployed ? SequenceType.Deployed : zone === ZoneType.Water ? SequenceType.Tread : zone === ZoneType.Air ? SequenceType.Hover : stance === StanceType.Prone ? SequenceType.Prone : stance === StanceType.Guard ? SequenceType.Guard : stance === StanceType.Paradrop ? SequenceType.Paradrop : SequenceType.Ready;
export const getStanceTransitionSequenceBy = (from: StanceType | undefined, to: StanceType): SequenceType | undefined => from === StanceType.Prone ? SequenceType.Up : to === StanceType.Prone ? SequenceType.Down : from === StanceType.Deployed ? SequenceType.Undeploy : to === StanceType.Deployed ? SequenceType.Deploy : to === StanceType.Cheer ? SequenceType.Cheer : undefined;
export const getCrashingSequences = (object: Pick<InfantrySequenceObject, 'art'>): SequenceType[] | undefined => { const available = [...object.art.sequences.keys()]; const sequences = [SequenceType.AirDeathStart, SequenceType.AirDeathFalling].filter((sequence) => available.includes(sequence)); return sequences.length ? sequences : undefined; };
export const getDeathSequence = (object: InfantrySequenceObject, death: InfDeathType): SequenceType[] | undefined => { const zone = object.zone, human = object.rules.isHuman, available = [...object.art.sequences.keys()]; let sequences: SequenceType[] | undefined; object.isCrashing ? (sequences = [SequenceType.AirDeathFinish]) : zone === ZoneType.Air ? (sequences = [SequenceType.Tumble]) : zone === ZoneType.Water ? (![InfDeathType.Gunfire, InfDeathType.Explode].includes(death) && human) || (sequences = [SequenceType.WetDie1, SequenceType.WetDie2]) : death !== InfDeathType.Gunfire && human ? death === InfDeathType.Explode && (sequences = [SequenceType.Die2]) : (sequences = [SequenceType.Die1]); return sequences && ((sequences = sequences.filter((sequence) => available.includes(sequence))), sequences.length || (sequences = undefined)), sequences; };
export const getDeathAnim = (rules: InfantryAnimationRules, death: InfDeathType): string | undefined =>
  death === InfDeathType.ExplodeAlt
    ? rules.audioVisual.infantryExplode
    : death === InfDeathType.Fire
      ? rules.audioVisual.flamingInfantry
      : death === InfDeathType.Electro
        ? [...rules.animationNames][1]
        : death === InfDeathType.HeadExplode
          ? rules.audioVisual.infantryHeadPop
          : death === InfDeathType.Nuke
            ? rules.audioVisual.infantryNuked
            : death === InfDeathType.Virus
              ? rules.audioVisual.infantryVirus
              : death === InfDeathType.Mutate
                ? rules.audioVisual.infantryMutate
                : death === InfDeathType.Brute
                  ? rules.audioVisual.infantryBrute
                  : undefined;
export interface FindSequenceOptions {
  /** YR slave dig-in-place (artmd SlaveSequence Shovel=). */
  shoveling?: boolean;
  /** YR slave carrying ore (artmd SlaveSequence Carry=). */
  carrying?: boolean;
}

// This order is part of the renderer contract: findSequence(zone, stance, isMoving, isFiring, isPanicked, available[, options]).
export const findSequence = (
  zone: ZoneType,
  stance: StanceType,
  moving: boolean,
  firing: boolean,
  panicking: boolean,
  available: SequenceType[],
  options: FindSequenceOptions = {},
): SequenceType => {
  const has = (sequence: SequenceType) => -1 !== available.indexOf(sequence);
  let sequence: SequenceType | undefined;
  // Slave dig overrides FireUp — dedicated Shovel frames, not the combat FireUp set.
  if (options.shoveling && has(SequenceType.Shovel)) return SequenceType.Shovel;
  firing &&
    ((sequence = getFireSequenceBy(zone, stance)),
    has(sequence) || ((sequence = getFireSequenceBy(zone)), has(sequence) || (sequence = undefined)));
  sequence === undefined &&
    moving &&
    ((sequence = getMoveSequenceBy(zone, stance, panicking, !!options.carrying && has(SequenceType.Carry))),
    has(sequence) ||
      ((sequence = getMoveSequenceBy(zone, StanceType.None, panicking, !!options.carrying && has(SequenceType.Carry))),
      has(sequence) || (sequence = undefined)));
  return (
    sequence === undefined &&
      ((sequence = getStillSequenceBy(zone, stance)),
      has(sequence) ||
        ((sequence = getStillSequenceBy(zone)), has(sequence) || (sequence = getStillSequenceBy(ZoneType.Ground)))),
    sequence
  );
};
