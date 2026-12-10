import { Coords } from "../../../game/Coords";
import { configHasTarget } from "../../../game/gameobject/task/system/TargetLinesConfig";
import { equals } from "../../../util/array";
import { WaypointLine } from "./WaypointLine";
import type { TargetLineConfig } from "./TargetLinesTypes";
import {
  PlanningLineVertexType,
  type PlanningWaypoint,
  type PlanningWaypointPath,
  type SourceLinePath,
  type WaypointLineCamera,
  type WaypointLineSelection,
  type WaypointLineUnit,
  type WaypointLinesThreeRuntime,
  type WaypointPathLine,
} from "./WaypointLinesTypes";

const ThreeRuntime = THREE as never as WaypointLinesThreeRuntime;

export class WaypointLines<Unit extends WaypointLineUnit = WaypointLineUnit> {
  private readonly lastPathWaypoints = new Map<
    PlanningWaypointPath<Unit>,
    PlanningWaypoint[]
  >();
  private readonly sourceLinePaths = new Map<Unit, SourceLinePath>();
  private readonly waypointLinePaths = new Map<
    PlanningWaypointPath<Unit>,
    WaypointPathLine
  >();
  private lastPaths: PlanningWaypointPath<Unit>[] | undefined;
  private obj: (ThreeObject3DLike & { name: string }) | undefined;
  private selectionHash: unknown;

  constructor(
    private unitSelection: WaypointLineSelection<Unit>,
    private currentPlayer: unknown,
    private selectedPaths: PlanningWaypointPath<Unit>[],
    private paths: PlanningWaypointPath<Unit>[],
    private camera: WaypointLineCamera,
  ) {}

  create3DObject(): void {
    if (this.obj) return;
    const object = (this.obj = new ThreeRuntime.Object3D());
    object.name = "waypoint_lines";
    object.matrixAutoUpdate = false;
  }

  get3DObject(): (ThreeObject3DLike & { name: string }) | undefined {
    return this.obj;
  }

  update(time: number): void {
    const selectionHash = this.unitSelection.getHash();
    const selectionChanged =
      this.selectionHash === undefined || this.selectionHash !== selectionHash;
    if (selectionChanged) this.selectionHash = selectionHash;

    let pathsChanged = !this.lastPaths || !equals(this.lastPaths, this.paths);
    if (pathsChanged) this.lastPaths = [...this.paths];
    else {
      for (const path of this.paths) {
        const previousWaypoints = this.lastPathWaypoints.get(path);
        if (!previousWaypoints || !equals(path.waypoints, previousWaypoints)) {
          pathsChanged = true;
          this.lastPathWaypoints.set(path, [...path.waypoints]);
          break;
        }
      }
    }

    if (selectionChanged || pathsChanged) {
      let selectedUnits = this.unitSelection.getSelectedUnits();
      if (
        selectedUnits.length === 1 &&
        selectedUnits[0]!.owner !== this.currentPlayer
      )
        selectedUnits = [];
      const units = (
        this.paths.length
          ? [
              ...new Set([
                ...this.paths.map((path) => [...path.units]).flat(),
                ...selectedUnits,
              ]),
            ]
          : selectedUnits
      ).filter((unit) => unit.isSpawned);

      [
        ...this.sourceLinePaths.values(),
        ...this.waypointLinePaths.values(),
      ].forEach((path) => {
        if (path.lineObj) {
          this.obj!.remove(path.lineObj.get3DObject());
          path.lineObj.dispose();
        }
      });
      this.sourceLinePaths.clear();
      this.waypointLinePaths.clear();

      for (const unit of units) {
        if (!unit.isUnit()) continue;
        const path = this.createSourceLinePath(
          unit,
          this.paths.find((candidate) => candidate.units.has(unit)),
        );
        this.sourceLinePaths.set(unit, path);
        path.lineObj = new WaypointLine(path, this.camera);
        path.lineObj.create3DObject();
        this.obj!.add(path.lineObj.get3DObject());
        path.lineObj.update(time);
      }
      for (const path of this.paths) {
        const linePath = this.createWaypointLinePath(
          path,
          this.selectedPaths.includes(path),
        );
        this.waypointLinePaths.set(path, linePath);
        linePath.lineObj = new WaypointLine(linePath, this.camera);
        linePath.lineObj.create3DObject();
        this.obj!.add(linePath.lineObj.get3DObject());
        linePath.lineObj.update(time);
      }
      return;
    }

    this.sourceLinePaths.forEach((path, unit) => {
      this.updateSourceLinePath(
        path,
        unit,
        this.paths.find((candidate) => candidate.units.has(unit)),
      );
      path.lineObj!.update(time);
    });
    this.waypointLinePaths.forEach((path) => {
      this.updateWaypointLinePath(path);
      path.lineObj!.update(time);
    });
  }

