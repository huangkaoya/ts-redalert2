import * as PaletteModule from '../../../../data/Palette';
import * as ShpFileModule from '../../../../data/ShpFile';
import { Engine } from '../../../../engine/Engine';
import * as ImageUtilsModule from '../../../../engine/gfx/ImageUtils';
import type { CountryLoadingScreenText } from '../../../../game/rules/CountryRules';
import { SideType } from '../../../../game/SideType';
import { OBS_COUNTRY_NAME, OBS_COUNTRY_UI_NAME } from '../../../../game/gameopts/constants';
import { HtmlContainer } from '../../../HtmlContainer';
import type { HtmlReactElement } from '../../../HtmlReactElement';
import { UiObject } from '../../../UiObject';
import { HtmlViewComponent } from '../../../jsx/HtmlView';
import type { JsxRenderable } from '../../../jsx/JsxTypes';
import { UiComponent } from '../../../jsx/UiComponent';
import { jsx } from '../../../jsx/jsx';
import * as LoadingScreenModule from './LoadingScreen';
import type { LoadingScreenMapPreviewGeometry } from './LoadingScreenMapPreview';
import type { PlayerRankType } from '../../../../network/ladder/PlayerRankType';
import { resolveLoadingScreenBackground, type PreparedLoadingScreenBackground } from './LoadingScreenResources';

export interface LoadingScreenCountry {
  name: string;
  side: SideType;
  uiName: string;
  loadingScreenText?: CountryLoadingScreenText;
}

export interface LoadingScreenPlayerInfo {
  color: string;
  country?: LoadingScreenCountry;
  loadPercent: number;
  name: string;
  rankType?: PlayerRankType;
  status: number;
  startPos?: number;
  team: number;
}

export interface LoadingScreenRules {
  colors: {
    get(name: string): { asHexString(): string } | undefined;
  };
  getMultiplayerCountries(): LoadingScreenCountry[];
}

export interface LoadingScreenGameResConfig {
  getCdnBaseUrl(): string;
  getCdnResourceUrl?(path: string): string;
  isCdn(): boolean;
}

export interface LoadingScreenWrapperProps {
  gameResConfig: LoadingScreenGameResConfig;
  mapPreviewSrc?: string;
  mapPreviewGeometry?: LoadingScreenMapPreviewGeometry;
  preparedBackground?: PreparedLoadingScreenBackground;
  mapName: string;
  playerInfos: LoadingScreenPlayerInfo[];
  playerName: string | undefined;
  resourcesDownloading?: boolean;
  rules: LoadingScreenRules;
  strings: StringLookup;
  viewport: ScreenRect;
}

export interface LoadingScreenHtmlProps {
  bgImageSrc: string | undefined;
  legacyFlagMask?: boolean;
  mapPreviewSrc?: string;
  mapPreviewGeometry?: LoadingScreenMapPreviewGeometry;
  color: string;
  countryName: string;
  countryUiNames: Map<string, string>;
  countryLoadingText?: CountryLoadingScreenText;
  useStockCountryText?: boolean;
  mapName: string;
  playerInfos: LoadingScreenPlayerInfo[];
  resourcesDownloading?: boolean;
  strings: StringLookup;
  viewport: ScreenRect;
}

interface LoadingScreenSprite {
  setPosition(x: number, y: number): void;
}

export class LoadingScreenWrapper extends UiComponent<LoadingScreenWrapperProps, UiObject> {
  declare countryName: string;
  declare color: string;
  declare bgHtmlImg: string | undefined;
  declare bgSpriteImg: string | InstanceType<typeof ShpFileModule.ShpFile> | undefined;
  declare bgSpritePal: string | InstanceType<typeof PaletteModule.Palette> | undefined;
  private declare htmlEl: HtmlReactElement<LoadingScreenHtmlProps> | undefined;
  private declare sprite: LoadingScreenSprite | undefined;

