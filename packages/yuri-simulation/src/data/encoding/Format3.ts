export class Format3 {
  static decode(input: Uint8Array, width: number, height: number): Uint8Array {
    const output = new Uint8Array(width * height);
    let inputOffset = 0;
    let outputOffset = 0;
    for (let row = 0; row < height; row++) {
      let rowBytesLeft = ((input[inputOffset + 1] << 8) | input[inputOffset]) - 2;
      inputOffset += 2;
      let rowPixels = 0;
      for (; 0 < rowBytesLeft--; ) {
        let value = input[inputOffset++];
        if (value !== 0) {
          rowPixels++;
          output[outputOffset++] = value;
        } else {
          rowBytesLeft--;
          value = input[inputOffset++];
          if (rowPixels + value > width) value = (width - rowPixels) & 255;
          rowPixels += value;
          for (; value !== 0; value--) output[outputOffset++] = 0;
        }
      }
    }
    return output;
  }
}
