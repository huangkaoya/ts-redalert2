import { RaceInputAction } from "../RaceInputAction";

export class RaceInputActionFactory {
  constructor(private readonly game: object) {}

  create(): RaceInputAction {
    return new RaceInputAction(this.game);
  }
}