  createUiObject({ playerName, gameResConfig }: LoadingScreenWrapperProps): UiObject {
    const uiObject = new UiObject(new THREE.Object3D(), new HtmlContainer());
    const playerInfo = playerName ? this.props.playerInfos.find((entry) => entry.name === playerName) : undefined;
    const background = resolveLoadingScreenBackground(playerName, this.props.playerInfos);
    const countryName = background.countryName;
    this.countryName = countryName;

    let color = playerInfo?.color ?? '#fff';
    if (playerInfo?.country) {
      const loadingColorName = playerInfo.country.side === SideType.GDI ? 'AlliedLoad' : 'SovietLoad';
      color = this.props.rules.colors.get(loadingColorName)?.asHexString() ?? '#fff';
    }
    this.color = color;

    const backgroundShp = background.image;
    if (backgroundShp) {
      if (gameResConfig.isCdn()) {
        const loadingImagePath = 'ls/' + backgroundShp.replace('.shp', '.png');
        this.bgHtmlImg = gameResConfig.getCdnResourceUrl?.(loadingImagePath) ?? gameResConfig.getCdnBaseUrl() + loadingImagePath;
        if (Engine.vfs?.fileExists(backgroundShp)) {
          const paletteName = background.palette;
          if (paletteName && Engine.vfs.fileExists(paletteName)) {
            this.bgHtmlImg = ImageUtilsModule.ImageUtils.convertShpToCanvas(
              new ShpFileModule.ShpFile(Engine.vfs.openFile(backgroundShp)),
              new PaletteModule.Palette(Engine.vfs.openFile(paletteName)),
            ).toDataURL('image/png');
          }
        }
      } else {
        // Leased local sources remain owned by this screen and do not enter
        // Engine.images, whose eager cache would otherwise retain their raw views.
        const prepared = this.props.preparedBackground;
        this.bgSpriteImg = prepared ? new ShpFileModule.ShpFile(prepared.image) : backgroundShp;
        this.bgSpritePal = prepared ? new PaletteModule.Palette(prepared.palette) : background.palette;
      }
    } else {
      console.warn('Missing loading image for country ' + countryName);
    }
    return uiObject;
  }

  defineChildren(): JsxRenderable {
    const countries = this.props.rules.getMultiplayerCountries();
    const viewport = this.props.viewport;
    const countryUiNames: Array<[string, string]> = [
      [OBS_COUNTRY_NAME, OBS_COUNTRY_UI_NAME],
      ...countries.map((country): [string, string] => [country.name, country.uiName]),
    ];
    return jsx(
      'fragment',
      null,
      this.props.gameResConfig.isCdn()
        ? []
        : jsx('sprite', {
            image: this.bgSpriteImg,
            palette: this.bgSpritePal,
            x: viewport.x,
            y: viewport.y,
            ref: (sprite: unknown) => (this.sprite = sprite as LoadingScreenSprite),
          }),
      jsx(HtmlViewComponent, {
        innerRef: (element: unknown) => (this.htmlEl = element as HtmlReactElement<LoadingScreenHtmlProps>),
        component: LoadingScreenModule.LoadingScreen,
        props: {
          viewport: this.props.viewport,
          countryUiNames: new Map(countryUiNames),
          countryLoadingText: countries.find(country => country.name === this.countryName)?.loadingScreenText,
          useStockCountryText: Boolean(Engine.getActiveMod()),
          strings: this.props.strings,
          countryName: this.countryName,
          mapName: this.props.mapName,
          color: this.color,
          playerInfos: this.props.playerInfos,
          resourcesDownloading: this.props.resourcesDownloading,
          bgImageSrc: this.bgHtmlImg,
          mapPreviewSrc: this.props.mapPreviewSrc,
          mapPreviewGeometry: this.props.mapPreviewGeometry,
        },
      }),
    );
  }

  onDispose(): void {
    // A retained component/ref must not keep the leased local source's typed
    // views alive after its owning screen has released the archive lease.
    this.props.preparedBackground = undefined;
    this.props.mapPreviewSrc = undefined;
    this.props.mapPreviewGeometry = undefined;
    this.bgHtmlImg = undefined;
    this.bgSpriteImg = undefined;
    this.bgSpritePal = undefined;
    this.sprite = undefined;
    this.htmlEl = undefined;
  }

  updateViewport(viewport: ScreenRect): void {
    this.htmlEl?.applyOptions((options) => (options.viewport = viewport));
    this.sprite?.setPosition(viewport.x, viewport.y);
  }

  applyOptions(update: (options: LoadingScreenHtmlProps) => void): void {
    this.htmlEl?.applyOptions(update);
  }
}
