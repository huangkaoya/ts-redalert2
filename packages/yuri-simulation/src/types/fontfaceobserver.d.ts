declare module 'fontfaceobserver' {
  type FontFaceObserverOptions = {
    stretch?: string;
    style?: string;
    weight?: number | string;
  };

  export default class FontFaceObserver {
    constructor(family: string, options?: FontFaceObserverOptions);
    load(testString?: string, timeout?: number): Promise<FontFaceObserver>;
  }
}
