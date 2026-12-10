import type { NativeAiDifficulty } from '../gameopts/GameOpts';
import { BuildStatus } from '../gameobject/BuildStatus';
import { storeChoppedFloat32 } from '../../util/math';
import { nativeDifficultyValue } from './NativeSkirmishBasePlan';
import { multiplyChopped } from './NativeHouseDifficulty';

export interface NativeMiningHouse {
  aiTriggerDifficulty?: NativeAiDifficulty;
  aiFamily?: string;
  country?: { name?: string; rules?: { incomeMultiplier?: number } };
  buildings?: Iterable<{
    rules: { orePurifier?: boolean };
    isSpawned?: boolean;
    isDestroyed?: boolean;
    buildStatus?: BuildStatus;
  }>;
}

export interface NativeOreRules {
  aiVirtualPurifiers?: readonly number[];
  purifierBonus?: number;
}

export interface NativeOreWallet extends NativeMiningHouse {
  credits: number;
  creditsGained?: number;
}

export type NativeProductionMode = 0 | 1 | 2 | 3;
export type NativeEmergencyMode = 0 | 1 | 3 | 4;


/** Original Post_Map_Init multiplies a percentage, then the initialized wallet. */
export function nativeOpeningGrant(coefficient: number, startingCredits: number): number {
  return Math.trunc(multiplyChopped(startingCredits, multiplyChopped(coefficient, 0.01))) | 0;
}

export function nativeRepairLatchRange(delay: number): readonly [number, number] {
  const duration = (factor: number) => Math.max(0, Math.trunc(multiplyChopped(factor, delay)));
  return [duration(225), duration(1800)];
}

export function nativeRepairCost(strength: number, repairStep: number, cost: number, repairPercent: number): number {
  const steps = Math.trunc(strength / repairStep);
  const share = steps ? Math.trunc(cost / steps) : cost;
  return Math.max(1, Math.trunc(multiplyChopped(share, repairPercent)));
}

/** HouseClass::AI_EconomyStateMachine, called by successful production exits. */
export function nextNativeProductionMode(
  mode: NativeProductionMode,
  buildingExit: boolean,
  credits: number,
  cutoff: number,
  hasBarracksFactoryAndPower: boolean,
  draw: (min: number, max: number) => number,
): NativeProductionMode {
  if (mode === 3) return credits > cutoff ? 0 : 3;
  if (credits >= cutoff) return 0;
  if (mode === 0) return buildingExit ? 2 : 1;
  if (mode === 1) return buildingExit ? 2 : 1;
  if (hasBarracksFactoryAndPower && draw(0, 1)) return 2;
  return buildingExit ? 2 : 1;
}

/** House+0x250 transitions in AI_Building_Strategy. */
export function nextNativeEmergencyMode(mode: NativeEmergencyMode, credits: number, tick: number, lastBuildingAttack: number): NativeEmergencyMode {
  if (mode === 4) return mode;
  const attackDeadline = lastBuildingAttack + 900;
  if (mode === 3) return attackDeadline < tick ? 0 : 3;
  return tick < attackDeadline ? 3 : credits < 25 ? 1 : 0;
}

export interface NativeEconomyResources {
  readonly credits: number;
  readonly hasBase: boolean;
  readonly hasDestination: boolean;
  readonly hasGatherer: boolean;
  readonly hasWarFactory: boolean;
  readonly refineryCost: number | undefined;
  readonly warFactoryCost: number | undefined;
  readonly minerCost: number | undefined;
}

/** HouseClass::AI_Can_Make_Money, including a base's ability to buy back its economy. */
export function nativeCanMakeMoney(economy: NativeEconomyResources): boolean {
  const { credits, hasBase, hasDestination, hasGatherer, hasWarFactory, refineryCost, warFactoryCost, minerCost } = economy;
  if (hasDestination && hasGatherer) return true;
  if (warFactoryCost === undefined) return false;
  if (refineryCost === undefined) {
    return minerCost !== undefined && (hasGatherer || hasWarFactory && credits >= minerCost ||
      hasBase && credits >= warFactoryCost + minerCost);
  }
  if (minerCost === undefined) return hasGatherer || hasBase && credits >= refineryCost;
  if (!hasDestination) return hasBase && credits > refineryCost;
  return hasWarFactory && credits >= minerCost || hasBase && (credits >= warFactoryCost + minerCost || credits >= refineryCost);
}

function nativePurifierCount(player: NativeMiningHouse, rules: NativeOreRules): number {
  const ownedPurifiers = [...player.buildings ?? []].filter(building => building.rules.orePurifier &&
    building.isSpawned !== false && !building.isDestroyed &&
    building.buildStatus !== BuildStatus.BuildUp).length;
  const virtual = player.aiFamily === 'scenarioScript' && player.aiTriggerDifficulty
    ? nativeDifficultyValue(rules.aiVirtualPurifiers ?? [], player.aiTriggerDifficulty) : 0;
  return (ownedPurifiers + virtual) | 0;
}

function giveTiberium(balance: number, value: number, income: number, amount: number): number {
  const gain = multiplyChopped(multiplyChopped(value, income), amount);
  const wholeGain = Math.trunc(gain);
  const whole = balance + wholeGain;
  // Add the integral wallet without rounding away a fractional credit just
  // below a boundary before truncating, as x87 PC53/RZ does at 0x4F9610.
  const adjustment = whole > 0 && gain < wholeGain ? -1 : whole < 0 && gain > wholeGain ? 1 : 0;
  return (whole + adjustment) | 0;
}

/** A single Storage slot uses GiveTiberium twice: base quantity, then the float bonus quantity. */
export function nativeOreSlotBalance(
  balance: number, bales: number, value: number, income: number, purifiers: number, purifierBonus: number,
): number {
  const amount = storeChoppedFloat32(bales);
  const bonus = storeChoppedFloat32(multiplyChopped(multiplyChopped(purifiers, purifierBonus), amount));
  const paid = giveTiberium(balance, value, income, amount);
  return bonus > 0 ? giveTiberium(paid, value, income, bonus) : paid;
}

export function settleNativeOreSlot(owner: NativeOreWallet, rules: NativeOreRules, bales: number, value: number): void {
  const before = owner.credits;
  owner.credits = nativeOreSlotBalance(before, bales, value, owner.country?.rules?.incomeMultiplier ?? 1,
    nativePurifierCount(owner, rules), rules.purifierBonus ?? .25);
  if (typeof owner.creditsGained === 'number') owner.creditsGained += owner.credits - before;
}
