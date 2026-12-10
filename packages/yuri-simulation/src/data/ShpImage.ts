export class ShpImage {
  height = 1;
  width = 1;
  x = 0;
  y = 0;
  imageData: Uint8Array;

  constructor(imageData: Uint8Array = new Uint8Array(0)) {
    this.imageData = imageData;
  }

  clip(width: number, height: number): ShpImage {
    const image = new ShpImage();
    image.width = Math.min(this.width, width);
    image.height = Math.min(this.height, height);
    const imageData = new Uint8Array(width * height);
    let targetOffset = 0;
    for (let row = 0; row < this.height && !(row >= height); row++)
      for (let column = 0; column < this.width; column++) {
        if (column >= width) continue;
        imageData[targetOffset++] = this.imageData[row * this.width + column];
      }
    image.imageData = imageData;
    image.x = this.x;
    image.y = this.y;
    return image;
  }
}
