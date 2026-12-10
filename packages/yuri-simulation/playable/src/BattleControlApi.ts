import type { KeyCommandTypeValue } from './gui/screen/game/worldInteraction/keyboard/KeyCommandType';

export interface BattlePanVector {
  x: number;
  y: number;
}

export interface BattleWorldInteraction {
  mapScrollHandler: { cancel(): void };
  customScrollHandler: { requestScroll(vector: BattlePanVector): void; cancel(): void };
  keyboardHandler: { executeCommand(command: KeyCommandTypeValue): void };
  applyKeyModifiers(modifiers: unknown): void;
  virtualTap?(x: number, y: number, doubleTap: boolean): boolean;
}

type ToggleListener = (enabled: boolean) => void;
type InteractionModeEnterListener = () => void;

const toggleListeners = new WeakMap<object, Set<ToggleListener>>();
const interactionModeEnterListeners = new WeakMap<object, Set<InteractionModeEnterListener>>();
const worldInteractions = new WeakMap<object, BattleWorldInteraction | undefined>();

let __export_BattleControlApi: typeof s;
class s {
  constructor() {
    (toggleListeners.set(this, new Set()), interactionModeEnterListeners.set(this, new Set()), worldInteractions.set(this, void 0));
  }
  _setWorldInteraction(e: BattleWorldInteraction): void {
    worldInteractions.set(this, e);
  }
  _hasWorldInteraction(interaction: object | undefined): boolean {
    return !!interaction && worldInteractions.get(this) === interaction;
  }
  _notifyToggle(e: boolean): void {
    for (var t of toggleListeners.get(this)!)
      try {
        t(e);
      } catch (e) {
        console.error(e);
      }
  }
  onToggle(e: ToggleListener): () => void {
    return (
      toggleListeners.get(this)!.add(e),
      () => {
        toggleListeners.get(this)!.delete(e);
      }
    );
  }
  _notifyInteractionModeEnter(): void {
    for (const listener of interactionModeEnterListeners.get(this)!) listener();
  }
  onInteractionModeEnter(listener: InteractionModeEnterListener): () => void {
    const listeners = interactionModeEnterListeners.get(this)!;
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }
  requestPan(e: number, t: number): void {
    var s = worldInteractions.get(this),
      i = new THREE.Vector2(e, t);
    (s?.mapScrollHandler.cancel(), s?.customScrollHandler.requestScroll(i));
  }
  cancelPan(): void {
    var e = worldInteractions.get(this);
    (e?.customScrollHandler.cancel(), e?.mapScrollHandler.cancel());
  }
  executeKeyCommand(e: KeyCommandTypeValue): void {
    worldInteractions.get(this)?.keyboardHandler.executeCommand(e);
  }
  applyKeyModifiers(e: unknown): void {
    worldInteractions.get(this)?.applyKeyModifiers(e);
  }
  virtualTap(e: number, t: number, i = !1): boolean {
    return !!worldInteractions.get(this)?.virtualTap?.(e, t, !!i);
  }
}
__export_BattleControlApi = s;
export { __export_BattleControlApi as BattleControlApi };
