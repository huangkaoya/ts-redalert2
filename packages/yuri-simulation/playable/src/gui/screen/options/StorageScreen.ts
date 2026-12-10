import * as __dep0 from '../../jsx/jsx';
import * as __dep1 from '../../jsx/HtmlView';
import * as __dep2 from './component/StorageExplorer';
import * as __dep3 from '../mainMenu/MainMenuScreen';
import { RealFileSystem } from '../../../data/vfs/RealFileSystem';
import type { MessageBoxApi } from '../../component/MessageBoxApi';
import type { OptionsJsxRenderer, OptionsScreenController } from './OptionsScreenTypes';

let __export_StorageScreen: typeof n;
const jsx = __dep0.jsx as (component: unknown, props: unknown) => unknown;

class n extends __dep3.MainMenuScreen<OptionsScreenController> {
  readonly title: string;

  constructor(
    private readonly strings: StringLookup,
    private readonly jsxRenderer: OptionsJsxRenderer,
    private readonly messageBoxApi: InstanceType<typeof MessageBoxApi>,
    private readonly rfs: RealFileSystem,
  ) {
    super();
    this.title = this.strings.get('GUI:Storage');
  }

  onEnter(state?: { startIn?: string }): void {
    this.controller!.setSidebarButtons([
      {
        label: this.strings.get('GUI:Back'),
        isBottom: true,
        onClick: () => {
          this.controller?.leaveCurrentScreen();
        },
      },
    ]);
    this.controller!.showSidebarButtons();
    const [component] = this.jsxRenderer.render(
      jsx(__dep1.HtmlView, {
        width: '100%',
        height: '100%',
        component: __dep2.StorageExplorer,
        props: {
          strings: this.strings,
          messageBoxApi: this.messageBoxApi,
          storageDirHandle: this.rfs.getRootDirectoryHandle()!,
          startIn: state?.startIn,
          onFileSystemChange: () => {
            this.controller?.setSidebarButtons([
              {
                label: this.strings.get('GUI:ExitAndReload'),
                isBottom: true,
                onClick: () => {
                  location.reload();
                },
              },
            ]);
          },
        },
      }),
    );
    this.controller!.setMainComponent(component);
  }

  async onLeave(): Promise<void> {
    await this.controller!.hideSidebarButtons();
  }
}

__export_StorageScreen = n;
export { __export_StorageScreen as StorageScreen };
