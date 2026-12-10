export interface LocomotorVector {
  length(): number;
}

export interface LocomotorTickResult {
  distance: LocomotorVector;
  done: boolean;
  isTeleport?: boolean;
}

export interface Locomotor<GameObject = unknown, Waypoint = unknown, PathNode = unknown> {
  allowOutOfBounds?: boolean;
  ignoresTerrain?: boolean;
  selectNextWaypoint?(gameObject: GameObject, path: PathNode[]): PathNode | undefined;
  onNewWaypoint(gameObject: GameObject, waypoint: Waypoint, destination?: Waypoint): unknown;
  onWaypointUpdate?(gameObject: GameObject, waypoint: Waypoint, destination?: Waypoint): void;
  tick(
    gameObject: GameObject,
    waypoint: Waypoint,
    destination: Waypoint,
    cancel?: boolean,
    allowOutsidePlayableArea?: boolean,
  ): LocomotorTickResult;
}
