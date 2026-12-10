import { RaceDroneModel } from "./RaceDroneModel";
import { RaceThree as T, type RaceTexture } from "./RaceGraphics";

/** Race-only, bundled local assets. Decode failures go to the existing game-load error UI. */
export class RaceTextures {
  private constructor(
    readonly grass: RaceTexture,
    readonly granite: RaceTexture,
    readonly spruce: RaceTexture,
    readonly drone: RaceDroneModel,
  ) {}
  static async load(): Promise<RaceTextures> {
    const urls = [
      new URL(
        "../../../../../resources/race/textures/grass.jpg",
        import.meta.url,
      ).href,
      new URL(
        "../../../../../resources/race/textures/granite.jpg",
        import.meta.url,
      ).href,
      new URL(
        "../../../../../resources/race/textures/spruce.png",
        import.meta.url,
      ).href,
    ];
    const images = await Promise.all(
      urls.map(async (url) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        return image;
      }),
    );
    const drone = await RaceDroneModel.load();
    const textures = images.map((image, i) => {
      const texture = new T.Texture(image);
      texture.wrapS = texture.wrapT =
        i >= 2 ? T.ClampToEdgeWrapping : T.RepeatWrapping;
      texture.needsUpdate = true;
      return texture;
    });
    return new RaceTextures(textures[0], textures[1], textures[2], drone);
  }
  setDetail(high: boolean): void {
    for (const texture of [this.grass, this.granite, this.spruce]) {
      texture.anisotropy = high ? 4 : 1;
      texture.needsUpdate = true;
    }
  }
  dispose(): void {
    this.grass.dispose();
    this.granite.dispose();
    this.spruce.dispose();
  }
}
