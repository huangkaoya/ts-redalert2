import type { LightingFxLike } from './LightingFx';

export interface LightingFrameEvent {
  subscribe(listener: (time: number) => void): void;
  unsubscribe(listener: (time: number) => void): void;
}

export interface LightingRenderer {
  onFrame: LightingFrameEvent;
}

export interface AmbientLightingController<Lighting> {
  getBaseAmbient(): Lighting;
  applyAmbientOverride(lighting: Lighting | undefined): void;
}

export interface GameSpeedValue {
  value: number;
}

let __export_LightingDirector: typeof i;
class i<Lighting extends { copy(lighting: Lighting): unknown }, Effect extends LightingFxLike<Lighting>> {
  lighting: AmbientLightingController<Lighting>;
  renderer: LightingRenderer;
  gameSpeed: GameSpeedValue;
  effects: Effect[];
  onFrame: (time: number) => void;

  constructor(e: AmbientLightingController<Lighting>, t: LightingRenderer, i: GameSpeedValue) {
    ((this.lighting = e),
      (this.renderer = t),
      (this.gameSpeed = i),
      (this.effects = []),
      (this.onFrame = (s) => {
        if (this.effects.length) {
          let r = !1;
          (this.effects.slice().forEach((e, t) => {
            e.isRunning || ((e.isRunning = !0), (e.startTime = s), e.mapLighting.copy(this.lighting.getBaseAmbient()));
            var i = e.update(s, this.gameSpeed.value);
            (i.done && (this.effects.splice(this.effects.indexOf(e), 1), t || (r = !0)),
              t || (i.updated && this.lighting.applyAmbientOverride(e.mapLighting)));
          }),
            this.effects.length
              ? r && this.lighting.applyAmbientOverride(this.effects[0].mapLighting)
              : this.lighting.applyAmbientOverride(void 0));
        }
      }));
  }
  init(): void {
    this.renderer.onFrame.subscribe(this.onFrame);
  }
  addEffect(e: Effect): void {
    (this.effects.push(e), this.effects.sort((e, t) => t.priority - e.priority));
  }
  dispose(): void {
    this.renderer.onFrame.unsubscribe(this.onFrame);
  }
}
__export_LightingDirector = i;
export { __export_LightingDirector as LightingDirector };
