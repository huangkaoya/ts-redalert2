export enum InfDeathType {
  None = 0,
  Gunfire,
  Explode,
  ExplodeAlt,
  Fire,
  Electro,
  HeadExplode,
  Nuke,
  /** YR: virus warhead / InfantryVirus anim (rulesmd InfDeath=8). */
  Virus,
  /** YR: Genetic Mutator / InfantryMutate anim (rulesmd InfDeath=9). */
  Mutate,
  /** YR: Brute smash / InfantryBrute anim (rulesmd InfDeath=10). */
  Brute,
}
