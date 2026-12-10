import type { IniSection } from '../data/IniSection';

import { GameSpeed } from '../game/GameSpeed';
import { getRandomInt } from '../util/math';

let __export_AnimProps: typeof s;
class s {
  static defaultRate = GameSpeed.BASE_TICKS_PER_SECOND;
  art: IniSection;
  shadow!: boolean;
  reverse!: boolean;
  frameCount!: number;
  end!: number;
  rate!: number;
  start!: number;
  loopStart!: number;
  loopEnd!: number;
  loopCount!: number;
  randomLoopDelay!: [number, number] | undefined;
  constructor(art: IniSection, image: { readonly numImages: number } | number) { ((this.art = art), this.init(image)); }
  init(image: { readonly numImages: number } | number): void {
    ((this.shadow = this.art.getBool('Shadow')), (this.reverse = this.art.getBool('Reverse')), (this.frameCount = 'number' == typeof image ? image : this.shadow ? image.numImages / 2 : image.numImages), (this.end = this.art.getNumber('End', this.frameCount - 1)));
    let randomRate = this.art.getNumberArray('RandomRate').sort();
    (2 === randomRate.length ? (this.rate = getRandomInt(randomRate[0], randomRate[1]) / 60) : (this.rate = this.art.getNumber('Rate', 60 * s.defaultRate) / 60), (this.start = this.art.getNumber('Start', 0)), (this.loopStart = this.art.getNumber('LoopStart', 0)), (this.loopEnd = Math.max(this.loopStart, this.art.getNumber('LoopEnd', this.end + 1) - 1)), (this.loopCount = this.art.getNumber('LoopCount', 1)));
    randomRate = this.art.getNumberArray('RandomLoopDelay').sort();
    this.randomLoopDelay = 2 === randomRate.length ? [randomRate[0], randomRate[1]] : void 0;
  }
  getArt(): IniSection { return this.art; }
  setArt(art: IniSection): void { ((this.art = art), this.init(this.frameCount)); }
}
__export_AnimProps = s;
export { __export_AnimProps as AnimProps };
