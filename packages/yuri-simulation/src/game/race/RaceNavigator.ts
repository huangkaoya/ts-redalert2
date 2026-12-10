import {
  canMoveOnTrack,
  findTrackPath,
  type RaceTrackDefinition,
  type RaceTrackPoint,
} from "./RaceTrack";
import type { RaceCarState, RaceCheckpoint } from "./RaceTypes";

export class RaceNavigator {
  private paths = new Map<
    string,
    {
      checkpoint: number;
      points: RaceTrackPoint[];
      cursor: number;
      stuck: number;
      x: number;
      y: number;
      respawnSerial: number;
    }
  >();
  constructor(private readonly track: RaceTrackDefinition) {}
  dispose(): void {
    this.paths.clear();
  }
  target = (car: RaceCarState): RaceCheckpoint | "reset" => {
    let route = this.paths.get(car.playerName);
    const cell = this.track.cells.get(`${Math.floor(car.x / 256)},${Math.floor(car.y / 256)}`);
    // A collision or landing can leave the AI on a supported cliff ledge
    // outside its ground navigation grid. Use the same timed recovery as players.
    if (cell?.kind === "blocked" || (route?.respawnSerial === car.respawnSerial && route.stuck > 60)) return "reset";
    if (
      !route ||
      route.checkpoint !== car.nextCheckpoint ||
      route.respawnSerial !== car.respawnSerial
    ) {
      route = {
        checkpoint: car.nextCheckpoint,
        points: findTrackPath(
          this.track,
          {
            rx: Math.floor(car.x / 256),
            ry: Math.floor(car.y / 256),
            facing: 0,
          },
          this.track.checkpoints[car.nextCheckpoint],
        ),
        cursor: 0,
        stuck: 0,
        x: car.x,
        y: car.y,
        respawnSerial: car.respawnSerial,
      };
      this.paths.set(car.playerName, route);
    }
    route.stuck =
      Math.hypot(car.x - route.x, car.y - route.y) < 3 ? route.stuck + 1 : 0;
    route.x = car.x;
    route.y = car.y;
    const points = route.points;
    let closestDistance = Infinity;
    let closest = route.cursor;
    for (
      let i = route.cursor;
      i <= Math.min(points.length - 1, route.cursor + 8);
      i++
    ) {
      const distance = Math.hypot(
        (points[i].rx + 0.5) * 256 - car.x,
        (points[i].ry + 0.5) * 256 - car.y,
      );
      if (distance < closestDistance && this.clearLine(car, points[i])) {
        closest = i;
        closestDistance = distance;
      }
    }
    route.cursor = closest;
    while (
      route.cursor < points.length - 1 &&
      Math.hypot(
        (points[route.cursor].rx + 0.5) * 256 - car.x,
        (points[route.cursor].ry + 0.5) * 256 - car.y,
      ) < 80
    )
      route.cursor++;
    // Only look ahead where the actual vehicle footprint can travel in a straight line.
    let target = points[route.cursor];
    for (
      let next = Math.min(points.length - 1, route.cursor + 5);
      next > route.cursor;
      next--
    ) {
      const candidate = points[next];
      if (this.clearLine(car, candidate)) {
        // A visible target is not a traversed route point. Keep progress tied to
        // the car, so lateral momentum cannot leave a stale target across water.
        target = candidate;
        break;
      }
    }
    return { x: (target.rx + 0.5) * 256, y: (target.ry + 0.5) * 256 };
  };
  private clearLine(car: RaceCarState, target: RaceTrackPoint): boolean {
    const dx = (target.rx + 0.5) * 256 - car.x,
      dy = (target.ry + 0.5) * 256 - car.y;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 24));
    for (let n = 1; n <= steps; n++)
      if (
        !canMoveOnTrack(
          this.track,
          car.x + (dx * (n - 1)) / steps,
          car.y + (dy * (n - 1)) / steps,
          car.x + (dx * n) / steps,
          car.y + (dy * n) / steps,
        )
      )
        return false;
    return true;
  }
}
