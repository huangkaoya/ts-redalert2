import * as stringUtils from './string';

const pad: (value: string | number, mask?: string) => string = stringUtils.pad;

export class Color {
  static fromRgb(red: number, green: number, blue: number): Color {
    return new Color(red, green, blue);
  }

  static fromHsv(hue: number, saturation: number, value: number): Color {
    let red = 0;
    let green = 0;
    let blue = 0;
    hue = ((hue / 255) * 360) % 360;
    value /= 255;
    saturation /= 255;
    if (saturation === 0) {
      red = value;
      green = value;
      blue = value;
    } else {
      const sector = hue / 60;
      const sectorIndex = Math.floor(sector);
      const sectorFraction = sector - sectorIndex;
      const p = value * (1 - saturation);
      const q = value * (1 - saturation * sectorFraction);
      const t = value * (1 - saturation * (1 - sectorFraction));
      switch (sectorIndex) {
        case 0:
          red = value;
          green = t;
          blue = p;
          break;
        case 1:
          red = q;
          green = value;
          blue = p;
          break;
        case 2:
          red = p;
          green = value;
          blue = t;
          break;
        case 3:
          red = p;
          green = q;
          blue = value;
          break;
        case 4:
          red = t;
          green = p;
          blue = value;
          break;
        case 5:
          red = value;
          green = p;
          blue = q;
      }
    }
    return Color.fromRgb(Math.floor(255 * red), Math.floor(255 * green), Math.floor(255 * blue));
  }

  constructor(
    public r: number,
    public g: number,
    public b: number,
  ) {}

  asHex(): number {
    return (this.r << 16) + (this.g << 8) + this.b;
  }

  asHexString(): string {
    return '#' + pad(this.asHex().toString(16), '000000');
  }

  clone(): Color {
    return new Color(this.r, this.g, this.b);
  }
}
