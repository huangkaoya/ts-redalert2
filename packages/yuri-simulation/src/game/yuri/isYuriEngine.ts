import { Engine } from '../../engine/Engine';
import { EngineType } from '../../engine/EngineType';

/** True when the active retail engine mode is Yuri's Revenge. */
export function isYuriEngine(): boolean {
  return Engine.getActiveEngine() === EngineType.YurisRevenge;
}
