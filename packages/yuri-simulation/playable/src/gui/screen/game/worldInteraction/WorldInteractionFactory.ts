import { MapTileIntersectHelper } from "../../../../engine/util/MapTileIntersectHelper";
import { EntityIntersectHelper } from "../../../../engine/util/EntityIntersectHelper";
import { UnitSelectionHandler } from "./UnitSelectionHandler";
import { DefaultActionHandler } from "./DefaultActionHandler";
import type { DefaultActionObject } from "./DefaultActionHandlerTypes";
import { WorldInteraction } from "./WorldInteraction";
import { CameraPanHandler } from "./CameraPanHandler";
import { MapScrollHandler } from "./MapScrollHandler";
import { MapHoverHandler } from "./MapHoverHandler";
import { KeyboardHandler } from "./keyboard/KeyboardHandler";
import { RaycastHelper } from "../../../../engine/util/RaycastHelper";
import { WorldViewportHelper } from "../../../../engine/util/WorldViewportHelper";
import { TargetLines } from "../../../../engine/renderable/entity/TargetLines";
import { MinimapHandler } from "./MinimapHandler";
import { MapPanningHelper } from "../../../../engine/util/MapPanningHelper";
import { TooltipHandler } from "./TooltipHandler";
import { ArrowScrollHandler } from "./ArrowScrollHandler";
import { CustomScrollHandler } from "./CustomScrollHandler";
import type { ValueRef } from "../../../../util/ValueRef";
import type { MoveOrderSelection } from "../../../../game/order/MoveOrderTypes";
import type { InteractiveUnitSelectionHandler } from "./UnitSelectionTypes";
import type {
  WorldInteractionFactoryGame,
  WorldInteractionFactoryGeneralOptions,
  WorldInteractionFactoryPlayer,
  WorldInteractionFactoryPointer,
  WorldInteractionFactoryRenderableManager,
  WorldInteractionFactoryRenderer,
  WorldInteractionFactoryShroud,
  WorldInteractionFactoryWorldScene,
} from "./WorldInteractionFactoryTypes";

export type {
  WorldInteractionFactoryCamera,
  WorldInteractionFactoryCameraPan,
  WorldInteractionFactoryCameraZoom,
  WorldInteractionFactoryGame,
  WorldInteractionFactoryGeneralOptions,
  WorldInteractionFactoryMap,
  WorldInteractionFactoryPlayer,
  WorldInteractionFactoryPointer,
  WorldInteractionFactoryRenderableManager,
  WorldInteractionFactoryRenderer,
  WorldInteractionFactoryShroud,
  WorldInteractionFactoryWorldScene,
} from "./WorldInteractionFactoryTypes";

type FactoryUnitSelection = MoveOrderSelection;
type FactoryUiScene = { get3DObject(): { add(object: unknown): void; remove(object: unknown): void } };
type FactoryMinimap = unknown;
type FactoryStrings = unknown;
type FactoryBattleControlApi = {
  _notifyInteractionModeEnter(): void;
  _notifyToggle(enabled: boolean): void;
  _setWorldInteraction(interaction: unknown): void;
};
type FactoryDocument = {
  addEventListener(eventName: string, listener: (event: unknown) => void): void;
  removeEventListener(eventName: string, listener: (event: unknown) => void): void;
};
type FactoryKeyBinds = unknown;
type FactoryWorldInteraction = InstanceType<typeof WorldInteraction>;

/**
 * Unique ctor bridge for interaction wiring (same pattern as RenderableFactory.constructRenderable).
 * Factory ducks remain intentionally narrow; args are forwarded unchanged at runtime.
 */
function constructInteraction<T>(
  Ctor: new (...args: any[]) => T,
  ...args: any[]
): T {
  return new Ctor(...args);
}

let __export_WorldInteractionFactory: typeof i;
class i {
  player: WorldInteractionFactoryPlayer | undefined;
  game: WorldInteractionFactoryGame;
  unitSelection: FactoryUnitSelection;
  renderableManager: WorldInteractionFactoryRenderableManager;
  uiScene: FactoryUiScene;
  worldScene: WorldInteractionFactoryWorldScene;
  pointer: WorldInteractionFactoryPointer;
  renderer: WorldInteractionFactoryRenderer;
  keyBinds: FactoryKeyBinds;
  generalOptions: WorldInteractionFactoryGeneralOptions;
  freeCamera: ValueRef<boolean>;
  debugPaths: ValueRef<boolean>;
  devMode: boolean;
  document: FactoryDocument;
  minimap: FactoryMinimap;
  strings: FactoryStrings;
  tooltipTextColor: string;
  tooltipDebugText: ValueRef<boolean>;
  battleControlApi: FactoryBattleControlApi;

