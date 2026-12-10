import { OrderType } from "../../../../game/order/OrderType";
import { SoundKey } from "../../../../engine/sound/SoundKey";
import { ChannelType } from "../../../../engine/sound/ChannelType";
import { ObjectType } from "../../../../engine/type/ObjectType";
import { isNotNullOrUndefined } from "../../../../util/typeGuard";
import { WaypointLines } from "../../../../engine/renderable/entity/WaypointLines";
import * as OrderUnitsActionModule from "../../../../game/action/OrderUnitsAction";
import type { EventLike } from "../../../../util/event";
import type {
  PlanningWaypoint as PlanningWaypointState,
  PlanningWaypointPath,
  RuntimeWaypointPath,
  WaypointLineCamera,
  WaypointLineSelection,
  WaypointLineUnit,
  WaypointTarget,
} from "../../../../engine/renderable/entity/WaypointLinesTypes";

type PlanningTarget = WaypointTarget;
type PlanningUnit = Omit<WaypointLineUnit, "unitOrderTrait"> & {
  unitOrderTrait: Omit<WaypointLineUnit["unitOrderTrait"], "waypointPath"> & {
    waypointPath: PlanningOriginalPath | undefined;
  };
  isAircraft(): boolean;
  isBuilding(): boolean;
};
type PlanningOriginalPath = RuntimeWaypointPath<PlanningUnit, PlanningTarget>;
type PlanningDraftWaypoint = PlanningWaypointState<PlanningTarget>;
interface PlanningPath extends PlanningWaypointPath<
  PlanningUnit,
  PlanningTarget
> {
  original: PlanningOriginalPath | undefined;
}

export interface PlanningPlayer {
  getOwnedObjectsByType(
    type: ObjectType.Infantry | ObjectType.Vehicle,
  ): PlanningUnit[];
}

export interface PlanningMessageList {
  addUiFeedbackMessage(message: string): void;
}

export interface PlanningSound {
  play(key: SoundKey, channel: ChannelType): void;
}

export interface PlanningStrings {
  get(key: string): string;
}

export interface PlanningWorldScene {
  camera: unknown;
  add(object: unknown): void;
  remove(object: unknown): void;
}

export interface PlanningUnitSelection extends WaypointLineSelection<PlanningUnit> {}

export interface PlanningUnitSelectionHandler {
  deselectAll(): void;
}

export interface PlanningRenderer {
  onFrame: EventLike<number>;
}

export interface PlanningTargetLines {
  get3DObject():
    | {
        visible: boolean;
      }
    | undefined;
}

const getOrderUnitLimit = (): number => OrderUnitsActionModule.ORDER_UNIT_LIMIT;

let __export_PlanningMode: typeof a;
class a {
  player: PlanningPlayer;
  messageList: PlanningMessageList;
  sound: PlanningSound;
  strings: PlanningStrings;
  worldScene: PlanningWorldScene;
  unitSelection: PlanningUnitSelection;
  unitSelectionHandler: PlanningUnitSelectionHandler;
  renderer: PlanningRenderer;
  targetLines: PlanningTargetLines;
  maxWaypointPathLength: number;
  active: boolean;
  paths: PlanningPath[];
  selectedPaths: PlanningPath[];
  selectedUnits: Set<PlanningUnit>;
  lastUpdate: number | undefined;
  waypointLines: WaypointLines<PlanningUnit> | undefined;
  onFrame: (timestamp: number) => void;

  constructor(
    player: PlanningPlayer,
    messageList: PlanningMessageList,
    sound: PlanningSound,
    strings: PlanningStrings,
    worldScene: PlanningWorldScene,
    unitSelection: PlanningUnitSelection,
    unitSelectionHandler: PlanningUnitSelectionHandler,
    renderer: PlanningRenderer,
    targetLines: PlanningTargetLines,
    maxWaypointPathLength: number,
  ) {
    ((this.player = player),
      (this.messageList = messageList),
      (this.sound = sound),
      (this.strings = strings),
      (this.worldScene = worldScene),
      (this.unitSelection = unitSelection),
      (this.unitSelectionHandler = unitSelectionHandler),
      (this.renderer = renderer),
      (this.targetLines = targetLines),
      (this.maxWaypointPathLength = maxWaypointPathLength),
      (this.active = false),
      (this.paths = []),
      (this.selectedPaths = []),
      (this.selectedUnits = new Set()),
      (this.onFrame = (timestamp) => {
        (!this.lastUpdate || timestamp - this.lastUpdate > 1000 / 15) &&
          ((this.lastUpdate = timestamp), this.updatePaths());
      }));
  }

  isActive(): boolean {
    return this.active;
  }

  enter(): void {
    if (!this.active) {
      this.active = true;
      const targetLines = this.targetLines.get3DObject();
      targetLines && (targetLines.visible = false);
      this.renderer.onFrame.subscribe(this.onFrame);
      const originalPaths = new Set(
        [
          ...this.player.getOwnedObjectsByType(ObjectType.Infantry),
          ...this.player.getOwnedObjectsByType(ObjectType.Vehicle),
        ]
          .map((unit) => unit.unitOrderTrait.waypointPath)
          .filter(isNotNullOrUndefined),
      );
      this.paths = [...originalPaths].map((original) => {
        const path: PlanningPath = {
          original,
          units: new Set(original.units),
          waypoints: [],
        };
        original.waypoints.forEach((waypoint) => {
          const draftWaypoint: PlanningDraftWaypoint = {
            orderType: waypoint.orderType,
            target: waypoint.target,
            next: undefined,
            draft: false,
            terminal: waypoint.terminal,
            original: waypoint,
          };
          (path.waypoints.length &&
            (path.waypoints[path.waypoints.length - 1].next = draftWaypoint),
            path.waypoints.push(draftWaypoint));
        });
        return path;
      });
      const waypointLines = (this.waypointLines = new WaypointLines(
        this.unitSelection,
        this.player,
        this.selectedPaths,
        this.paths,
        this.worldScene.camera as WaypointLineCamera,
      ));
      this.worldScene.add(waypointLines);
    }
  }

