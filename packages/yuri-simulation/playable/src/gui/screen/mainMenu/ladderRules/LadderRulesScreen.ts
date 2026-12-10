import { jsx } from '../../../jsx/jsx';
import { HtmlViewComponent } from '../../../jsx/HtmlView';
import { MainMenuScreen } from '../MainMenuScreen';
import { Iframe } from '../component/Iframe';
import type {
  MainMenuJsxRenderer,
  MainMenuStrings,
} from '../MainMenuScreenTypes';

let __export_LadderRulesScreen: typeof n;
class n extends MainMenuScreen {
  strings: MainMenuStrings;
  jsxRenderer: MainMenuJsxRenderer;
  rulesUrl: string;
  title: string;

  constructor(e: MainMenuStrings, t: MainMenuJsxRenderer, i: string) {
    (super(), (this.strings = e), (this.jsxRenderer = t), (this.rulesUrl = i), (this.title = this.strings.get('GUI:Rules')));
  }
  onEnter(): void {
    (this.controller!.setSidebarButtons([
      {
        label: this.strings.get('GUI:Back'),
        isBottom: !0,
        onClick: () => {
          this.controller?.leaveCurrentScreen();
        },
      },
    ]),
      this.controller!.showSidebarButtons(),
      this.controller!.toggleMainVideo(!1));
    var [e] = this.jsxRenderer.render(
      jsx(HtmlViewComponent, {
        width: '100%',
        height: '100%',
        component: Iframe,
        props: {
          src: this.rulesUrl,
          className: 'ladder-rules',
        },
      }),
    );
    this.controller!.setMainComponent(e);
  }
  async onLeave(): Promise<void> {
    await this.controller!.hideSidebarButtons();
  }
  async onStack(): Promise<void> {
    await this.onLeave();
  }
  onUnstack(): void {
    this.onEnter();
  }
}
__export_LadderRulesScreen = n;
export { __export_LadderRulesScreen as LadderRulesScreen };
