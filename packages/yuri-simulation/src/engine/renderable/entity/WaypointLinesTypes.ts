import type { TargetLineUnit } from "./TargetLinesTypes";
import type { WaypointLine } from "./WaypointLine";
import type {
  WaypointLineCamera,
  WaypointLinePath,
  WaypointLineVertex,
} from "./WaypointLineTypes";
import type { OrderType } from "../../../game/order/OrderType";

export interface WaypointTarget {
  equals(target: WaypointTarget): boolean;
  getWorldCoords(): ThreeVector3Like;
}

/** A waypoint currently owned by the game's unit-order system. */
export interface RuntimeWaypoint<Target = WaypointTarget> {
  orderType: OrderType;
  target: Target;
  terminal: boolean;
  next: RuntimeWaypoint<Target> | undefined;
}

export interface RuntimeWaypointPath<
  Unit = WaypointLineUnit,
  Target = WaypointTarget,
> {
  units: Unit[];
  waypoints: RuntimeWaypoint<Target>[];
}

/** A planning-mode waypoint, which may wrap an existing runtime waypoint. */
export interface PlanningWaypoint<
  Target = WaypointTarget,
> extends RuntimeWaypoint<Target> {
  draft: boolean;
  next: PlanningWaypoint<Target> | undefined;
  original: RuntimeWaypoint<Target> | undefined;
}

export interface PlanningWaypointPath<
  Unit = WaypointLineUnit,
  Target = WaypointTarget,
> {
  units: Set<Unit>;
  waypoints: PlanningWaypoint<Target>[];
}

export interface WaypointLineUnit extends Omit<
  TargetLineUnit,
  "unitOrderTrait"
> {
  isSpawned: boolean;
  unitOrderTrait: TargetLineUnit["unitOrderTrait"] & {
    currentWaypoint: RuntimeWaypoint | undefined;
    waypointPath: RuntimeWaypointPath | undefined;
  };
}

export interface WaypointLineSelection<
  Unit extends WaypointLineUnit = WaypointLineUnit,
> {
  getHash(): unknown;
  getSelectedUnits(): Unit[];
  isSelected(unit: Unit): boolean;
}

export enum PlanningLineVertexType {
  Source,
  InitialTarget,
  Waypoint,
}

export interface SourceLineVertex extends WaypointLineVertex {
  type: PlanningLineVertexType.Source;
  obj: WaypointLineUnit;
}

export interface InitialTargetLineVertex extends WaypointLineVertex {
  type: PlanningLineVertexType.InitialTarget;
  obj: WaypointLineUnit;
}

export interface WaypointPathLineVertex extends WaypointLineVertex {
  type: PlanningLineVertexType.Waypoint;
  waypoint: PlanningWaypoint;
}

export type PlanningLineVertex =
  SourceLineVertex | InitialTargetLineVertex | WaypointPathLineVertex;

export interface SourceLinePath extends WaypointLinePath {
  lineObj?: WaypointLine;
  vertices: PlanningLineVertex[];
}

export interface WaypointPathLine extends WaypointLinePath {
  lineObj?: WaypointLine;
  vertices: WaypointPathLineVertex[];
}

export interface WaypointLinesThreeRuntime {
  Object3D: new () => ThreeObject3DLike & { name: string };
  Vector3: new () => ThreeVector3Like;
}

export type { WaypointLineCamera };
