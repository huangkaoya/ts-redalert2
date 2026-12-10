import * as __dep0 from '../../jsx/jsx';
import * as __dep1 from '../../jsx/HtmlView';
import * as __dep2 from './component/SoundOpts';
import * as __dep3 from '../../../LocalPrefs';
import { Mixer } from '../../../engine/sound/Mixer';
import type { MusicOptionsController } from './component/MusicJukeboxTypes';
import type { OptionsJsxRenderer, OptionsScreenController } from './OptionsScreenTypes';

let __export_SoundOptsScreen;
const jsx = __dep0.jsx as (component: unknown, props: unknown) => unknown;

class n {
  private controller!: OptionsScreenController;
  private initialSettings = '';
  readonly title: string;

  constructor(
    private readonly strings: StringLookup,
    private readonly jsxRenderer: OptionsJsxRenderer,
    private readonly mixer: InstanceType<typeof Mixer>,
    private readonly music: MusicOptionsController | undefined,
    private readonly localPrefs: InstanceType<typeof __dep3.LocalPrefs>,
  ) {
    this.title = this.strings.get('GUI:Sound');
  }
  setController(e: OptionsScreenController): void {
    this.controller = e;
  }
  onEnter(): void {
    this.initialSettings = this.mixer.serialize();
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
        component: __dep2.SoundOpts,
        props: {
          mixer: this.mixer,
          music: this.music,
          strings: this.strings,
        },
      }),
    );
    this.controller.setMainComponent(e);
  }
  async onLeave(): Promise<void> {
    let e = this.mixer.serialize();
    const changed = e !== this.initialSettings;
    if (changed) this.localPrefs.setItem(__dep3.StorageKey.Mixer, e);
    if (this.music) {
      e = this.music.serializeOptions();
      this.localPrefs.setItem(__dep3.StorageKey.MusicOpts, e);
    }
    await this.controller.hideSidebarButtons();
  }
}
__export_SoundOptsScreen = n;
export { __export_SoundOptsScreen as SoundOptsScreen };
