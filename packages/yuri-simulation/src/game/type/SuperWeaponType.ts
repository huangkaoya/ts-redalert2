export enum SuperWeaponType {
  MultiMissile = 0,
  IronCurtain = 1,
  LightningStorm = 2,
  ChronoSphere = 3,
  ChronoWarp = 4,
  ParaDrop = 5,
  AmerParaDrop = 6,
  /** YR: temporary invulnerability (Force Shield). */
  ForceShield = 7,
  /** YR: mind-control blast (Psychic Dominator). */
  PsychicDominator = 8,
  /**
   * YR Genetic Mutator. Stock rulesmd Type= is `GeneticConverter`
   * (see GeneticConverterSpecial); keep GeneticMutator as a code alias.
   */
  GeneticConverter = 9,
  GeneticMutator = 9,
  /** YR: temporary shroud reveal (Psychic Reveal). */
  PsychicReveal = 10,
  /** YR: Allied Spy Plane flyby reveal. */
  SpyPlane = 11,
}
