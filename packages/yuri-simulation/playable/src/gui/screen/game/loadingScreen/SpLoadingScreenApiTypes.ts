import type { LoadingScreenMapPreviewGeometry } from './LoadingScreenMapPreview';
import type { PlayerRankType } from '../../../../network/ladder/PlayerRankType';
import type { PreparedLoadingScreenBackground } from './LoadingScreenResources';
import type { LoadingScreenCountry, LoadingScreenGameResConfig } from './LoadingScreenWrapper';

export interface SpLoadingScreenPlayer {
  aiDifficulty?: number;
  colorId: number;
  countryId: number;
  displayName?: string;
  isAi?: boolean;
  skirmishManualSlot?: number;
  name: string;
  rankType?: PlayerRankType;
  startPos?: number;
  teamId: number;
}

export interface SpLoadingScreenStrings {
  get(key: string, ...args: unknown[]): string;
}

export interface SpLoadingScreenInfo {
  color: string;
  country?: LoadingScreenCountry;
  loadPercent: number;
  name: string;
  rankType?: PlayerRankType;
  status: number;
  startPos?: number;
  team: number;
}

export interface SpLoadingScreenColor {
  asHexString(): string;
}

export interface SpLoadingScreenRules {
  getMultiplayerColors(): { values(): IterableIterator<SpLoadingScreenColor> };
  getMultiplayerCountries(): LoadingScreenCountry[];
}

export interface SpLoadingScreenGameResConfig extends LoadingScreenGameResConfig {}

export interface SpLoadingScreenElement {
  dispose(): void;
}

export interface SpLoadingScreenInstance {
  applyOptions(update: (options: { playerInfos: SpLoadingScreenInfo[]; resourcesDownloading?: boolean }) => void): void;
  updateViewport(viewport: unknown): void;
}

export interface SpLoadingScreenUiScene {
  add(element: SpLoadingScreenElement): void;
  menuViewport: unknown;
  remove(element: SpLoadingScreenElement): void;
}

export interface SpLoadingScreenRenderer {
  render(element: unknown): [SpLoadingScreenElement];
}

export interface SpLoadingScreenWrapper extends SpLoadingScreenInstance {}

export interface SpLoadingScreenJsx {
  (component: unknown, props: SpLoadingScreenProps): unknown;
}

export interface SpLoadingScreenProps {
  preparedBackground?: PreparedLoadingScreenBackground;
  gameResConfig: SpLoadingScreenGameResConfig;
  mapPreviewSrc?: string;
  mapPreviewGeometry?: LoadingScreenMapPreviewGeometry;
  mapName: string;
  playerInfos: SpLoadingScreenInfo[];
  playerName: string | undefined;
  ref(instance: SpLoadingScreenInstance): void;
  resourcesDownloading?: boolean;
  rules: SpLoadingScreenRules;
  strings: SpLoadingScreenStrings;
  viewport: unknown;
}
