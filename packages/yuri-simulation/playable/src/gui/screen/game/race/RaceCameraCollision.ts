import {
  raceCore,
  type RaceTrackDefinition,
} from "../../../../game/race/RaceCore";
const { heightAtTrack } = raceCore;

interface Point3 {
  x: number;
  y: number;
  z: number;
}
interface CameraObstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  bottom: number;
  top: number;
}

/** Conservative camera volumes only; they never participate in driving collision. */
export class RaceCameraCollision {
  private readonly objects = new Map<string, CameraObstacle[]>();
  constructor(private readonly track: RaceTrackDefinition) {
    for (const object of track.objects) {
      const x = object.rx + object.width / 2,
        z = object.ry + object.depth / 2,
        bottom = heightAtTrack(track, x, z, 1);
      const padding = object.kind === "tree" ? 0.24 : 0.05;
      const height =
        object.kind === "tree"
          ? 3.4
          : object.kind === "rock"
            ? 1.05
            : /OIL/i.test(object.name)
              ? 3.5
              : 1.55;
      const volume = {
        minX: object.rx - padding,
        maxX: object.rx + object.width + padding,
        minZ: object.ry - padding,
        maxZ: object.ry + object.depth + padding,
        bottom,
        top: bottom + height,
      };
      for (
        let ix = Math.floor(volume.minX);
        ix <= Math.floor(volume.maxX);
        ix++
      )
        for (
          let iz = Math.floor(volume.minZ);
          iz <= Math.floor(volume.maxZ);
          iz++
        ) {
          const key = `${ix},${iz}`;
          let objects = this.objects.get(key);
          if (!objects) {
            objects = [];
            this.objects.set(key, objects);
          }
          objects.push(volume);
        }
    }
  }
  constrain(focus: Point3, camera: Point3): Point3 {
    const dx = camera.x - focus.x,
      dy = camera.y - focus.y,
      dz = camera.z - focus.z;
    const distance = Math.hypot(dx, dy, dz),
      steps = Math.ceil(distance / 0.16);
    let fraction = 1;
    for (let step = 1; step <= steps; step++) {
      const t = step / steps,
        x = focus.x + dx * t,
        y = focus.y + dy * t,
        z = focus.z + dz * t;
      const obstructed =
        y < heightAtTrack(this.track, x, z, 1) + 0.14 ||
        this.objects
          .get(`${Math.floor(x)},${Math.floor(z)}`)
          ?.some(
            (o) =>
              x > o.minX &&
              x < o.maxX &&
              z > o.minZ &&
              z < o.maxZ &&
              y > o.bottom &&
              y < o.top,
          );
      if (obstructed) {
        fraction = Math.max(0, (step - 1) / steps);
        break;
      }
    }
    return {
      x: focus.x + dx * fraction,
      y: focus.y + dy * fraction,
      z: focus.z + dz * fraction,
    };
  }
}
