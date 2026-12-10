import { nativeSqrtApprox } from '../../util/math';
import type { GameObject, GamePlayer } from '../GameContracts';
import type { AttackObject } from './task/AttackTaskTypes';

/** Player-placed walls carry their House on the Web engine's wall building. */
export function hasHostileWall<Candidate extends AttackObject>(
  occupants: Iterable<Candidate>, source: Candidate, areFriendly: (a: Candidate, b: Candidate) => boolean,
): boolean {
  for (const object of occupants) {
    if (object.rules.wall && object.owner && object.isSpawned && !object.isDestroyed && !areFriendly(source, object)) return true;
  }
  return false;
}

/** CellClass::AssignWallOwner (0x0047D210), after map structures are placed. */
export function assignAuthoredWallOwners(objects: readonly GameObject[], canClaimWalls: (player: GamePlayer) => boolean): void {
  const buildings = objects.flatMap(object => {
    if (!object.isBuilding() || object.rules.wall || !object.isSpawned || object.isDestroyed || !canClaimWalls(object.owner)) return [];
    const { rx, ry, z } = object.tile;
    const { width, height } = object.art.foundation;
    return [{ owner: object.owner, x: rx * 256 + width * 128, y: ry * 256 + height * 128, z: z * 104 }];
  });
  for (const object of objects) {
    if (!object.isOverlay() || !object.rules.wall) continue;
    const { rx, ry, z } = object.tile;
    const x = rx * 256 + 128;
    const y = ry * 256 + 128;
    const height = z * 104;
    let closest = Infinity;
    let owner: GamePlayer | undefined;
    for (const building of buildings) {
      const dx = x - building.x;
      const dy = y - building.y;
      const dz = height - building.z;
      const distance = Math.trunc(nativeSqrtApprox(dx * dx + dz * dz + dy * dy));
      if (distance < closest) {
        closest = distance;
        owner = building.owner;
      }
    }
    object.wallOwner = owner;
  }
}
