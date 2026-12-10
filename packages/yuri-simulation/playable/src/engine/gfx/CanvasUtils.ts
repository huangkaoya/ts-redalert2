import type { Palette } from '../../data/Palette';

type CanvasStyle = string | CanvasGradient | CanvasPattern;

export interface DrawTextOptions {
  color?: CanvasStyle;
  backgroundColor?: string;
  outlineColor?: CanvasStyle;
  outlineWidth?: number;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: string | number;
  borderColor?: CanvasStyle;
  borderWidth?: number;
  paddingTop?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  paddingRight?: number;
  textAlign?: CanvasTextAlign;
  width?: number;
  height?: number;
  autoEnlargeCanvas?: boolean;
}

export interface DrawTextBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export class CanvasUtils {
  static canvasFromRgbImageData(data: Uint8Array, width: number, height: number): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error("Couldn't acquire canvas 2d context");
    const imageData = ctx.createImageData(width, height);
    canvas.width = width;
    canvas.height = height;
    let targetOffset = 0;
    for (let sourceOffset = 0, length = data.length; sourceOffset < length; sourceOffset += 3) {
      imageData.data[targetOffset] = data[sourceOffset];
      imageData.data[targetOffset + 1] = data[sourceOffset + 1];
      imageData.data[targetOffset + 2] = data[sourceOffset + 2];
      imageData.data[targetOffset + 3] = 255;
      targetOffset += 4;
    }
    ctx.putImageData(imageData, 0, 0);
    return canvas;
  }

  static canvasFromRgbaImageData(data: Uint8Array, width: number, height: number): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error("Couldn't acquire canvas 2d context");
    const imageData = ctx.createImageData(width, height);
    canvas.width = width;
    canvas.height = height;
    let targetOffset = 0;
    for (let sourceOffset = 0, length = data.length; sourceOffset < length; sourceOffset += 4) {
      imageData.data[targetOffset] = data[sourceOffset];
      imageData.data[targetOffset + 1] = data[sourceOffset + 1];
      imageData.data[targetOffset + 2] = data[sourceOffset + 2];
      imageData.data[targetOffset + 3] = data[sourceOffset + 3];
      targetOffset += 4;
    }
    ctx.putImageData(imageData, 0, 0);
    return canvas;
  }

  static canvasFromIndexedImageData(
    data: Uint8Array,
    width: number,
    height: number,
    palette: Palette,
  ): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error("Couldn't acquire canvas 2d context");
    const imageData = ctx.createImageData(width, height);
    canvas.width = width;
    canvas.height = height;
    let targetOffset = 0;
    data.forEach((colorIndex) => {
      const { r, g, b } = palette.getColor(colorIndex);
      imageData.data[targetOffset++] = r;
      imageData.data[targetOffset++] = g;
      imageData.data[targetOffset++] = b;
      imageData.data[targetOffset++] = colorIndex ? 255 : 0;
    });
    ctx.putImageData(imageData, 0, 0);
    return canvas;
  }

  static async canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    let blob = await new Promise<Blob | null>((resolve) => {
      try {
        canvas.toBlob((value) => {
          resolve(value);
        });
      } catch (error) {
        console.error(error);
        resolve(null);
      }
    });
    if (!blob) {
      console.warn('Failed to convert canvas to blob. Falling back to dataURL generation.');
      try {
        blob = this.dataUrlToBlob(canvas.toDataURL());
      } catch (error) {
        throw new Error('Failed to generate image from canvas using fallback', {
          cause: error,
        });
      }
    }
    return blob;
  }

  static dataUrlToBlob(dataUrl: string): Blob {
    const match = dataUrl.match(/^data:((.*?)(;charset=.*?)?)(;base64)?,/);
    if (!match) throw new Error('invalid dataURI');
    const mimeType = match[2] ? match[1] : 'text/plain' + (match[3] || ';charset=utf-8');
    const isBase64 = !!match[4];
    const payload = dataUrl.slice(match[0].length);
    const decoded = isBase64 ? atob(payload) : decodeURIComponent(payload);
    const bytes: number[] = [];
    for (let index = 0; index < decoded.length; index++) bytes.push(decoded.charCodeAt(index));
    return new Blob([new Uint8Array(bytes)], {
      type: mimeType,
    });
  }

  static drawText(
    ctx: CanvasRenderingContext2D,
    text: string,
    x = 0,
    y = 0,
    {
      color = 'white',
      backgroundColor,
      outlineColor,
      outlineWidth,
      fontSize,
      fontFamily = 'Arial, sans-serif',
      fontWeight = 'normal',
      borderColor,
      borderWidth = 0,
      paddingTop = 0,
      paddingBottom = 0,
      paddingLeft = 0,
      paddingRight = 0,
      textAlign = 'left',
      width,
      height,
      autoEnlargeCanvas = false,
    }: DrawTextOptions,
  ): DrawTextBounds {
    const font = fontWeight + ` ${fontSize}px ` + fontFamily;
    ctx.font = font;
    const textMetrics = ctx.measureText(text);
    const heightMetrics = ctx.measureText('A');
    const contentHeight = heightMetrics.actualBoundingBoxAscent + heightMetrics.actualBoundingBoxDescent;
    const textWidth = Math.ceil(
      Math.max(textMetrics.width, Math.abs(textMetrics.actualBoundingBoxLeft) + Math.abs(textMetrics.actualBoundingBoxRight)),
    );
    const minWidth = textWidth + 2 * borderWidth + paddingLeft + paddingRight;
    const bounds = {
      x: textAlign === 'right' && width === undefined ? ctx.canvas.width - minWidth : x,
      y,
      width: width ?? minWidth,
      height: height ?? contentHeight + 2 * borderWidth + paddingTop + paddingBottom,
    };

    if (autoEnlargeCanvas && (bounds.x + bounds.width > ctx.canvas.width || bounds.y + bounds.height > ctx.canvas.height)) {
      const imageData =
        0 < ctx.canvas.width + ctx.canvas.height ? ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height) : undefined;
      if (bounds.x + bounds.width > ctx.canvas.width) ctx.canvas.width = bounds.x + bounds.width;
      if (bounds.y + bounds.height > ctx.canvas.height) ctx.canvas.height = bounds.y + bounds.height;
      if (imageData) ctx.putImageData(imageData, 0, 0);
    }
    if (backgroundColor) {
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
    }
    if (borderColor) {
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5 + bounds.x, 0.5 + bounds.y, bounds.width - 1, bounds.height - 1);
    }
    ctx.fillStyle = color;
    ctx.font = font;

    let textX = borderWidth + paddingLeft;
    if (textAlign === 'right') {
      textX = bounds.width - borderWidth - paddingRight - textWidth;
    } else if (textAlign === 'center') {
      textX += Math.floor((bounds.width - 2 * borderWidth - paddingLeft - paddingRight - textWidth) / 2);
    }
    const textY =
      textMetrics.actualBoundingBoxAscent +
      paddingTop +
      (heightMetrics.actualBoundingBoxAscent - textMetrics.actualBoundingBoxAscent);
    if (outlineColor) {
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 2 * (outlineWidth ?? 1);
      ctx.strokeText(text, bounds.x + textX + 0.5, bounds.y + textY, bounds.width);
    }
    ctx.fillText(text, bounds.x + textX + 0.5, bounds.y + textY, bounds.width);
    return bounds;
  }
}
