import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import type { HtmlReactElement } from '../../../HtmlReactElement';
import { HtmlViewComponent } from '../../../jsx/HtmlView';
import { jsx } from '../../../jsx/jsx';
import { CampaignLoadingScreen, type CampaignLoadingScreenProps } from './CampaignLoadingScreen';

interface CampaignLoadingScreenScene {
  menuViewport: ScreenRect;
  add(element: unknown): void;
  remove(element: unknown): void;
}

interface CampaignLoadingScreenRenderer {
  render(element: unknown): Array<{ destroy(): void }>;
}

interface CampaignLoadingStrings extends StringLookup {}

export class CampaignLoadingScreenApi {
  private readonly disposables = new CompositeDisposable();
  private view: HtmlReactElement<CampaignLoadingScreenProps> | undefined;
  private progress = 3;
  private resourcesDownloading = false;
  private mapName = '';
  private readonly strings: CampaignLoadingStrings;
  private readonly uiScene: CampaignLoadingScreenScene;
  private readonly jsxRenderer: CampaignLoadingScreenRenderer;

  constructor(
    _rules: unknown,
    strings: unknown,
    uiScene: unknown,
    jsxRenderer: unknown,
    _gameResConfig: unknown,
  ) {
    this.strings = strings as CampaignLoadingStrings;
    this.uiScene = uiScene as CampaignLoadingScreenScene;
    this.jsxRenderer = jsxRenderer as CampaignLoadingScreenRenderer;
  }

  start(_players: unknown[], mapTitle: string, _playerName?: string, mapName?: string): void {
    this.mapName = mapName ?? mapTitle;
    this.progress = 3;
    const [element] = this.jsxRenderer.render(
      jsx(HtmlViewComponent, {
        width: '100%',
        height: '100%',
        innerRef: (view: HtmlReactElement<CampaignLoadingScreenProps>) => (this.view = view),
        component: CampaignLoadingScreen,
        props: {
          mapName: this.mapName,
          progress: this.progress,
          resourcesDownloading: this.resourcesDownloading,
          strings: this.strings,
          viewport: this.uiScene.menuViewport,
        },
      }),
    );
    this.uiScene.add(element);
    this.disposables.add(element, () => this.uiScene.remove(element));
  }

  onLoadProgress(progress: number): void {
    const next = Math.max(this.progress, Math.min(100, Math.floor(progress)));
    if (next === this.progress) return;
    this.progress = next;
    this.view?.applyOptions((options) => (options.progress = next));
  }

  onDownloadStateChange(downloading: boolean): void {
    if (this.resourcesDownloading === downloading) return;
    this.resourcesDownloading = downloading;
    this.view?.applyOptions(options => { options.resourcesDownloading = downloading; });
  }

  updateViewport(): void {
    this.view?.applyOptions((options) => (options.viewport = this.uiScene.menuViewport));
  }

  dispose(): void {
    this.disposables.dispose();
    this.view = undefined;
    this.resourcesDownloading = false;
  }
}
