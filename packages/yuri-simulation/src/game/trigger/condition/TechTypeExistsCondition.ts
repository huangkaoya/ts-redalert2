import { ObjectType } from '../../../engine/type/ObjectType';
import {
  TriggerCondition,
  type TriggerConditionRef,
  type TriggerEventRef,
  type TriggerPlayerRef,
  type TriggerPlayersRuntime,
} from '../TriggerCondition';

const technoTypes = [ObjectType.Aircraft, ObjectType.Building, ObjectType.Infantry, ObjectType.Vehicle];

type TechTypePlayer = TriggerPlayerRef & {
  getOwnedObjects(includeLimbo: true): readonly {
    type: ObjectType;
    isDestroyed: boolean;
    rules: { name: string };
  }[];
};

type TechTypeRuntime = TriggerPlayersRuntime<TechTypePlayer> & {
  rules: { hasObject(name: string, type: ObjectType): boolean | undefined };
};

/** Native HasOccurred (0x71E96B / 0x71EA30) scans the global TechnoClass
 * registry. Event 60 counts toward P2; event 61 checks absence regardless of P2.
 */
export class TechTypeExistsCondition extends TriggerCondition<TriggerEventRef, TriggerConditionRef, TechTypePlayer> {
  private readonly typeName: string;
  private readonly threshold: number;
  private type?: ObjectType;

  constructor(event: TriggerEventRef, trigger: TriggerConditionRef, private readonly negate = false) {
    super(event, trigger);
    this.typeName = String(event.params[2] ?? '');
    this.threshold = Number(event.params[1]);
  }

  init(game: TechTypeRuntime): void {
    super.init(game);
    this.type = technoTypes.find(type => game.rules.hasObject(this.typeName, type));
  }

  check(game: TechTypeRuntime): boolean {
    if (this.type === undefined) return false;
    let count = 0;
    for (const player of game.getAllPlayers()) {
      for (const object of player.getOwnedObjects(true)) {
        if (object.isDestroyed) continue;
        if (object.type === this.type && object.rules.name === this.typeName) {
          if (this.negate) return false;
          count++;
        }
        if (!this.negate && count >= this.threshold) return true;
      }
    }
    return this.negate;
  }
}
