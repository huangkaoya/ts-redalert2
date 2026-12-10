import type { UiObjectChild } from "./UiObject";

export type GuiSceneObject = UiObjectChild & { destroy(): void };

export interface GuiScene {
  viewport: ScreenRect;
  add(object: GuiSceneObject): void;
  remove(object: GuiSceneObject): void;
}

export interface GuiJsxRenderer {
  render(element: unknown): GuiSceneObject[];
}
