import { Coords } from '../../../../game/Coords';
import type { MinimapColorModel, MinimapMap, MinimapSize, MinimapTile } from './MinimapTypes';

interface MinimapDxySize extends MinimapSize {
  x: number;
  y: number;
}

export class MinimapRenderer<Tile extends MinimapTile> {
  private readonly dxySize: MinimapDxySize;
  private readonly canvasSize: MinimapSize;
  private canvas: HTMLCanvasElement | undefined;
  private ctx: CanvasRenderingContext2D | undefined;

  constructor(
    private map: MinimapMap<Tile>,
    private minimapModel: MinimapColorModel<Tile>,
    maxCanvasSize: MinimapSize,
    private borderColor: string,
    private canvasRenderScale: number,
  ) {
    const rawLocalSize = this.map.mapBounds.getRawLocalSize();
    this.dxySize = {
      x: 2 * rawLocalSize.x,
      y: 2 * rawLocalSize.y + 4,
      width: 2 * rawLocalSize.width,
      height: 2 * rawLocalSize.height + 8,
    };
    const aspectRatio = this.dxySize.height / this.dxySize.width;
    this.canvasSize = this.computeCanvasSize(maxCanvasSize, aspectRatio);
  }

  computeCanvasSize(maxCanvasSize: MinimapSize, aspectRatio: number): MinimapSize {
    const width = maxCanvasSize.width;
    const height = maxCanvasSize.height;
    return height / width <= aspectRatio
      ? { width: Math.floor(height / aspectRatio), height }
      : { width, height: Math.floor(width * aspectRatio) };
  }

  renderFull(): HTMLCanvasElement {
    if (this.canvas) {
      this.ctx!.fillStyle = 'black';
      this.ctx!.fillRect(0, 0, this.canvasRenderScale * this.canvasSize.width, this.canvasRenderScale * this.canvasSize.height);
    } else {
      const canvas = this.canvas = document.createElement('canvas');
      canvas.width = this.canvasRenderScale * this.canvasSize.width;
      canvas.height = this.canvasRenderScale * this.canvasSize.height;
      const context = this.ctx = canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
      context.translate(0.5, 0.5);
    }
    this.renderTiles(this.map.tiles.getAll(), true);
    return this.canvas!;
  }

  renderIncremental(tiles: Iterable<Tile>): void {
    const allTiles = new Set(tiles);
    for (const tile of tiles) this.map.tiles.getAllNeighbourTiles(tile).forEach((neighbour) => allTiles.add(neighbour));
    this.renderTiles(allTiles);
  }

  renderTiles(tiles: Iterable<Tile>, fullRender = false): void {
    const scale = this.canvasSize.width / this.dxySize.width / Coords.COS_ISO_CAMERA_BETA;
    const context = this.ctx;
    if (!context) throw new Error('Must do a full render before re-rendering any individual tiles.');
    context.imageSmoothingEnabled = false;
    context.save();
    context.rotate(Coords.ISO_CAMERA_BETA);
    context.scale(scale, scale);
    for (const tile of tiles) {
      const color = this.minimapModel.getTileColor(tile);
      if (!color || (fullRender && color === '#000000')) continue;
      context.fillStyle = color;
      const origin = this.tileToLocalRxyOrigin(tile);
      context.fillRect(
        this.canvasRenderScale * origin.x,
        this.canvasRenderScale * origin.y,
        this.canvasRenderScale + 0.5,
        this.canvasRenderScale + 0.5,
      );
    }
    context.restore();
    context.strokeStyle = this.borderColor;
    context.lineWidth = this.canvasRenderScale;
    context.strokeRect(0, 0, context.canvas.width - this.canvasRenderScale, context.canvas.height - this.canvasRenderScale);
  }

  tileToLocalRxyOrigin(tile: Tile): { x: number; y: number } {
    const origin = this.dxyToLocalRxy(this.dxySize.x, this.dxySize.y);
    return {
      x: tile.rx - origin.x,
      y: tile.ry - this.map.mapBounds.getFullSize().width / 2 - origin.y,
    };
  }

  dxyToLocalRxy(x: number, y: number): { x: number; y: number } {
    return { x: (x + y) / 2, y: (y - x) / 2 };
  }

  dxyToCanvas(x: number, y: number): { x: number; y: number } {
    const scale = this.canvasSize.width / this.dxySize.width;
    return { x: (x - this.dxySize.x) * scale, y: (y - this.dxySize.y) * scale };
  }

  canvasToDxy(x: number, y: number): { x: number; y: number } {
    const scale = this.canvasSize.width / this.dxySize.width;
    return { x: x / scale + this.dxySize.x, y: y / scale + this.dxySize.y };
  }
}