  constructor(
    player: WorldInteractionFactoryPlayer | undefined,
    game: WorldInteractionFactoryGame,
    unitSelection: FactoryUnitSelection,
    renderableManager: WorldInteractionFactoryRenderableManager,
    uiScene: FactoryUiScene,
    worldScene: WorldInteractionFactoryWorldScene,
    pointer: WorldInteractionFactoryPointer,
    renderer: WorldInteractionFactoryRenderer,
    keyBinds: FactoryKeyBinds,
    generalOptions: WorldInteractionFactoryGeneralOptions,
    freeCamera: ValueRef<boolean>,
    debugPaths: ValueRef<boolean>,
    devMode: boolean,
    document: FactoryDocument,
    minimap: FactoryMinimap,
    strings: FactoryStrings,
    tooltipTextColor: string,
    tooltipDebugText: ValueRef<boolean>,
    battleControlApi: FactoryBattleControlApi,
  ) {
    ((this.player = player),
      (this.game = game),
      (this.unitSelection = unitSelection),
      (this.renderableManager = renderableManager),
      (this.uiScene = uiScene),
      (this.worldScene = worldScene),
      (this.pointer = pointer),
      (this.renderer = renderer),
      (this.keyBinds = keyBinds),
      (this.generalOptions = generalOptions),
      (this.freeCamera = freeCamera),
      (this.debugPaths = debugPaths),
      (this.devMode = devMode),
      (this.document = document),
      (this.minimap = minimap),
      (this.strings = strings),
      (this.tooltipTextColor = tooltipTextColor),
      (this.tooltipDebugText = tooltipDebugText),
      (this.battleControlApi = battleControlApi));
  }

  create(): FactoryWorldInteraction {
    const map = this.game.map;
    const worldScene = this.worldScene;
    const pointer = this.pointer;
    const mapTileIntersectHelper = constructInteraction(MapTileIntersectHelper, map, worldScene);
    const raycastHelper = constructInteraction(RaycastHelper, worldScene);
    const worldViewportHelper = constructInteraction(WorldViewportHelper, worldScene);
    const entityIntersectHelper = constructInteraction(
      EntityIntersectHelper,
      map,
      this.renderableManager,
      mapTileIntersectHelper,
      raycastHelper,
      worldScene,
      worldViewportHelper,
    );
    const unitSelectionHandler = constructInteraction(
      UnitSelectionHandler,
      worldScene,
      this.uiScene,
      this.player,
      this.unitSelection,
      entityIntersectHelper,
      this.game.rules.general.veteran.veteranCap,
      map.mapBounds,
    );
    /** Runtime units are DefaultActionObject; UnitSelectionHandler is typed on UnitSelectionObject. */
    const actionUnitSelectionHandler =
      unitSelectionHandler as never as InteractiveUnitSelectionHandler<DefaultActionObject>;
    const defaultActionHandler = DefaultActionHandler.factory(
      this.renderableManager,
      this.unitSelection,
      actionUnitSelectionHandler,
      this.player,
      map,
      this.game,
      this.game.rules.audioVisual,
    );
    const player = this.player;
    const shroud: WorldInteractionFactoryShroud | undefined = player && (this.game.isSkirmishTestMode?.()
      ? { isShrouded: (tile, elevation) => this.game.mapShroudTrait.getCommandShroud(player)?.isShrouded(tile, elevation) ?? false }
      : this.game.mapShroudTrait.getCommandShroud(player));
    const keyboardHandler = constructInteraction(KeyboardHandler, this.keyBinds, this.devMode);
    const mapHoverHandler = constructInteraction(
      MapHoverHandler,
      entityIntersectHelper,
      mapTileIntersectHelper,
      map,
      shroud,
      this.renderer,
    );
    const mapScrollHandler = constructInteraction(
      MapScrollHandler,
      this.renderer.getCanvas(),
      worldScene.cameraPan,
      pointer,
      this.generalOptions.scrollRate,
      worldScene,
    );
    return constructInteraction(
      WorldInteraction,
      worldScene,
      pointer,
      pointer.pointerEvents,
      constructInteraction(
        CameraPanHandler,
        worldScene.cameraPan,
        pointer,
        this.generalOptions.scrollRate,
        this.freeCamera,
        worldScene,
      ),
      mapScrollHandler,
      mapHoverHandler,
      constructInteraction(
        TooltipHandler,
        mapHoverHandler,
        this.tooltipTextColor,
        pointer,
        this.uiScene,
        this.renderer,
        this.strings,
        this.tooltipDebugText,
      ),
      unitSelectionHandler,
      defaultActionHandler,
      keyboardHandler,
      constructInteraction(ArrowScrollHandler, mapScrollHandler),
      constructInteraction(CustomScrollHandler, mapScrollHandler),
      constructInteraction(
        MinimapHandler,
        this.minimap,
        map,
        shroud,
        worldScene,
        constructInteraction(MapPanningHelper, map),
      ),
      worldScene.cameraZoom,
      this.document,
      this.renderer,
      constructInteraction(
        TargetLines,
        this.player,
        this.unitSelection,
        worldScene.camera,
        this.debugPaths,
        this.generalOptions.targetLines,
      ),
      this.generalOptions.rightClickMove,
      this.generalOptions.rightClickScroll,
      this.battleControlApi,
    );
  }
}
__export_WorldInteractionFactory = i;
export { __export_WorldInteractionFactory as WorldInteractionFactory };
