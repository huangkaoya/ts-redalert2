import { Engine } from '../../../../engine/Engine';
import { jsx } from '../../../jsx/jsx';
import { HtmlViewComponent } from '../../../jsx/HtmlView';
import { MainMenuScreen } from '../MainMenuScreen';
import { Credits } from './Credits';
import type {
  MainMenuJsxRenderer,
  MainMenuStrings,
} from '../MainMenuScreenTypes';

let __export_CreditsScreen: typeof o;
class o extends MainMenuScreen {
  strings: MainMenuStrings;
  jsxRenderer: MainMenuJsxRenderer;
  title: string;
  private generation = 0;

  constructor(e: MainMenuStrings, t: MainMenuJsxRenderer) {
    super();
    this.strings = e;
    this.jsxRenderer = t;
    this.title = this.strings.get('GUI:Credits');
  }
  async onEnter(): Promise<void> {
    const generation = ++this.generation;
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
    const vfs = Engine.vfs;
    let e: string;
    let t: string;
    if (vfs && (vfs.isFileAsync('creditscd.txt') || vfs.isFileAsync('credits.txt'))) {
      const lease = await vfs.ensureFiles(['creditscd.txt', 'credits.txt']);
      try {
        if (generation !== this.generation) return;
        const custom = lease.files.get('creditscd.txt');
        const original = lease.files.get('credits.txt');
        if (!custom || !original) throw new Error('Credits resource lease is incomplete');
        e = custom.readAsString('utf-8');
        t = original.readAsString();
      } finally { lease.release(); }
    } else {
      e = vfs?.openFile('creditscd.txt').readAsString('utf-8') ?? '';
      t = vfs?.openFile('credits.txt').readAsString() ?? '';
    }
    if (generation !== this.generation) return;
    const i = t.replace(/\s+\{CRD:CREDITS\}\s+/, e),
      [r] = this.jsxRenderer.render(
        jsx(HtmlViewComponent, {
          width: '100%',
          height: '100%',
          component: Credits,
          props: {
            contentTpl: i,
            strings: this.strings,
          },
        }),
      );
    this.controller!.setMainComponent(r);
  }
  async onLeave(): Promise<void> {
    ++this.generation;
    await this.controller!.hideSidebarButtons();
  }
  async onStack(): Promise<void> {
    await this.onLeave();
  }
  async onUnstack(): Promise<void> {
    await this.onEnter();
  }
}
__export_CreditsScreen = o;
export { __export_CreditsScreen as CreditsScreen };
