export enum NavalTargeting {
  UnderwaterNever = 0,
  UnderwaterSecondary = 1,
  UnderwaterOnly = 2,
  OrganicSecondary = 3,
  SealSpecial = 4,
  NavalAll = 5,
  NavalNone = 6,
  /**
   * YR Boomer (`NavalTargeting=7` / rules comment NAVAL_PRIMARY).
   * The native naval selector returns slot 0 for value 7.
   * LandTargeting selects the cruise launcher on land.
   */
  NavalPrimary = 7,
}
