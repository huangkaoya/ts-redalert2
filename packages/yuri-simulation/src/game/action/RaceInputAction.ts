import { Action } from "./Action";
import { ActionType } from "./ActionType";
import { decodeRaceInput, encodeRaceInput } from "../race/RaceInputCodec";
import type { RaceInputState } from "../race/RaceTypes";

export interface RaceInputActionGame {
  raceTrait?: { setInput(playerName: string, input: RaceInputState): void };
}

export interface RaceInputActionPlayer {
  name: string;
}

export class RaceInputAction extends Action {
  game: RaceInputActionGame;
  player!: RaceInputActionPlayer;
  steer = 0;
  throttle = 0;
  brake = 0;
  drift = false;
  useItem = false;
  useSkill = false;
  reset = false;
  fire = false;
  itemSlot = 0;
  targetIndex = -1;

  constructor(game: object) {
    super(ActionType.RaceInput);
    this.game = game as RaceInputActionGame;
  }

  static decodePayload(data: Uint8Array): RaceInputState {
    return decodeRaceInput(data);
  }

  static encodePayload(input: RaceInputState): Uint8Array {
    return encodeRaceInput(input);
  }

  unserialize(data: Uint8Array): void {
    const payload = RaceInputAction.decodePayload(data);
    this.steer = payload.steer;
    this.throttle = payload.throttle;
    this.brake = payload.brake;
    this.drift = payload.drift;
    this.useItem = payload.useItem;
    this.useSkill = payload.useSkill;
    this.reset = payload.reset;
    this.fire = payload.fire;
    this.itemSlot = payload.itemSlot;
    this.targetIndex = payload.targetIndex;
  }

  serialize(): Uint8Array {
    return RaceInputAction.encodePayload({
      steer: this.steer,
      throttle: this.throttle,
      brake: this.brake,
      drift: this.drift,
      useItem: this.useItem,
      useSkill: this.useSkill,
      reset: this.reset,
      fire: this.fire,
      itemSlot: this.itemSlot,
      targetIndex: this.targetIndex,
    });
  }

  print(): string {
    return `RaceInput steer=${this.steer} throttle=${this.throttle} brake=${this.brake} item=${this.useItem} skill=${this.useSkill} reset=${this.reset}`;
  }

  process(): void {
    this.game.raceTrait?.setInput(this.player.name, {
      steer: this.steer,
      throttle: this.throttle,
      brake: this.brake,
      drift: this.drift,
      useItem: this.useItem,
      useSkill: this.useSkill,
      reset: this.reset,
      fire: this.fire,
      itemSlot: this.itemSlot,
      targetIndex: this.targetIndex,
    });
  }
}
