import * as __dep0 from './KeyCommandType';
import * as __dep1 from './KeyCommand';
import type { KeyboardBindingStore } from './KeyboardBindingTypes';
import type { KeyCommandTypeValue } from './KeyCommandType';

let __export_KeyboardHandler;
type KeyboardCommand = (() => void) | { triggerMode: __dep1.TriggerMode; execute(isKeyUp: boolean): void };
type KeyboardInputEvent = Pick<KeyboardEvent, 'key' | 'keyCode' | 'repeat' | 'preventDefault' | 'stopPropagation' | 'altKey' | 'ctrlKey' | 'shiftKey' | 'metaKey'>;

class s {
    static anyModifierCommands: KeyCommandTypeValue[];
    private readonly commands: Map<KeyCommandTypeValue, KeyboardCommand>;
    private isPaused: boolean;

    constructor(
      private readonly keyBinds: KeyboardBindingStore,
      private readonly devMode: boolean,
    ) {
      this.commands = new Map();
      this.isPaused = false;
    }
    registerCommand(e: KeyCommandTypeValue, t: KeyboardCommand): void {
      if (this.commands.has(e)) throw new Error('Duplicate command ' + e);
      this.commands.set(e, t);
    }
    unregisterCommand(e: KeyCommandTypeValue): void {
      this.commands.delete(e);
    }
    executeCommand(e: KeyCommandTypeValue): void {
      let t = this.commands.get(e);
      t &&
        !this.isPaused &&
        ('function' == typeof t
          ? t()
          : t.triggerMode !== __dep1.TriggerMode.KeyDownUp
            ? t.execute(t.triggerMode === __dep1.TriggerMode.KeyUp)
            : (t.execute(!1), t.execute(!0)));
    }
    handleKeyDown(i: KeyboardInputEvent): void {
      if (
        ('Backspace' === i.key && (i.preventDefault(), i.stopPropagation()),
        !(i.repeat || (['F5', 'F12'].includes(i.key) && this.devMode)))
      ) {
        let t = this.keyBinds.getCommandType(i);
        if ((void 0 === t && (t = this.getNoModCmdType(i.keyCode)), void 0 !== t)) {
          (i.preventDefault(), i.stopPropagation());
          let e = this.commands.get(t);
          e &&
            !this.isPaused &&
            ('function' == typeof e ? e() : e.triggerMode !== __dep1.TriggerMode.KeyUp && e.execute(!1));
        }
      }
    }
    handleKeyUp(e: KeyboardInputEvent): void {
      if ('Alt' === e.key) (e.preventDefault(), e.stopPropagation());
      else if (!this.isPaused) {
        let t = this.keyBinds.getCommandType(e);
        if ((void 0 === t && (t = this.getNoModCmdType(e.keyCode)), void 0 !== t)) {
          let e = this.commands.get(t);
          !e ||
            'function' == typeof e ||
            (e.triggerMode !== __dep1.TriggerMode.KeyUp && e.triggerMode !== __dep1.TriggerMode.KeyDownUp) ||
            e.execute(!0);
        }
      }
    }
    getNoModCmdType(e: number): KeyCommandTypeValue | undefined {
      var t = this.keyBinds.getCommandType({
        keyCode: e,
        altKey: !1,
        ctrlKey: !1,
        shiftKey: !1,
        metaKey: !1,
      });
      if (t) {
        var i = this.commands.get(t);
        if (i && 'function' != typeof i && s.anyModifierCommands.includes(t)) return t;
      }
    }
    pause(): void {
      this.isPaused = !0;
    }
    unpause(): void {
      this.isPaused = !1;
    }
    dispose(): void {
      this.commands.clear();
    }
}
s.anyModifierCommands = [__dep0.KeyCommandType.PlanningMode] as KeyCommandTypeValue[];
__export_KeyboardHandler = s;
export { __export_KeyboardHandler as KeyboardHandler };
