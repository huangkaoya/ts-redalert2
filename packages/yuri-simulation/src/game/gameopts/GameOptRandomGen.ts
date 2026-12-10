import * as Vector2Module from '../math/Vector2';
import * as PrngModule from '../Prng';
import type { PrngFactory, PrngLike } from '../Prng';
import { mpAllowedColors } from '../rules/mpAllowedColors';
import type { GameOptions } from '../../network/gameopt/Parser';
import { getSkirmishComputerSlots, getSkirmishTestMode, type ManualPlayerOptions } from './SkirmishTestMode';
import { isNotNullOrUndefined } from '../../util/typeGuard';
import { OBS_COUNTRY_ID, RANDOM_COLOR_ID, RANDOM_COUNTRY_ID, RANDOM_START_POS } from './constants';

type RandomizablePlayerOptions = ManualPlayerOptions;

type MultiplayerRules = {
  getMultiplayerCountries(): unknown[];
};

type StartingLocation = {
  x: number;
  y: number;
};

type Vector2Like = StartingLocation & {
  distanceTo(point: StartingLocation): number;
};

const Vector2 = (Vector2Module as { Vector2: new (x: number, y: number) => Vector2Like }).Vector2;
const Prng = PrngModule.Prng as PrngFactory;

export class GameOptRandomGen {
  static factory(gameId: string | number, timestamp: string | number): GameOptRandomGen {
    return new this(Prng.factory(gameId, timestamp), gameId);
  }

  constructor(private readonly prng: PrngLike, private readonly gameId?: string | number) {}

  generateColors(options: GameOptions): Map<RandomizablePlayerOptions, number> {
    const players = this.getPlayers(options);
    const usedColors = players.map((player) => player.colorId).filter((colorId) => colorId !== RANDOM_COLOR_ID);
    const availableColors = new Array(mpAllowedColors.length)
      .fill(0)
      .map((_value, index) => index)
      .filter((colorId) => !usedColors.includes(colorId));
    const randomColors = new Map<RandomizablePlayerOptions, number>();

    players.forEach((player) => {
      if (player.countryId !== OBS_COUNTRY_ID && player.colorId === RANDOM_COLOR_ID) {
        if (availableColors.length < 1) throw new Error('Out of available colors to choose from');
        const index = this.prng.generateRandomInt(0, availableColors.length - 1);
        randomColors.set(player, availableColors[index]);
        availableColors.splice(index, 1);
      }
    });

    return randomColors;
  }

  generateCountries(options: GameOptions, rules: MultiplayerRules): Map<RandomizablePlayerOptions, number> {
    const multiplayerCountryCount = rules.getMultiplayerCountries().length;
    const players = this.getPlayers(options);
    const randomCountries = new Map<RandomizablePlayerOptions, number>();

    players.forEach((player) => {
      if (player.countryId === RANDOM_COUNTRY_ID) {
        randomCountries.set(player, this.prng.generateRandomInt(0, multiplayerCountryCount - 1));
      }
    });

    return randomCountries;
  }

  generateStartLocations(options: GameOptions, startingLocations: StartingLocation[]): Map<RandomizablePlayerOptions, number> {
    const players = this.getPlayers(options);
    const fixedStartLocations = players.filter((player) => player.startPos !== RANDOM_START_POS).map((player) => player.startPos);
    const availableStartLocations = [...startingLocations.keys()].filter((index) => !fixedStartLocations.includes(index));
    const randomizedStartLocations: number[] = [];

    while (availableStartLocations.length) {
      const index = availableStartLocations.length ? this.prng.generateRandomInt(0, availableStartLocations.length - 1) : 0;
      randomizedStartLocations.push(...availableStartLocations.splice(index, 1));
    }

    randomizedStartLocations.unshift(...fixedStartLocations);

    if (randomizedStartLocations.length >= 3) {
      for (const outputIndex of [1, 2]) {
        if (fixedStartLocations.length - 1 >= outputIndex) continue;
        const candidateLocations = randomizedStartLocations.map((index) => startingLocations[index]);
        const farthestPoint = this.findFarthestPointFrom(candidateLocations.slice(0, outputIndex), candidateLocations.slice(outputIndex));
        const sourceIndex = candidateLocations.findIndex((point) => point.x === farthestPoint.x && point.y === farthestPoint.y);
        randomizedStartLocations.splice(outputIndex, 0, ...randomizedStartLocations.splice(sourceIndex, 1));
      }
    }

    if (randomizedStartLocations.length >= 4 && fixedStartLocations.length - 1 < 3) {
      const candidateLocations = randomizedStartLocations.map((index) => startingLocations[index]);
      const farthestPoint = this.findFarthestPointFrom(candidateLocations.slice(2, 3), candidateLocations.slice(3));
      const sourceIndex = candidateLocations.findIndex((point) => point.x === farthestPoint.x && point.y === farthestPoint.y);
      randomizedStartLocations.splice(3, 0, ...randomizedStartLocations.splice(sourceIndex, 1));
    }

    randomizedStartLocations.splice(0, fixedStartLocations.length);

    const randomStartLocations = new Map<RandomizablePlayerOptions, number>();
    let randomIndex = -1;
    players.forEach((player) => {
      if (player.countryId !== OBS_COUNTRY_ID && player.startPos === RANDOM_START_POS) {
        if (randomIndex >= randomizedStartLocations.length - 1) throw new RangeError('Map has fewer starting locations than players');
        randomStartLocations.set(player, randomizedStartLocations[++randomIndex]);
      }
    });

    return randomStartLocations;
  }

  findFarthestPointFrom(originPoints: StartingLocation[], searchPoints: StartingLocation[]): StartingLocation {
    const vectors = originPoints.map((point) => new Vector2(point.x, point.y));
    let result: StartingLocation | undefined;
    let maxDistance = 0;
    if (!searchPoints.length) throw new Error('Search array must have at least one element');

    for (const point of searchPoints) {
      const vector = new Vector2(point.x, point.y);
      const distance = vectors.reduce((sum, origin) => sum + vector.distanceTo(origin), 0);
      if (distance >= maxDistance) {
        result = point;
        maxDistance = distance;
      }
    }

    if (!result) throw new Error('Search array must have at least one element');
    return result;
  }

  private getPlayers(options: GameOptions): RandomizablePlayerOptions[] {
    const testMode = this.gameId !== undefined ? getSkirmishTestMode(this.gameId, options) : undefined;
    return [...options.humanPlayers, ...getSkirmishComputerSlots(options, testMode).map((slot) => slot.options)]
      .filter(isNotNullOrUndefined);
  }
}
