import * as __dep0 from '../../jsx/jsx';
import * as __dep1 from '../../jsx/HtmlView';
import * as __dep2 from './component/KeyOpts';
import type { KeyboardBindingStore } from '../game/worldInteraction/keyboard/KeyboardBindingTypes';
import type { KeyboardShortcut } from './component/getHumanReadableKey';
import type { KeyCommandTypeValue } from '../game/worldInteraction/keyboard/KeyCommandType';
import type { OptionsJsxRenderer, OptionsScreenController } from './OptionsScreenTypes';

let __export_KeyboardScreen;
const jsx = __dep0.jsx as (component: unknown, props: unknown) => unknown;

class a {
  private controller!: OptionsScreenController;
  private isDirty = false;
  readonly title: string;

  constructor(
    private readonly strings: StringLookup,
    private readonly jsxRenderer: OptionsJsxRenderer,
    private readonly keyBinds: KeyboardBindingStore,
  ) {
    this.title = this.strings.get('GUI:KeyboardOptions');
  }
  setController(e: OptionsScreenController): void {
    this.controller = e;
  }
  onEnter(): void {
    this.isDirty = false;
    this.controller.setSidebarButtons([
        {
          label: this.strings.get('GUI:Back'),
          isBottom: !0,
          onClick: () => {
            this.controller?.leaveCurrentScreen();
          },
        },
      ]);
    this.controller.showSidebarButtons();
    const [e] = this.jsxRenderer.render(
      jsx(__dep1.HtmlView, {
        width: '100%',
        height: '100%',
        component: __dep2.KeyOpts,
        props: {
          keyBinds: this.keyBinds,
          strings: this.strings,
          onHotKeyChange: (e: KeyCommandTypeValue, t: KeyboardShortcut | undefined) => {
            this.keyBinds.changeHotKey(e, t);
            this.isDirty = true;
          },
          onResetAll: async () => {
            try {
              await this.keyBinds.resetAndReload();
            } catch (e) {
              console.error(e);
            }
          },
        },
      }),
    );
    this.controller.setMainComponent(e);
  }
  async onLeave(): Promise<void> {
    if ((await this.controller.hideSidebarButtons(), this.isDirty)) {
      this.isDirty = false;
      try {
        await this.keyBinds.save();
      } catch (e) {
        console.error(e);
      }
    }
  }
}
__export_KeyboardScreen = a;
export { __export_KeyboardScreen as KeyboardScreen };
