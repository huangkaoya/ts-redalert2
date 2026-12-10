import { MapLighting } from '../../data/map/MapLighting';
import { GameSpeed } from '../GameSpeed';
import { EventDispatcher, type EventLike } from '../../util/event';
import { NotifyTick } from './interface/NotifyTick';

interface AmbientChangeRules {
  ambientChangeRate: number | undefined;
  ambientChangeStep: number | undefined;
}

let __export_MapLightingTrait: typeof i;
class i {
  mapLighting: MapLighting;
  _onChange: EventDispatcher<MapLighting, i>;
  ambientChangeRate: number | undefined;
  ambientChangeStep: number | undefined;
  targetAmbient: number | undefined;
  targetRed: number | undefined;
  targetGreen: number | undefined;
  targetBlue: number | undefined;
  ambientUpdateTicks: number | undefined;

  get onChange(): EventLike<MapLighting, i> {
    return this._onChange.asEvent();
  }

  constructor(rules: AmbientChangeRules, mapLighting: MapLighting | undefined) {
    ((this.mapLighting = new MapLighting()),
      (this._onChange = new EventDispatcher()),
      (this.ambientChangeRate = rules.ambientChangeRate),
      (this.ambientChangeStep = rules.ambientChangeStep),
      mapLighting && this.mapLighting.copy(mapLighting));
  }

  setAmbientChangeRate(ambientChangeRate: number | undefined): void {
    this.ambientChangeRate = ambientChangeRate;
  }

  setAmbientChangeStep(ambientChangeStep: number | undefined): void {
    this.ambientChangeStep = ambientChangeStep;
  }

  setTargetAmbientIntensity(targetAmbient: number): void {
    this.targetAmbient = targetAmbient;
  }

  setTargetRed(targetRed: number): void {
    this.targetRed = targetRed;
  }

  setTargetGreen(targetGreen: number): void {
    this.targetGreen = targetGreen;
  }

  setTargetBlue(targetBlue: number): void {
    this.targetBlue = targetBlue;
  }

  getAmbient(): MapLighting {
    return this.mapLighting;
  }

  setLighting(lighting: MapLighting): void {
    this.mapLighting.copy(lighting);
    this._onChange.dispatch(this, this.mapLighting);
  }

  [NotifyTick.onTick](): void {
    if (
      this.targetAmbient === undefined &&
      this.targetRed === undefined &&
      this.targetGreen === undefined &&
      this.targetBlue === undefined
    ) return;
    this.ambientUpdateTicks ??
      (this.ambientUpdateTicks = Math.floor(60 * GameSpeed.BASE_TICKS_PER_SECOND * this.ambientChangeRate!));
    if (this.ambientUpdateTicks > 0) {
      this.ambientUpdateTicks--;
      return;
    }
    this.ambientUpdateTicks = undefined;
    const ambientChanged = this.stepChannel('ambient', 'targetAmbient');
    const redChanged = this.stepChannel('red', 'targetRed');
    const greenChanged = this.stepChannel('green', 'targetGreen');
    const blueChanged = this.stepChannel('blue', 'targetBlue');
    if (ambientChanged || redChanged || greenChanged || blueChanged) {
      this._onChange.dispatch(this, this.mapLighting);
    }
  }

  private stepChannel(
    channel: 'ambient' | 'red' | 'green' | 'blue',
    targetKey: 'targetAmbient' | 'targetRed' | 'targetGreen' | 'targetBlue',
  ): boolean {
    const target = this[targetKey];
    if (target === undefined) return false;
    const difference = target - this.mapLighting[channel];
    if (!difference) {
      this[targetKey] = undefined;
      return false;
    }
    this.mapLighting[channel] += Math.sign(difference) * Math.min(this.ambientChangeStep!, Math.abs(difference));
    if (this.mapLighting[channel] === target) this[targetKey] = undefined;
    return true;
  }
}
__export_MapLightingTrait = i;
export { __export_MapLightingTrait as MapLightingTrait };
