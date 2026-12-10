import { DataStream } from '../../data/DataStream';
import { ObjectType } from '../../engine/type/ObjectType';
import { BuildingFailedPlaceEvent } from '../event/BuildingFailedPlaceEvent';
import { BuildingPlaceEvent } from '../event/BuildingPlaceEvent';
import { FactoryStatus } from '../gameobject/trait/FactoryTrait';
import { NATIVE_FACTORY_STAGES, QueueStatus, type NativeFactoryProgress } from '../player/production/ProductionQueue';
import { FactoryType } from '../rules/TechnoRules';
import { NotifyPlaceBuilding } from '../trait/interface/NotifyPlaceBuilding';
import { Action } from './Action';
import { ActionType } from './ActionType';

export interface PlaceBuildingTile {
  x: number;
  y: number;
}

export interface PlaceBuildingRules {
  index: number;
  name: string;
}

export interface PlaceBuildingQueue<Rules> {
  status: number;
  getFirst(): { rules: Rules };
  shift(rules: Rules, quantity: number): void;
  getNativeFactoryJob?(factoryId: number): { rules: Rules; nativeFactory?: NativeFactoryProgress } | undefined;
  releaseNativeFactoryJob?(factoryId: number): unknown;
}

export interface PlaceBuildingFactory {
  id?: number;
  factoryTrait: { status: number };
}

export interface PlaceBuildingProduction<Rules, Factory extends PlaceBuildingFactory> {
  getQueueForObject(rules: Rules): PlaceBuildingQueue<Rules>;
  isAvailableForProduction(rules: Rules): boolean;
  getPrimaryFactory(factoryType: number): Factory | undefined;
  getNativeProductionFactories?(): Array<{ id?: number; factoryTrait?: { status?: number } }>;
}

export interface PlaceBuildingPlayer<Rules, Factory extends PlaceBuildingFactory> {
  production?: PlaceBuildingProduction<Rules, Factory>;
  addUnitsBuilt(rules: Rules, quantity: number): void;
}

export interface PlaceBuildingWorker<Tile, Placement> {
  canPlaceAt(rulesName: string, tile: Tile, options: BuildingValidationOptions & { normalizedTile: boolean }): boolean;
  placeAt(rulesName: string, tile: Tile, normalizedTile: boolean): Placement[];
}

export interface PlaceBuildingNotification<Placement, Game> {
  [key: symbol]: (placement: Placement, game: Game) => void;
}

interface BuildingValidationOptions {
  ignoreShroud?: boolean;
  ignoreAdjacent?: boolean;
  useCommandShroud?: boolean;
}

interface PlaceBuildingOptions extends BuildingValidationOptions {
  nativeFactoryId?: number;
}

export interface PlaceBuildingGame<
  Player,
  Rules extends PlaceBuildingRules,
  Tile,
  Placement,
  Factory extends PlaceBuildingFactory,
> {
  rules: { getTechnoByInternalId(index: number, objectType: ObjectType): Rules };
  map: { tiles: { getByMapCoords(x: number, y: number): Tile | undefined } };
  traits: {
    filter(notification: typeof NotifyPlaceBuilding): Array<
      PlaceBuildingNotification<Placement, PlaceBuildingGame<Player, Rules, Tile, Placement, Factory>>
    >;
  };
  events: { dispatch(event: unknown): void };
  getConstructionWorker(player: Player): PlaceBuildingWorker<Tile, Placement>;
}

let __export_PlaceBuildingAction: typeof d;
class d<
  Rules extends PlaceBuildingRules = PlaceBuildingRules,
  Tile = unknown,
  Placement = unknown,
  Factory extends PlaceBuildingFactory = PlaceBuildingFactory,
  Player extends PlaceBuildingPlayer<Rules, Factory> = PlaceBuildingPlayer<Rules, Factory>,
