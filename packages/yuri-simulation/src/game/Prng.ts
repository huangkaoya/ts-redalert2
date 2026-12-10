import MersenneTwister from 'mersenne-twister';
import { Crc32 } from '../data/Crc32';
import { binaryStringToUint8Array } from '../util/string';

export type PrngSeedPart = string | number;
export interface PrngLike {
  generateRandomInt(min: number, max: number): number;
}
export interface PrngFactory {
  factory(gameId: PrngSeedPart, timestamp: PrngSeedPart): PrngLike;
}
export interface MersenneTwisterLike {
  random(): number;
}

let __export_Prng: typeof a;
class a implements PrngLike {
  prng: MersenneTwisterLike;
  lastRandom: number | undefined;

  static factory(gameId: PrngSeedPart, timestamp: PrngSeedPart): a {
    const seed = Number.isNaN(Number(gameId)) ? Crc32.calculateCrc(binaryStringToUint8Array(gameId as string)) : Number(gameId + '' + timestamp);
    return new a(seed);
  }

  constructor(seed: number) {
    this.prng = new MersenneTwister(seed);
  }

  generateRandomInt(min: number, max: number): number {
    const random = this.prng.random();
    return ((this.lastRandom = random), Math.floor(random * (max - min + 1)) + min);
  }

  generateRandom(): number {
    const random = this.prng.random();
    return (this.lastRandom = random);
  }

  getLastRandom(): number | undefined {
    return this.lastRandom;
  }
}
__export_Prng = a;
export { __export_Prng as Prng };
