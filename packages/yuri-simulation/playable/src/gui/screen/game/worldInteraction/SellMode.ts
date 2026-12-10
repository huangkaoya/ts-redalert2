import { PointerType } from '../../../../engine/type/PointerType';
import { BuildStatus } from '../../../../game/gameobject/Building';
import { DockableTrait } from '../../../../game/gameobject/trait/DockableTrait';
import { EventDispatcher, type EventLike } from '../../../../util/event';
import {
  type InteractionModeHover,
  type InteractionModePlayer,
  type InteractionModePointer,
  type InteractionModeRenderer,
} from './InteractionModeTypes';

interface SellDockableTrait {
  dock: { rules: { unitSell: boolean } } | undefined;
}

export interface SellableObject {
  id: number;
  isTechno(): boolean;
  isBuilding(): boolean;
  owner: InteractionModePlayer;
  rules: { unsellable: boolean };
  buildStatus: number;
  warpedOutTrait: { isActive(): boolean };
  traits: { find(constructor: unknown): SellDockableTrait | undefined };
}

interface SellModeGame {
  sellTrait: { computeRefundValue(gameObject: SellableObject): number };
}

interface SellModeSidebarModel {
  sellMode: boolean;
}

let __export_SellMode: typeof SellMode;
class SellMode {
  game: SellModeGame;
  player: InteractionModePlayer;
  sidebarModel: SellModeSidebarModel;
  pointer: InteractionModePointer;
  renderer: InteractionModeRenderer;
  private readonly _onExecute: EventDispatcher<SellableObject, SellMode>;
  currentHover: InteractionModeHover<SellableObject> | undefined;
  lastHover: InteractionModeHover<SellableObject> | undefined;
  lastUpdate: number | undefined;
  onFrame: (time: number) => void;

  get onExecute(): EventLike<SellableObject, SellMode> {
    return this._onExecute.asEvent();
  }

  static factory(
    this: new (
      game: SellModeGame,
      player: InteractionModePlayer,
      sidebarModel: SellModeSidebarModel,
      pointer: InteractionModePointer,
      renderer: InteractionModeRenderer,
    ) => SellMode,
    game: SellModeGame,
    player: InteractionModePlayer,
    sidebarModel: SellModeSidebarModel,
    pointer: InteractionModePointer,
    renderer: InteractionModeRenderer,
  ): SellMode {
    return new this(game, player, sidebarModel, pointer, renderer);
  }

  constructor(
    game: SellModeGame,
    player: InteractionModePlayer,
    sidebarModel: SellModeSidebarModel,
    pointer: InteractionModePointer,
    renderer: InteractionModeRenderer,
  ) {
    ((this.game = game),
      (this.player = player),
      (this.sidebarModel = sidebarModel),
      (this.pointer = pointer),
      (this.renderer = renderer),
      (this._onExecute = new EventDispatcher()),
      (this.onFrame = (time) => {
        if (
          this.lastHover?.tile !== this.currentHover?.tile ||
          this.lastHover?.gameObject !== this.currentHover?.gameObject ||
          !this.lastUpdate ||
          time - this.lastUpdate >= 1e3 / 15
        ) {
          ((this.lastHover = this.currentHover), (this.lastUpdate = time));
          let pointerType = PointerType.Default;
          if (this.currentHover?.tile) {
            const gameObject = this.currentHover.gameObject;
            pointerType =
              gameObject && this.isRefundableObject(gameObject)
                ? gameObject.isBuilding()
                  ? PointerType.Sell
                  : PointerType.SellMini
                : PointerType.NoSell;
          }
          this.pointer.setPointerType(pointerType);
        }
      }));
  }

  enter(): void {
    ((this.sidebarModel.sellMode = !0),
      (this.currentHover = void 0),
      (this.lastHover = void 0),
      (this.lastUpdate = void 0),
      this.renderer.onFrame.subscribe(this.onFrame));
  }

  hover(hover: InteractionModeHover<SellableObject> | undefined, isAlternate: boolean): void {
    isAlternate || (this.currentHover = hover);
  }

  isRefundableObject(gameObject: SellableObject): boolean {
    return !!(
      gameObject.isTechno() &&
      gameObject.owner === this.player &&
      !gameObject.rules.unsellable &&
      0 < this.game.sellTrait.computeRefundValue(gameObject) &&
      (gameObject.isBuilding()
        ? gameObject.buildStatus === BuildStatus.Ready && !gameObject.warpedOutTrait.isActive()
        : gameObject.traits.find(DockableTrait)?.dock?.rules.unitSell)
    );
  }

  execute(hover: InteractionModeHover<SellableObject> | undefined, isAlternate: boolean): boolean {
    if (isAlternate) return !1;
    const gameObject = hover?.gameObject;
    return (gameObject && this.isRefundableObject(gameObject) && this._onExecute.dispatch(this, gameObject), !1);
  }

  cancel(): void {
    this.end();
  }

  end(): void {
    ((this.sidebarModel.sellMode = !1), this.renderer.onFrame.unsubscribe(this.onFrame));
  }

  dispose(): void {
    this.end();
  }
}
__export_SellMode = SellMode;
export { __export_SellMode as SellMode };
