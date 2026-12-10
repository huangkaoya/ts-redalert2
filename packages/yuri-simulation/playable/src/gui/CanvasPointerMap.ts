import { clamp } from '../util/math';

export interface ClientPointer {
  readonly clientX: number;
  readonly clientY: number;
}

export interface CanvasPointer {
  readonly x: number;
  readonly y: number;
}

export interface CanvasClientBox {
  readonly clientX?: number;
  readonly clientY?: number;
  readonly height: number;
  readonly scaleX?: number;
  readonly scaleY?: number;
  readonly width: number;
  readonly x?: number;
  readonly y?: number;
}

export function resolveClientOrigin(box: CanvasClientBox): CanvasPointer {
  return {
    x: typeof box.clientX === 'number' ? box.clientX : (box.x ?? 0),
    y: typeof box.clientY === 'number' ? box.clientY : (box.y ?? 0),
  };
}

export function clientPointerFrom(
  pointer: Partial<ClientPointer> & { pageX?: number; pageY?: number },
): ClientPointer {
  return {
    clientX: typeof pointer.clientX === 'number' ? pointer.clientX : (pointer.pageX ?? 0),
    clientY: typeof pointer.clientY === 'number' ? pointer.clientY : (pointer.pageY ?? 0),
  };
}

export function mapClientToCanvas(pointer: ClientPointer, box: CanvasClientBox): CanvasPointer {
  const origin = resolveClientOrigin(box);
  const width = Math.max(1, box.width);
  const height = Math.max(1, box.height);
  return {
    x: clamp((pointer.clientX - origin.x) * (box.scaleX ?? 1), 0, width - 1),
    y: clamp((pointer.clientY - origin.y) * (box.scaleY ?? 1), 0, height - 1),
  };
}
