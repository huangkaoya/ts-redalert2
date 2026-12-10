/**
 * Inventory of Red Alert 2 → Yuri's Revenge incremental systems for this fork.
 * Status is engineering truth for ra2web-werhd-yuri; update as work lands.
 *
 * Human-readable attribute semantics (Chinese, for correction):
 * `docs/yuri-engine-attribute-understanding.zh.md`
 *
 * Verification policy: real-Game scenarios (`npm run test:yuri-scenarios`) +
 * mechanism assertions. Do not treat cross-engine world-hash lockstep as a gate.
 */

export type YuriIncrementalStatus =
  | 'done'
  | 'in_progress'
  | 'partial'
  | 'missing'
  | 'data_driven';

export interface YuriIncrementalItem {
  id: string;
  title: string;
  status: YuriIncrementalStatus;
  notes: string;
}

export const YURI_INCREMENTAL_CATALOG: readonly YuriIncrementalItem[] = [
  {
    id: 'engine-default',
    title: 'Default EngineType.YurisRevenge + md rules/art/ai',
    status: 'done',
    notes:
      'Application + HeadlessEngineGameRunner set YurisRevenge; Engine.getFileNameVariant supports md. Scenario: engine-rulesmd. CDN min pack: artifacts/yuri-min-gameres + test:yuri-min-gameres.',
  },
  {
    id: 'third-side',
    title: 'ThirdSide / YuriCountry production & UI',
    status: 'done',
    notes: 'SideType.ThirdSide + YuriCountry in rulesmd; scenario third-side.',
  },
  {
    id: 'garrison-occupy',
    title: 'YR garrison: CanOccupyFire + OccupyWeapon + XP',
    status: 'done',
    notes: 'GarrisonTrait + AttackTrait occupy weapon + VeteranTrait XP bank/flush. Scenario: garrison-occupy.',
  },
  {
    id: 'battle-bunker',
    title: 'Own-building garrison (Battle Bunker)',
    status: 'done',
    notes: 'OccupyOrder same-owner path; scenario battle-bunker (NABNKR).',
  },
  {
    id: 'tank-bunker',
    title: 'Tank Bunker vehicle occupy bonuses + PenetratesBunker',
    status: 'done',
    notes:
      'TankBunkerTrait + DockOrder + SpecialAnim sandwich; SOUTH_FACING install; Deploy→EmptyBunker (Move blocked); box-select excludes occupant; PenetratesBunker. Scenarios: tank-bunker, penetrates-bunker. Parity: test:recomp-yuri-parity.',
  },
  {
    id: 'slave-miner',
    title: 'Slave Miner deploy / slaves / replace',
    status: 'done',
    notes: 'SlaveMinerTrait when Enslaves set. Scenario: slave-miner. Destroy/ownership flip edge cases still soft.',
  },
  {
    id: 'bio-reactor',
    title: 'Bio Reactor ExtraPower from infantry slots',
    status: 'done',
    notes: 'ExtraPower + PowerTrait passenger bonus. Scenario: bio-reactor.',
  },
  {
    id: 'grinder',
    title: 'Grinder recycle',
    status: 'data_driven',
    notes: 'Grinding=yes feeds the normal recycle order, EnterGrinderSound, and the ActiveAnim / SpecialAnim cycle.',
  },
  {
    id: 'industrial-plant',
    title: 'Industrial Plant vehicle cost reduction (cost-only)',
    status: 'done',
    notes:
      'FactoryPlant *CostBonus via SellTrait.computePurchaseValue. Vanilla Time_To_Build uses raw Cost — build time intentionally NOT shortened. Scenario: industrial-plant.',
  },
  {
    id: 'gattling',
    title: 'IsGattling weapon stage cycling',
    status: 'done',
    notes: 'GattlingTrait in ObjectFactory. Scenario: gattling.',
  },
  {
    id: 'sw-force-shield',
    title: 'ForceShield superweapon',
    status: 'done',
    notes: 'ForceShieldEffect + ForceShieldInvokeAnim (FORCSHLD). Scenario: sw-force-shield.',
  },
  {
    id: 'sw-psychic-dominator',
    title: 'PsychicDominator superweapon',
    status: 'done',
    notes:
      'PsychicDominatorEffect delays capture to DominatorFireAtPercentage of FirstAnim; SecondAnim via TriggerAnimEvent. Scenario: sw-psychic-dominator.',
  },
  {
    id: 'sw-genetic-mutator',
    title: 'GeneticMutator / GeneticConverter superweapon',
    status: 'done',
    notes:
      'rulesmd Type=GeneticConverter (alias GeneticMutator); Organic → Brute; InfDeathType.Mutate + InfantryMutate. Scenario: sw-genetic-mutator.',
  },
  {
    id: 'sw-psychic-reveal',
    title: 'PsychicReveal support power',
    status: 'done',
    notes:
      'PsychicRevealEffect.revealAround; radius from [CombatDamage] PsychicRevealRadius (recomp CombatDamage arm), synced onto general. Scenario: sw-psychic-reveal.',
  },
  {
    id: 'sw-spy-plane',
    title: 'SpyPlane support power',
    status: 'done',
    notes:
      'Type=SpyPlane; SPYP takes audible approach snapshots inside the camera weapon range and silent snapshots while overflying.',
  },
  {
    id: 'unit-specials',
    title: 'Magnetron / Mastermind / Virus / Chaos / Robot Tank / Disc',
    status: 'done',
    notes:
      'Magnetron IsLocomotor; Mastermind MindControllerTrait; Robot PoweredUnitTrait; Disc DrainWeapon→DrainPowerTrait zeros building power; Virus/Chaos data-driven warheads+InfantryVirus; InfDeathType.Brute→InfantryBrute. Scenarios: magnetron, mastermind, robot-tank, disc-drain, virus, chaos.',
  },
] as const;
