// Explicit runtime contracts for the still-reconstructed game modules. Keeping
// the conversions here prevents implicit any from escaping into headless code.
import type { ProductionQueueData } from '../game/api/ProductionApi';
import { resourceConfigs as legacyResourceConfigs } from '../engine/resourceConfigs';
import { ResourceType as legacyResourceType } from '../engine/resourceConfigs';
import { theaterSpecificResources as legacyTheaterSpecificResources } from '../engine/resourceConfigs';
import { GameFactory as legacyGameFactory } from '../game/GameFactory';
import { ActionType as legacyActionType } from '../game/action/ActionType';
import { ActionFactory as legacyActionFactory } from '../game/action/ActionFactory';
import { ActionFactoryReg as legacyActionFactoryReg } from '../game/action/ActionFactoryReg';
import { ActionQueue as legacyActionQueue } from '../game/action/ActionQueue';
import { ActionsApi as legacyActionsApi } from '../game/api/ActionsApi';
import { EventsApi as legacyEventsApi } from '../game/api/EventsApi';
import { GameApi as legacyGameApi } from '../game/api/GameApi';
import { LoggerApi as legacyLoggerApi } from '../game/api/LoggerApi';
import { PlayerApi as legacyPlayerApi } from '../game/api/PlayerApi';
import { ProductionApi as legacyProductionApi } from '../game/api/ProductionApi';
import { BotContext as legacyBotContext } from '../game/bot/BotContext';
import { TileSets as legacyTileSets } from '../game/theater/TileSets';
import { AppLogger as legacyAppLogger } from '../util/Logger';

export interface HeadlessAction {
  actionType: number;
  print(): string | undefined;
  process(): void;
  serialize(): Uint8Array;
  unserialize(data: Uint8Array): void;
}

export interface HeadlessActionFactory {
  create(actionType: number): HeadlessAction;
}

export interface HeadlessActionQueue {
  dequeueAll(): HeadlessAction[];
  push(...actions: HeadlessAction[]): unknown;
}

export type HeadlessQueueData = Pick<ProductionQueueData, 'size' | 'status' | 'items'>;

export interface HeadlessGameObjectData {
  id: number;
  name: string;
  owner: string;
  rules: { name: string };
  type: number;
  tile: { rx: number; ry: number };
  hitPoints: number;
  maxHitPoints: number;
}

export interface HeadlessUnitData {
  attackState?: number;
  buildStatus?: number;
  isIdle?: boolean;
  stance?: number;
}

export interface HeadlessGameApi {
  getAllSuperWeaponData(): unknown[];
  getGameObjectData(unitId: number): HeadlessGameObjectData | undefined;
  getGeneralRules(): { baseUnit: Iterable<string> };
  getUnitData(unitId: number): HeadlessUnitData | undefined;
  getVisibleUnits(playerName: string, visibility: string): number[];
}

export interface HeadlessEventsApi {
  dispose(): void;
  subscribe(listener: (event: unknown) => void): void;
}

export interface HeadlessProductionApi {
  getQueueData(queueType: number): HeadlessQueueData;
}

export interface HeadlessLoggerLike {
  debug(message: string): void;
}

export interface ResourceConfig {
  src?: string;
}

export type ResourceTypeValue = number;

type GameFactoryContract = { create(...args: unknown[]): unknown };
type Constructor<T> = new (...args: unknown[]) => T;

const resourceConfigsValue: unknown = legacyResourceConfigs;
const resourceTypeValue: unknown = legacyResourceType;
const theaterSpecificResourcesValue: unknown = legacyTheaterSpecificResources;
const gameFactoryValue: unknown = legacyGameFactory;
const actionTypeValue: unknown = legacyActionType;
const actionFactoryValue: unknown = legacyActionFactory;
const actionFactoryRegValue: unknown = legacyActionFactoryReg;
const actionQueueValue: unknown = legacyActionQueue;
const actionsApiValue: unknown = legacyActionsApi;
const eventsApiValue: unknown = legacyEventsApi;
const gameApiValue: unknown = legacyGameApi;
const loggerApiValue: unknown = legacyLoggerApi;
const playerApiValue: unknown = legacyPlayerApi;
const productionApiValue: unknown = legacyProductionApi;
const botContextValue: unknown = legacyBotContext;
const tileSetsValue: unknown = legacyTileSets;
const appLoggerValue: unknown = legacyAppLogger;

export const resourceConfigs = resourceConfigsValue as ReadonlyMap<ResourceTypeValue, ResourceConfig>;
export const ResourceType = resourceTypeValue as {
  Anims: ResourceTypeValue;
  BuildGen: ResourceTypeValue;
  Vxl: ResourceTypeValue;
};
export const theaterSpecificResources = theaterSpecificResourcesValue as ReadonlyMap<number, ResourceTypeValue[]>;
export const GameFactory = gameFactoryValue as GameFactoryContract;
export const ActionType = actionTypeValue as { ObserveGame: number; ResignGame: number };
export const ActionFactory = actionFactoryValue as Constructor<HeadlessActionFactory>;
export const ActionFactoryReg = actionFactoryRegValue as Constructor<{ register(factory: HeadlessActionFactory, game: unknown, options: unknown): void }>;
export const ActionQueue = actionQueueValue as Constructor<HeadlessActionQueue>;
export const ActionsApi = actionsApiValue as Constructor<unknown>;
export const EventsApi = eventsApiValue as Constructor<HeadlessEventsApi>;
export const GameApi = gameApiValue as Constructor<HeadlessGameApi>;
export const LoggerApi = loggerApiValue as Constructor<unknown>;
export const PlayerApi = playerApiValue as Constructor<{ actions: unknown; production: unknown }>;
export const ProductionApi = productionApiValue as Constructor<HeadlessProductionApi>;
export const BotContext = botContextValue as Constructor<unknown>;
export const TileSets = tileSetsValue as Constructor<{ loadTileData(tileData: unknown, extension: string): void }>;
export const AppLogger = appLoggerValue as {
  WARN: unknown;
  get(name: string): HeadlessLoggerLike;
  setLevel(level: unknown): void;
  useDefaults(): void;
};