  private createSourceLinePath(
    unit: Unit,
    path: PlanningWaypointPath<Unit> | undefined,
  ): SourceLinePath {
    const hasTarget =
      !!unit.unitOrderTrait.targetLinesConfig &&
      configHasTarget(unit.unitOrderTrait.targetLinesConfig);
    const waypoint = this.findCurrentWaypoint(unit, path);
    const linePath: SourceLinePath = {
      vertices: [],
      verticesNeedUpdate: false,
      color: 10867711,
      bgColor: this.unitSelection.isSelected(unit) ? 16777215 : 0,
    };
    linePath.vertices.push(
      {
        type: PlanningLineVertexType.Source,
        enabled: hasTarget || !!waypoint,
        lineHead: true,
        obj: unit,
        position: unit.position.worldPosition.clone(),
      },
      {
        type: PlanningLineVertexType.InitialTarget,
        enabled:
          hasTarget &&
          (!unit.unitOrderTrait.waypointPath ||
            !unit.unitOrderTrait.currentWaypoint),
        lineHead: true,
        obj: unit,
        position: hasTarget
          ? this.computeInitialTargetPosition(
              unit.unitOrderTrait.targetLinesConfig!,
            ).clone()
          : new ThreeRuntime.Vector3(),
      },
    );
    if (waypoint) {
      linePath.vertices.push({
        type: PlanningLineVertexType.Waypoint,
        enabled: true,
        lineHead: false,
        waypoint,
        position: waypoint.target.getWorldCoords().clone(),
      });
    }
    return linePath;
  }

  private updateSourceLinePath(
    path: SourceLinePath,
    unit: Unit,
    planningPath: PlanningWaypointPath<Unit> | undefined,
  ): void {
    const waypoint = this.findCurrentWaypoint(unit, planningPath);
    const hasWaypoint = !!waypoint;
    const hasTarget =
      !!unit.unitOrderTrait.targetLinesConfig &&
      configHasTarget(unit.unitOrderTrait.targetLinesConfig);
    for (const vertex of path.vertices) {
      let enabled: boolean | undefined;
      let target: ThreeVector3Like | undefined;
      if (vertex.type === PlanningLineVertexType.Source) {
        enabled = hasWaypoint || hasTarget;
        target = unit.position.worldPosition;
      } else if (vertex.type === PlanningLineVertexType.InitialTarget) {
        enabled =
          hasTarget &&
          (!unit.unitOrderTrait.waypointPath ||
            !unit.unitOrderTrait.currentWaypoint);
        if (hasTarget)
          target = this.computeInitialTargetPosition(
            vertex.obj.unitOrderTrait.targetLinesConfig!,
          );
      } else {
        enabled = hasWaypoint;
        if (waypoint) vertex.waypoint = waypoint;
        target = vertex.waypoint.target.getWorldCoords();
      }
      if (target && !target.equals(vertex.position)) {
        path.verticesNeedUpdate = true;
        vertex.position.copy(target);
      }
      if (enabled !== undefined && enabled !== vertex.enabled) {
        path.verticesNeedUpdate = true;
        vertex.enabled = enabled;
      }
    }
  }

  private createWaypointLinePath(
    path: PlanningWaypointPath<Unit>,
    selected: boolean,
  ): WaypointPathLine {
    return {
      vertices: path.waypoints.map((waypoint) => ({
        type: PlanningLineVertexType.Waypoint,
        enabled: true,
        lineHead: true,
        waypoint,
        position: waypoint.target.getWorldCoords().clone(),
      })),
      verticesNeedUpdate: false,
      color: 10867711,
      bgColor: selected ? 16777215 : 0,
    };
  }

  private updateWaypointLinePath(path: WaypointPathLine): void {
    for (const vertex of path.vertices) {
      const target = vertex.waypoint.target.getWorldCoords();
      if (!target.equals(vertex.position)) {
        vertex.position.copy(target);
        path.verticesNeedUpdate = true;
      }
    }
  }

  private findCurrentWaypoint(
    unit: Unit,
    path: PlanningWaypointPath<Unit> | undefined,
  ): PlanningWaypoint | undefined {
    return unit.unitOrderTrait.waypointPath
      ? path?.waypoints.find(
          (waypoint) =>
            waypoint.original ===
            (unit.unitOrderTrait.currentWaypoint ??
              unit.unitOrderTrait.waypointPath!.waypoints[0]),
        )
      : path?.waypoints.find((waypoint) => waypoint.draft);
  }

  private computeInitialTargetPosition(
    config: TargetLineConfig,
  ): ThreeVector3Like {
    if (config.pathNodes.length) {
      const node = config.pathNodes[0]!;
      return Coords.tile3dToWorld(
        node.tile.rx + 0.5,
        node.tile.ry + 0.5,
        node.tile.z + (node.onBridge?.tileElevation ?? 0),
      );
    }
    if (config.target) return config.target.position.worldPosition;
    throw new Error("No target and no pathNodes found");
  }

  dispose(): void {
    this.sourceLinePaths.forEach((path) => path.lineObj?.dispose());
    this.waypointLinePaths.forEach((path) => path.lineObj?.dispose());
  }
}
