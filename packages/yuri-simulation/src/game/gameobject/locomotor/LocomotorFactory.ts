import { LocomotorType } from '../../type/LocomotorType';
import { ChronoLocomotor } from './ChronoLocomotor';
import { FootLocomotor } from './FootLocomotor';
import { HoverLocomotor } from './HoverLocomotor';
import { DriveLocomotor } from './DriveLocomotor';
import { JumpjetLocomotor } from './JumpjetLocomotor';
import { type Locomotor } from './Locomotor';
import { MissileLocomotor } from './MissileLocomotor';
import { WingedLocomotor } from './WingedLocomotor';
import type { GeneralMissileRules } from '../../rules/GeneralRules';

export type LocomotorFactoryGame = ConstructorParameters<typeof ChronoLocomotor>[0] &
  ConstructorParameters<typeof FootLocomotor>[0] &
  ConstructorParameters<typeof DriveLocomotor>[0] &
  ConstructorParameters<typeof JumpjetLocomotor>[0] &
  ConstructorParameters<typeof WingedLocomotor>[0] &
  ConstructorParameters<typeof MissileLocomotor>[0] & {
    rules: {
      general: {
        getMissileRules(name: string): GeneralMissileRules;
        hover: ConstructorParameters<typeof HoverLocomotor>[0];
      };
    };
  };

export interface LocomotorFactoryObject {
  name: string;
  harvesterTrait?: unknown;
  isVehicle(): boolean;
  rules: {
    locomotor: LocomotorType;
    teleporter: boolean;
  };
}

export class LocomotorFactory {
  game: LocomotorFactoryGame;

  constructor(game: LocomotorFactoryGame) {
    this.game = game;
  }

  create(gameObject: LocomotorFactoryObject): Locomotor {
    const locomotorType = gameObject.rules.locomotor;
    switch (locomotorType) {
      case LocomotorType.Infantry:
        return new FootLocomotor(this.game);
      case LocomotorType.Jumpjet:
        return new JumpjetLocomotor(this.game);
      case LocomotorType.Vehicle:
      case LocomotorType.Ship:
        return new DriveLocomotor(this.game);
      case LocomotorType.Chrono:
        return gameObject.isVehicle() && gameObject.harvesterTrait && gameObject.rules.teleporter
          ? new DriveLocomotor(this.game)
          : new ChronoLocomotor(this.game);
      case LocomotorType.Aircraft:
        return new WingedLocomotor(this.game);
      case LocomotorType.Missile:
        return new MissileLocomotor(this.game, this.game.rules.general.getMissileRules(gameObject.name));
      case LocomotorType.Hover:
        return new HoverLocomotor(this.game.rules.general.hover);
      default:
        throw new Error('Unhandled locomotor type ' + locomotorType);
    }
  }
}