> extends Action {
  game: PlaceBuildingGame<Player, Rules, Tile, Placement, Factory>;
  player!: Player;
  buildingRules!: Rules;
  tile!: PlaceBuildingTile;

  constructor(game: PlaceBuildingGame<Player, Rules, Tile, Placement, Factory>) {
    (super(ActionType.PlaceBuilding), (this.game = game));
  }

  static decodePayload(data: Uint8Array): { buildingId: number; tile: { rx: number; ry: number } } {
    const stream = new DataStream(data);
    return {
      buildingId: stream.readUint32(),
      tile: {
        rx: stream.readUint16(),
        ry: stream.readUint16(),
      },
    };
  }

  static encodePayload(payload: { buildingId: number; tile: { rx: number; ry: number } }): Uint8Array {
    const stream = new DataStream(8);
    return stream.writeUint32(payload.buildingId), stream.writeUint16(payload.tile.rx), stream.writeUint16(payload.tile.ry), stream.toUint8Array();
  }

  unserialize(data: Uint8Array): void {
    const payload = d.decodePayload(data);
    ((this.buildingRules = this.game.rules.getTechnoByInternalId(payload.buildingId, ObjectType.Building)),
      (this.tile = {
        x: payload.tile.rx,
        y: payload.tile.ry,
      }));
  }

  serialize(): Uint8Array {
    return d.encodePayload({
      buildingId: this.buildingRules.index,
      tile: {
        rx: this.tile.x,
        ry: this.tile.y,
      },
    });
  }

  print(): string {
    return `Place building ${this.buildingRules.name} at tile (${this.tile.x}, ${this.tile.y})`;
  }

  process(): void {
    this.place({ useCommandShroud: true });
  }

  /** House AI has complete terrain access for construction planning. */
  place(options: PlaceBuildingOptions = {}): Placement | undefined {
    const tile = this.game.map.tiles.getByMapCoords(this.tile.x, this.tile.y);
    if (tile) {
      const player = this.player;
      const placement = this.tryPlaceBuilding(player, tile, options);
      placement
        ? (this.game.traits.filter(NotifyPlaceBuilding).forEach((trait) => {
            trait[NotifyPlaceBuilding.onPlace](placement, this.game);
          }),
          this.game.events.dispatch(new BuildingPlaceEvent(placement)))
        : this.game.events.dispatch(new BuildingFailedPlaceEvent(this.buildingRules.name, player, tile));
      return placement;
    } else console.warn(`Tile ${this.tile.x},${this.tile.y} doesn't exist`);
  }

  tryPlaceBuilding(player: Player, tile: Tile, { nativeFactoryId, ...options }: PlaceBuildingOptions = {}): Placement | undefined {
    const rules = this.buildingRules;
    if (player.production) {
      const queue = player.production.getQueueForObject(rules);
      const job = nativeFactoryId === undefined ? undefined : queue.getNativeFactoryJob?.(nativeFactoryId);
      const ready = nativeFactoryId === undefined
        ? queue.status === QueueStatus.Ready && queue.getFirst().rules === rules
        : job?.rules === rules && job.nativeFactory?.stage === NATIVE_FACTORY_STAGES;
      if (ready) {
        const constructionWorker = this.game.getConstructionWorker(player);
        if (
          (nativeFactoryId !== undefined || player.production.isAvailableForProduction(rules)) &&
          constructionWorker.canPlaceAt(rules.name, tile, {
            normalizedTile: true,
            ...options,
          })
        ) {
          const placed = constructionWorker.placeAt(rules.name, tile, true);
          if (!placed.length) return;
          player.addUnitsBuilt(rules, 1);
          if (nativeFactoryId === undefined) queue.shift(rules, 1);
          else queue.releaseNativeFactoryJob?.(nativeFactoryId);
          const factory = nativeFactoryId === undefined ? player.production.getPrimaryFactory(FactoryType.BuildingType)
            : player.production.getNativeProductionFactories?.().find(({ id }) => id === nativeFactoryId);
          if (factory?.factoryTrait) factory.factoryTrait.status = FactoryStatus.Delivering;
          return placed[0];
        }
      }
    }
  }
}
__export_PlaceBuildingAction = d;
export { __export_PlaceBuildingAction as PlaceBuildingAction };