  pushOrder(
    orderType: OrderType,
    target: PlanningTarget,
    terminal: boolean,
  ): void {
    if (orderType !== OrderType.Deploy) {
      if (1 < this.selectedPaths.length)
        this.handleInvalidCommand(
          this.strings.get("MSG:PlanningModeHeteroSel"),
        );
      else if (this.selectedUnits.size > getOrderUnitLimit())
        this.handleInvalidCommand(this.strings.get("MSG:PlannerMaximum"));
      else {
        for (const unit of this.selectedUnits) {
          if (unit.isBuilding())
            return void this.handleInvalidCommand(
              this.strings.get("MSG:PlanningModeNoBuildings"),
            );
          if (unit.isAircraft())
            return void this.handleInvalidCommand(
              this.strings.get("MSG:PlanningModeNoAircraft"),
            );
        }
        let path = this.selectedPaths[0];
        (!path &&
          this.selectedUnits.size &&
          ((path = {
            original: undefined,
            units: new Set(this.selectedUnits),
            waypoints: [],
          }),
          this.paths.push(path),
          this.selectedPaths.push(path)),
          path &&
            (path.waypoints.length !== this.maxWaypointPathLength
              ? path.waypoints.find((waypoint) =>
                  waypoint.target.equals(target),
                )
                ? this.handleInvalidCommand(
                    this.strings.get("MSG:PlanningModeInvalidNodeX"),
                  )
                : path.waypoints.length &&
                    path.waypoints
                      .slice(path.waypoints[0].draft ? 0 : 1)
                      .find((waypoint) => waypoint.terminal)
                  ? this.handleInvalidCommand(
                      this.strings.get("MSG:PostTerminatingCommand"),
                    )
                  : (() => {
                      const waypoint: PlanningDraftWaypoint = {
                        orderType,
                        target,
                        terminal,
                        next: undefined,
                        draft: true,
                        original: undefined,
                      };
                      path!.waypoints.length &&
                        (path!.waypoints[path!.waypoints.length - 1].next =
                          waypoint);
                      path!.waypoints.push(waypoint);
                      terminal
                        ? (this.handleInvalidCommand(
                            this.strings.get("MSG:PostTerminatingCommand"),
                          ),
                          this.unitSelectionHandler.deselectAll())
                        : this.sound.play(
                            SoundKey.AddPlanningModeCommandSound,
                            ChannelType.Ui,
                          );
                    })()
              : this.handleInvalidCommand(
                  this.strings.get("MSG:NodeMaximum"),
                )));
      }
    } else
      this.handleInvalidCommand(this.strings.get("MSG:PlanningModeNoDeploy"));
  }

  exit(): PlanningPath[] {
    const paths = this.paths;
    if (this.active) {
      const targetLines = this.targetLines.get3DObject();
      targetLines && (targetLines.visible = true);
      this.renderer.onFrame.unsubscribe(this.onFrame);
      ((this.active = false),
        (this.paths = []),
        (this.selectedPaths = []),
        this.selectedUnits.clear());
      this.waypointLines &&
        (this.worldScene.remove(this.waypointLines),
        this.waypointLines.dispose(),
        (this.waypointLines = undefined));
    }
    for (const path of paths)
      path.waypoints = path.waypoints.filter((waypoint) => waypoint.draft);
    return paths.filter((path) => path.waypoints.length);
  }

  updatePaths(): void {
    for (const path of this.paths) {
      let selectedPathIndex: number;
      path.original &&
        (path.original.units.length === path.units.size ||
          path.waypoints.find((waypoint) => waypoint.draft) ||
          (path.units = new Set(path.original.units)),
        0 === path.original.units.length
          ? (path.waypoints = path.waypoints.filter(
              (waypoint) => waypoint.draft,
            ))
          : (path.waypoints = path.waypoints.filter(
              (waypoint) =>
                waypoint.draft ||
                path.original!.waypoints.includes(waypoint.original!),
            )),
        path.waypoints.length ||
          (this.paths.splice(this.paths.indexOf(path), 1),
          -1 !== (selectedPathIndex = this.selectedPaths.indexOf(path)) &&
            this.selectedPaths.splice(selectedPathIndex, 1)));
    }
  }

  updateSelection(selection: PlanningUnit[]): PlanningUnit[] | undefined {
    this.updatePaths();
    const units = [...selection];
    const paths = new Set<PlanningPath>();
    for (const unit of selection)
      for (const path of this.paths)
        path.units.has(unit) && (paths.add(path), units.push(...path.units));
    ((this.selectedPaths.length = 0), this.selectedPaths.push(...paths));
    const selectedUnits = (this.selectedUnits = new Set(units));
    if (selectedUnits.size !== selection.length) return [...selectedUnits];
  }

  handleInvalidCommand(message: string): void {
    (this.sound.play(SoundKey.ScoldSound, ChannelType.Ui),
      this.messageList.addUiFeedbackMessage(message));
  }

  dispose(): void {
    this.exit();
  }
}
__export_PlanningMode = a;
export { __export_PlanningMode as PlanningMode };
