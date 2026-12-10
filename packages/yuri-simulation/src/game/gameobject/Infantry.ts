import { ObjectType } from '../../engine/type/ObjectType';
import { ZoneType } from './unit/ZoneType';
import { StanceType } from './infantry/StanceType';
import { InfDeathType } from './infantry/InfDeathType';
import { MoveTrait } from './trait/MoveTrait';
import type { MoveObject, MoveTileOccupation } from './trait/MoveTrait';
import { SuppressionTrait } from './trait/SuppressionTrait';
import { Techno, type TechnoObject, type TechnoRuleValues } from './Techno';
import { IdleActionTrait } from './trait/IdleActionTrait';
import { CrashableTrait } from './trait/CrashableTrait';
import type { CrashableObject } from './trait/CrashableTrait';
import { AgentTrait } from './trait/AgentTrait';
import { CrateBonuses } from './unit/CrateBonuses';
import { CastProgressTrait } from './trait/CastProgressTrait';
import * as TechnoRulesModule from '../rules/TechnoRules';
import type { TileCollectionTile } from '../map/TileCollection';
import type { GameObjectPosition, GameObjectTraitCollection } from './GameObject';

export type InfantryRuleValues = TechnoRuleValues &
  Pick<
    InstanceType<typeof TechnoRulesModule.TechnoRules>,
    | 'crashable'
    | 'fearless'
    | 'agent'
    | 'engineer'
    | 'locomotor'
    | 'balloonHover'
    | 'hoverAttack'
    | 'speed'
    | 'speedType'
    | 'wall'
  > &
  MoveObject['rules'] &
  CrashableObject['rules'];

/** Infantry satisfies MoveObjectInit / CrashableObject structurally. */
export interface InfantryObject extends TechnoObject<InfantryRuleValues> {
  rules: InfantryRuleValues;
  direction: number;
  onBridge: boolean;
  zone: ZoneType;
  crateBonuses: InstanceType<typeof CrateBonuses>;
  moveTrait: InstanceType<typeof MoveTrait>;
  suppressionTrait?: Pick<InstanceType<typeof SuppressionTrait>, 'isSuppressed'>;
  attackTrait?: { setDisabled(disabled: boolean): void };
}

class InfantryImpl extends Techno<InfantryRuleValues, unknown, unknown, TileCollectionTile> implements InfantryObject {
  static SUB_CELLS = [2, 4, 3];
  declare rules: InfantryRuleValues;
  declare id: number;
  declare owner: MoveObject['owner'];
  declare healthTrait: MoveObject['healthTrait'];
  declare unitOrderTrait: MoveObject['unitOrderTrait'];
  declare position: GameObjectPosition<TileCollectionTile> & MoveObject['position'];
  declare traits: GameObjectTraitCollection;
  declare moveTrait: InstanceType<typeof MoveTrait>;
  direction: number;
  onBridge: boolean;
  zone: ZoneType;
  private _stance: StanceType;
  isFiring: boolean;
  isPanicked: boolean;
  infDeathType: InfDeathType;
  crateBonuses: InstanceType<typeof CrateBonuses>;
  suppressionTrait: InstanceType<typeof SuppressionTrait> | undefined;
  idleActionTrait: InstanceType<typeof IdleActionTrait> | undefined;
  crashableTrait: InstanceType<typeof CrashableTrait> | undefined;
  agentTrait: InstanceType<typeof AgentTrait> | undefined;
  castProgressTrait: InstanceType<typeof CastProgressTrait> | undefined;
  attackTrait: { setDisabled(disabled: boolean): void } | undefined;
  spinVelocity: number;

  get isMoving(): boolean { return this.moveTrait.isMoving(); }
  static factory(this: new (name: string, rules: InfantryRuleValues, art: unknown) => InfantryImpl, e: string, t: InfantryRuleValues, i: unknown, r: MoveTileOccupation): InfantryImpl {
    const s = new this(e, t, i);
    return (
      (s.moveTrait = new MoveTrait(s, r)),
      s.traits.add(s.moveTrait),
      s.rules.crashable && ((s.crashableTrait = new CrashableTrait(s)), s.traits.add(s.crashableTrait)),
      s.rules.fearless || ((s.suppressionTrait = new SuppressionTrait()), s.traits.add(s.suppressionTrait)),
      s.rules.agent && ((s.agentTrait = new AgentTrait()), s.traits.add(s.agentTrait)),
      s.rules.engineer && ((s.castProgressTrait = new CastProgressTrait()), s.traits.add(s.castProgressTrait)),
      (s.idleActionTrait = new IdleActionTrait()),
      s.traits.add(s.idleActionTrait), s
    );
  }
  constructor(e: string, t: InfantryRuleValues, i: unknown) {
    (super(ObjectType.Infantry, e, t, i),
      (this.direction = 0),
      (this.onBridge = false),
      (this.zone = ZoneType.Ground),
      (this._stance = StanceType.None),
      (this.isFiring = false),
      (this.isPanicked = false),
      (this.infDeathType = InfDeathType.Gunfire),
      (this.crateBonuses = new CrateBonuses()),
      (this.spinVelocity = 0));
  }
  get stance(): StanceType { return this._stance === StanceType.None && this.suppressionTrait?.isSuppressed() ? StanceType.Prone : this._stance; }
  set stance(e: StanceType) {
    ((this._stance = e), this.moveTrait.setDisabled([StanceType.Deployed, StanceType.Cheer].includes(e)), this.attackTrait?.setDisabled([StanceType.Paradrop, StanceType.Cheer].includes(e)));
  }
  isUnit(): boolean { return true; }
  isInfantry(): boolean { return true; }
  /** MoveObject surface; vehicles/walls use rocking — infantry no-op. */
  applyRocking(_x: number, _y: number): void {}
}

export const Infantry: typeof InfantryImpl = InfantryImpl;
export type Infantry = InfantryImpl;
