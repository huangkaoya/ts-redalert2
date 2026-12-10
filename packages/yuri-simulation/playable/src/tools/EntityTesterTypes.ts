import { asTesterFacade } from './TesterBridge';

export interface EntityTesterColor {
  asHex(): number;
}

export interface EntityTesterRenderer {
  readonly width: number;
  readonly height: number;
  addScene(scene: unknown): void;
  destroy(): void;
  getCanvas(): HTMLCanvasElement;
  init(root: HTMLElement): void;
  initStats(root: HTMLElement): void;
}

export interface EntityTesterRules<Rule = unknown> {
  general: unknown;
  getMultiplayerColors(): Map<string, EntityTesterColor>;
  [name: string]: Rule | unknown | (() => Map<string, EntityTesterColor>);
}

export interface EntityTesterWorldScene {
  camera: unknown;
  cameraZoom: unknown;
  scene: {
    add(object: unknown): void;
    background: unknown;
  };
  dispose?(): void;
}

/** Shared WorldScene.factory surface used by Vehicle/Aircraft/Infantry/Building testers. */
export type EntityTesterWorldSceneFactory = (
  viewport: ScreenRect,
  freeCamera: unknown,
  shadowQuality: unknown,
) => EntityTesterWorldScene;

/** Cast WorldScene.factory across the tester facade without double-assertion escapes. */
export const asEntityTesterWorldSceneFactory = (
  factory: { (...args: never[]): unknown },
): EntityTesterWorldSceneFactory => asTesterFacade<EntityTesterWorldSceneFactory>(factory);

export interface EntityTesterSelectableRenderable {
  selectionModel: {
    setControlGroupNumber(value: number): void;
    setSelectionLevel(value: number): void;
  };
}

export const constructEntityTesterRuntime = <Result>(constructor: unknown, args: unknown[]): Result =>
  new (constructor as new (...values: unknown[]) => Result)(...args);
