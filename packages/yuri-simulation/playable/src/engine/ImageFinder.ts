export interface ImageLookup<Image> {
  get(fileName: string): Image | undefined;
  has(fileName: string): boolean;
}

export interface ImageFinderTheater {
  settings: {
    extension: string;
    newTheaterChar: string;
  };
}

export interface ObjectArtImage {
  imageName: string;
  useTheaterExtension: boolean;
}

class MissingImageError extends Error {}

let __export_ImageFinder: typeof s;
class s<Image> {
  static MissingImageError: typeof MissingImageError;
  images: ImageLookup<Image>;
  theater: ImageFinderTheater;

  constructor(e: ImageLookup<Image>, t: ImageFinderTheater) {
    ((this.images = e), (this.theater = t));
  }
  findByObjectArt(e: ObjectArtImage): Image {
    return this.find(e.imageName, e.useTheaterExtension);
  }
  find(e: string, t: boolean): Image {
    var i = this.getFilename(e, t),
      r = this.images.get(i);
    if (!r) throw new s.MissingImageError(`No image file found for artName="${e}" (file=${i})`);
    return r;
  }
  tryFind(e: string, t: boolean): Image | undefined {
    let i: Image | undefined;
    try {
      i = this.find(e, t);
    } catch (e) {
      if (!(e instanceof s.MissingImageError)) throw e;
    }
    return i;
  }
  getFilename(e: string, t: boolean): string {
    let i = e.toLowerCase();
    return ((i += t ? this.theater.settings.extension : '.shp'), (i = this.applyNewTheaterIfNeeded(e, i)), i);
  }
  /** Resolve indexed artwork without synchronously reading its resident pixels. */
  getExistingFilename(image: string, useTheaterExtension: boolean): string {
    const filename = this.getFilename(image, useTheaterExtension);
    if (!this.images.has(filename)) {
      throw new s.MissingImageError(`No image file found for artName="${image}" (file=${filename})`);
    }
    return filename;
  }
  applyNewTheaterIfNeeded(e: string, t: string): string {
    return -1 === ['G', 'N', 'C', 'Y'].indexOf(e[0]) || -1 === ['A', 'T', 'U', 'D', 'L', 'N'].indexOf(e[1])
      ? t
      : this.applyNewTheater(t);
  }
  applyNewTheater(e: string): string {
    let t: string;
    var i = e[0],
      r = e.substr(2),
      s = this.theater.settings.newTheaterChar.toLowerCase();
    return ((t = i + s + r), this.images.has(t) || ((t = i + 'g' + r), this.images.has(t) || (t = e)), t);
  }
}
s.MissingImageError = MissingImageError;
__export_ImageFinder = s;
export { __export_ImageFinder as ImageFinder };
