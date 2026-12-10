export interface BresenhamPoint {
  x: number;
  y: number;
}

export function bresenham(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  callback?: (x: number, y: number) => void,
): BresenhamPoint[] {
  const points: BresenhamPoint[] = [];
  const pushPoint =
    callback ||
    ((x: number, y: number) => {
      points.push({ x, y });
    });
  const dx = x1 - x0;
  const dy = y1 - y0;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);
  let error = 0;
  const sx = dx > 0 ? 1 : -1;
  const sy = dy > 0 ? 1 : -1;
  if (absDy < absDx)
    for (let x = x0, y = y0; sx < 0 ? x >= x1 : x <= x1; x += sx) {
      pushPoint(x, y);
      error += absDy;
      if (error << 1 >= absDx) {
        y += sy;
        error -= absDx;
      }
    }
  else
    for (let x = x0, y = y0; sy < 0 ? y >= y1 : y <= y1; y += sy) {
      pushPoint(x, y);
      error += absDx;
      if (error << 1 >= absDy) {
        x += sx;
        error -= absDy;
      }
    }
  return points;
}
