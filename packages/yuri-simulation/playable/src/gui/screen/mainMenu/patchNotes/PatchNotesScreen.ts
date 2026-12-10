import { jsx } from '../../../jsx/jsx';
import { HtmlViewComponent } from '../../../jsx/HtmlView';
import { Iframe } from '../component/Iframe';
import { MainMenuScreen } from '../MainMenuScreen';
import type {
  MainMenuJsxRenderer,
  MainMenuStrings,
} from '../MainMenuScreenTypes';

let __export_PatchNotesScreen: typeof n;
class n extends MainMenuScreen {
  strings: MainMenuStrings;
  jsxRenderer: MainMenuJsxRenderer;
  patchNotesUrl: string;
  title: string;

  constructor(e: MainMenuStrings, t: MainMenuJsxRenderer, i: string) {
    (super(),
      (this.strings = e),
      (this.jsxRenderer = t),
      (this.patchNotesUrl = i),
      (this.title = this.strings.get('TS:PatchNotes')));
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
          src: this.patchNotesUrl,
          className: 'patch-notes',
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
__export_PatchNotesScreen = n;
export { __export_PatchNotesScreen as PatchNotesScreen };
