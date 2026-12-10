import { Task } from '@puzzl/core/lib/async/Task';
import { CancellationToken, CancellationTokenSource, OperationCanceledError } from '@puzzl/core/lib/async/cancellation';
import { GameModeType } from '../../../../game/ini/GameModeType';
import { LocalPrefs, StorageKey } from '../../../../LocalPrefs';
import { MapFile } from '../../../../data/MapFile';
import { VirtualFile } from '../../../../data/vfs/VirtualFile';
import { MapSupport } from '../../../../engine/MapSupport';
import { buildMapAttachment, describeMapFile, describeMapSource, reportMapIncident } from '../../../../engine/MapIncident';
import { IOError } from '../../../../data/vfs/IOError';
import { StorageQuotaError } from '../../../../data/vfs/StorageQuotaError';
import { FileNotFoundError } from '../../../../data/vfs/FileNotFoundError';
import { Engine } from '../../../../engine/Engine';
import { FileSystemUtil } from '../../../../engine/gameRes/FileSystemUtil';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import { DownloadError } from '../../../../engine/ResourceLoader';
import { MapManifest } from '../../../../engine/MapManifest';
import { pickOfficialMapRedirect, userMapSupportMessage } from '../../../../data/OfficialMapRedirect';
import { getSafeMapTitle } from '../../../../util/contentSafety';
import type { MapGameMode } from '../../../../engine/MapManifest';
import { NameNotAllowedError } from '../../../../data/vfs/NameNotAllowedError';
import { HtmlViewComponent } from '../../../jsx/HtmlView';
import { jsx } from '../../../jsx/jsx';
import type { HtmlReactElement } from '../../../HtmlReactElement';
import { MainMenuScreen } from '../MainMenuScreen';
import type { MainMenuJsxRenderer, MainMenuScreenController, MainMenuStrings } from '../MainMenuScreenTypes';
import { MapPreviewRenderer } from '../lobby/MapPreviewRenderer';
import { LobbyType } from '../lobby/component/viewmodel/lobby';
import { MapSel, SortType } from './component/MapSel';
import type { MapSelGameMode, MapSelMap, MapSelProps } from './component/MapSel';

interface MapSelGameModeEntry extends MapSelGameMode, MapGameMode {
  type: GameModeType;
}

type MapSelManifest = Omit<InstanceType<typeof MapManifest>, 'gameModes'> & {
  gameModes: MapSelGameModeEntry[];
};

interface MapSelMapList {
  add(manifest: InstanceType<typeof MapManifest>): void;
  getAll(): MapSelManifest[];
  getByName(name: string): MapSelManifest | undefined;
}

interface MapSelGameModes {
  getAll(): MapSelGameModeEntry[];
}

interface MapSelMapFileLoader {
  load(name: string, cancelToken?: CancellationToken): Promise<VirtualFile>;
}

interface MapSelMapDirectory {
  writeFile(file: VirtualFile): Promise<void>;
}

interface MapSelErrorHandler {
  handle(error: unknown, message: string, onClose: () => void): void;
}

interface MapSelMessageBoxApi {
  alert(message: string, buttonLabel: string): Promise<void>;
  confirm(message: string, confirmLabel: string, cancelLabel: string): Promise<boolean>;
  destroy(): void;
}

interface MapSelSentry {
  captureException(error: unknown, context?: unknown): void;
}

export interface MapSelScreenParams {
  gameOpts: {
    gameMode: number;
    mapName: string;
  };
  lobbyType: LobbyType;
  initialMapLoaded?: boolean;
  usedSlots(): number;
}

export interface MapSelScreenResult {
  changedMapFile: VirtualFile | undefined;
  gameMode: MapSelGameModeEntry | undefined;
  mapName: string | undefined;
  redirectedFromTitle?: string;
  redirectedToTitle?: string;
}

function getErrorDetails(error: unknown): { message?: unknown; name?: unknown } {
  return typeof error === 'object' && error !== null ? (error as { message?: unknown; name?: unknown }) : {};
}

export class MapSelScreen extends MainMenuScreen<MainMenuScreenController> {
  title: string;
  private readonly disposables = new CompositeDisposable();
  private availableGameModes: MapSelGameModeEntry[] | undefined;
  private allMaps: Array<MapSelMap & { gameModes: MapSelGameModeEntry[] }> | undefined;
  private changedMapFile: VirtualFile | undefined;
  private computeUsedSlots: (() => number) | undefined;
  private form: HtmlReactElement<MapSelProps> | undefined;
  private lobbyType: LobbyType | undefined;
  private mapFileUpdateTask: Task<void> | undefined;
  private selectedGameMode: MapSelGameModeEntry | undefined;
  private selectedMapName: string | undefined;
  private loadedMapName: string | undefined;
  private selectionGeneration = 0;
  private selectionRevision = 0;
  private submitCancellation: CancellationTokenSource | undefined;

  constructor(
    private readonly strings: MainMenuStrings,
    private readonly jsxRenderer: MainMenuJsxRenderer,
    private readonly mapFileLoader: MapSelMapFileLoader,
    private readonly errorHandler: MapSelErrorHandler,
    private readonly messageBoxApi: MapSelMessageBoxApi,
    private readonly localPrefs: InstanceType<typeof LocalPrefs>,
    private readonly mapList: MapSelMapList,
    private readonly gameModes: MapSelGameModes,
    private readonly mapDir: MapSelMapDirectory | undefined,
    private readonly sentry: MapSelSentry | undefined,
  ) {
    super();
    this.title = this.strings.get('GUI:ChooseMap');
  }

  private readonly handleSelectMap = (mapName: string, submit: boolean): void => {
    if (!this.form) return;
    const changed = this.selectedMapName !== mapName;
    this.selectedMapName = mapName;
    this.refreshMapInfo();
    if (changed) {
      this.updateMapDeferred({ updatePreview: !submit });
      this.initSidebar();
    }
    this.form!.applyOptions((options) => {
      options.selectedMapName = mapName;
    });
    if (submit) void this.handleSubmit();
  };

  private readonly handleSelectGameMode = (gameMode: MapSelGameModeEntry): void => {
    if (!this.form) return;
    this.selectionRevision++;
    this.selectedGameMode = gameMode;
    const maps = this.computeAvailableMaps();
    if (!maps.find((map) => map.mapName === this.selectedMapName)) this.handleSelectMap(maps[0]!.mapName, false);
    this.refreshMapInfo();
    this.form!.applyOptions((options) => {
      options.selectedGameMode = gameMode;
      options.maps = maps;
    });
  };

  private readonly handleSelectSort = (sortType: SortType): void => {
    this.localPrefs.setItem(StorageKey.LastSortMap, sortType);
  };

  onEnter({ gameOpts, usedSlots, lobbyType, initialMapLoaded = true }: MapSelScreenParams): void {
    this.selectionGeneration++;
    this.changedMapFile = undefined;
    this.loadedMapName = initialMapLoaded ? gameOpts.mapName : undefined;
    this.updateMapsAndModes();
    this.selectedGameMode = this.availableGameModes!.find((gameMode) => gameMode.id === gameOpts.gameMode);
    this.selectedMapName = gameOpts.mapName;
    this.lobbyType = lobbyType;
    this.computeUsedSlots = usedSlots;
    this.initSidebar();
    this.initForm();
  }

  private updateMapsAndModes(): void {
    const allGameModes = this.gameModes
      .getAll()
      .filter((gameMode) => this.mapList.getAll().find((map) => map.gameModes.some((mapMode) => mapMode.id === gameMode.id)));
    this.allMaps = this.mapList.getAll().map((map) => ({
      mapName: map.fileName,
      mapTitle: getSafeMapTitle(map.getFullMapTitle(this.strings), map.official),
      maxSlots: map.maxSlots,
      gameModes: map.gameModes,
    }));
    this.availableGameModes = allGameModes.filter((gameMode) => gameMode.type !== GameModeType.Cooperative).sort((first, second) => first.id - second.id);
  }

  private initForm(): void {
    const [view] = this.jsxRenderer.render(
      jsx(HtmlViewComponent, {
        innerRef: (form: HtmlReactElement<MapSelProps>) => (this.form = form),
        component: MapSel,
        props: {
          strings: this.strings,
          maps: this.computeAvailableMaps(),
          gameModes: this.availableGameModes!,
          selectedMapName: this.selectedMapName,
          selectedGameMode: this.selectedGameMode,
          initialSortType: this.readInitialSort(),
          onSelectMap: this.handleSelectMap,
          onSelectGameMode: this.handleSelectGameMode,
          onSelectSort: this.handleSelectSort,
        } satisfies MapSelProps,
      }),
    );
    this.controller!.setMainComponent(view);
  }

  private readInitialSort(): SortType {
    let value = this.localPrefs.getItem(StorageKey.LastSortMap);
    if (!value || !Object.values(SortType).includes(value as SortType)) value = SortType.None;
    return value as SortType;
  }

  private initSidebar(): void {
    this.controller!.setSidebarButtons(
      [
        {
          label: this.strings.get('GUI:UseMap'),
          tooltip: this.strings.get('STT:ScenarioButtonUseMap'),
          onClick: () => {
            void this.handleSubmit();
          },
        },
        ...(this.mapDir
          ? [
              {
                label: this.strings.get('TS:ImportMap'),
                tooltip: this.strings.get('STT:ImportMap'),
                onClick: async () => {
                  const cancellation = new CancellationTokenSource();
                  const cancel = (): void => cancellation.cancel();
                  this.disposables.add(cancel);
                  try {
                    await this.importMap(cancellation.token);
                  } catch (error) {
                    if (!(error instanceof OperationCanceledError)) this.handleMapImportError(error);
                  } finally {
                    this.disposables.remove(cancel);
                  }
                },
              },
            ]
          : []),
        {
          label: this.strings.get('GUI:Cancel'),
          tooltip: this.strings.get('STT:ScenarioButtonCancel'),
          isBottom: true,
          onClick: () => {
            void this.controller?.popScreen();
          },
        },
      ],
      true,
    );
    this.refreshMapInfo();
    this.controller!.showSidebarButtons();
  }

  private async importMap(cancellation: CancellationToken): Promise<void> {
    const engine = Engine;
    const supportedTypes = engine.supportedMapTypes.get(engine.getActiveEngine());
    if (!supportedTypes) throw new Error(`No supported map types found for engine type "${engine.getActiveEngine()}"`);
    let file: File;
    try {
      const picked = await FileSystemUtil.pickOpenFile({
        description: 'RA2 Map',
        extensions: supportedTypes,
      });
      if (!picked) return;
      file = picked;
    } catch (error) {
      const { name } = getErrorDetails(error);
      if (name === 'AbortError') return;
      if (error instanceof DOMException) throw new IOError(`File could not be read (${error.name})`, { cause: error });
      throw error;
    }
    if (!supportedTypes.some((type) => file.name.toLowerCase().endsWith('.' + type))) {
      reportMapIncident({
        reason: 'import-unsupported-type',
        details: {
          ...describeMapSource({ engine: engine.getActiveEngine(), fileSize: file.size, mapName: file.name }),
          supportedTypes: supportedTypes.join(','),
        },
      });
      await this.messageBoxApi.alert(this.strings.get('TS:ImportMapUnsupportedType', supportedTypes.map((type) => '*.' + type).join(', ')), this.strings.get('GUI:Ok'));
      return;
    }
    if (this.mapList.getByName(file.name)) {
      await this.messageBoxApi.alert(this.strings.get('TS:ImportMapDuplicateError', file.name), this.strings.get('GUI:Ok'));
      return;
    }
    const virtualFile = await VirtualFile.fromRealFile(file);
    const mapSource = describeMapSource({
      engine: engine.getActiveEngine(),
      fileSize: file.size,
      mapName: virtualFile.filename,
      mod: engine.getActiveMod(),
    });
    let map: MapFile;
    let manifest: MapSelManifest;
    try {
      map = new MapFile(virtualFile);
      const rejection = MapSupport.checkDetailed(map, this.strings);
      if (rejection) {
        reportMapIncident({
          reason: rejection.code,
          details: { ...mapSource, ...describeMapFile(map), detail: rejection.detail, stage: 'import' },
        });
        await this.messageBoxApi.alert(
          userMapSupportMessage(virtualFile.filename, engine.getActiveMod(), rejection.message),
          this.strings.get('GUI:Ok'),
        );
        return;
      }
      manifest = new MapManifest().fromMapFile(virtualFile, this.gameModes.getAll()) as MapSelManifest;
    } catch (error) {
      reportMapIncident({
        reason: 'parse-failed',
        details: { ...mapSource, stage: 'import' },
        error,
        attachment: buildMapAttachment(virtualFile.filename, () => virtualFile.getBytes()),
      });
      console.error(error);
      await this.messageBoxApi.alert(this.strings.get('TXT_MAP_ERROR'), this.strings.get('GUI:Ok'));
      return;
    }
    if (map.unknownActionTypes.size || map.unknownEventTypes.size) {
      const accepted = await this.messageBoxApi.confirm(this.strings.get('TS:MapUnsupportedTriggers'), this.strings.get('GUI:Continue'), this.strings.get('GUI:Cancel'));
      if (!accepted) return;
    }
    const mapModes = manifest.gameModes;
    if (!mapModes.length) {
      reportMapIncident({
        reason: 'no-game-mode',
        details: {
          ...mapSource,
          ...describeMapFile(map),
          clientGameModes: this.gameModes.getAll().map((mode) => mode.id).join(','),
          stage: 'import',
        },
      });
      await this.messageBoxApi.alert(this.strings.get('TS:MapUnsupportedGameMode'), this.strings.get('GUI:Ok'));
      return;
    }
    await this.mapDir!.writeFile(virtualFile);
    this.mapList.add(manifest);
    cancellation.throwIfCancelled();
    this.updateMapsAndModes();
    this.form!.applyOptions((options) => {
      options.gameModes = this.availableGameModes!;
      options.maps = this.computeAvailableMaps();
    });
    if (!mapModes.some((mode) => this.selectedGameMode!.id === mode.id)) this.handleSelectGameMode(mapModes[0]!);
    this.handleSelectMap(virtualFile.filename, false);
  }

  private handleMapImportError(error: unknown): void {
    const details = getErrorDetails(error);
    let message = this.strings.get('TS:ImportMapError');
    if (details.name === 'QuotaExceededError' || error instanceof StorageQuotaError) {
      message += '\n\n' + this.strings.get('ts:storage_quota_exceeded');
    } else if (error instanceof NameNotAllowedError) {
      message += '\n\n' + this.strings.get('TS:FileNameError');
    } else if (!(error instanceof IOError) && !(error instanceof FileNotFoundError)) {
      this.sentry?.captureException(new Error('Map import failed ' + (details.message ?? details.name), { cause: error }));
    }
    this.errorHandler.handle(error, message, () => {});
  }

  private async handleSubmit(): Promise<void> {
    if (!this.form || this.submitCancellation) return;
    const cancellation = this.submitCancellation = new CancellationTokenSource();
    const cancel = (): void => cancellation.cancel();
    this.disposables.add(cancel);
    try {
      await this.submitMap(cancellation.token);
    } catch (error) {
      if (!(error instanceof OperationCanceledError)) throw error;
    } finally {
      this.disposables.remove(cancel);
      if (this.submitCancellation === cancellation) this.submitCancellation = undefined;
    }
  }

  private async submitMap(cancellation: CancellationToken): Promise<void> {
    const generation = this.selectionGeneration;
    const selectedMapName = this.selectedMapName;
    const selectedGameMode = this.selectedGameMode;
    let hidden = false;
    const restore = (): void => {
      if (generation === this.selectionGeneration && hidden) {
        this.form?.show();
        this.controller?.showSidebarButtons();
      }
    };
    if (!this.mapFileUpdateTask && this.loadedMapName !== selectedMapName) {
      this.updateMapDeferred({ updatePreview: false });
    }
    const revision = this.selectionRevision;
    if (this.mapFileUpdateTask) {
      this.form!.hide();
      this.controller?.hideSidebarButtons();
      hidden = true;
      try {
        await this.mapFileUpdateTask.wait();
      } catch (error) {
        restore();
        if (error instanceof OperationCanceledError) throw error;
        return;
      }
    }
    cancellation.throwIfCancelled();
    if (generation !== this.selectionGeneration || revision !== this.selectionRevision || selectedMapName !== this.selectedMapName || selectedGameMode !== this.selectedGameMode || this.loadedMapName !== selectedMapName) {
      restore();
      return;
    }
    if (this.changedMapFile) {
      const submitSource = describeMapSource({
        engine: Engine.getActiveEngine(),
        mapName: this.changedMapFile.filename,
        mod: Engine.getActiveMod(),
      });
      try {
        const submittedMap = new MapFile(this.changedMapFile);
        const rejection = MapSupport.checkDetailed(submittedMap, this.strings);
        if (rejection) {
          reportMapIncident({
            reason: rejection.code,
            details: { ...submitSource, ...describeMapFile(submittedMap), detail: rejection.detail, stage: 'submit' },
          });
          await this.messageBoxApi.alert(
            userMapSupportMessage(this.changedMapFile.filename, Engine.getActiveMod(), rejection.message),
            this.strings.get('GUI:Ok'),
          );
          restore();
          return;
        }
      } catch (error) {
        reportMapIncident({
          reason: 'parse-failed',
          details: { ...submitSource, stage: 'submit' },
          error,
          attachment: buildMapAttachment(this.changedMapFile.filename, () => this.changedMapFile!.getBytes()),
        });
        console.error(error);
        await this.messageBoxApi.alert(this.strings.get('TXT_MAP_ERROR'), this.strings.get('GUI:Ok'));
        restore();
        return;
      }
    }
    const selected = this.mapList.getByName(this.selectedMapName!);
    let redirectedFromTitle: string | undefined;
    let redirectedToTitle: string | undefined;
    if (selected && this.lobbyType !== LobbyType.Singleplayer) {
      const officialFileName = await pickOfficialMapRedirect(
        selected.getFullMapTitle(this.strings),
        selected.official,
        Engine.getActiveMod(),
        (name) => this.mapList.getByName(name),
        this.selectedGameMode?.id,
      );
      cancellation.throwIfCancelled();
      if (generation !== this.selectionGeneration || revision !== this.selectionRevision) return;
      if (officialFileName && officialFileName !== this.selectedMapName) {
        try {
          const officialFile = await this.mapFileLoader.load(officialFileName, cancellation);
          cancellation.throwIfCancelled();
          if (generation !== this.selectionGeneration || revision !== this.selectionRevision) return;
          const officialMap = this.mapList.getByName(officialFileName);
          if (officialMap) {
            redirectedFromTitle = selected.getFullMapTitle(this.strings);
            redirectedToTitle = officialMap.getFullMapTitle(this.strings);
            this.selectedMapName = officialFileName;
            this.changedMapFile = officialFile;
            this.loadedMapName = officialFileName;
          }
        } catch {
          // Keep the player's original map if the official file cannot be loaded.
        }
      }
    }
    cancellation.throwIfCancelled();
    if (generation !== this.selectionGeneration || revision !== this.selectionRevision || selectedGameMode !== this.selectedGameMode) {
      restore();
      return;
    }
    const selectedSlots =
      this.allMaps!.find((map) => map.mapName === this.selectedMapName)?.maxSlots ??
      this.mapList.getByName(this.selectedMapName!)?.maxSlots ??
      8;
    const enoughSlots = this.computeUsedSlots!() <= selectedSlots;
    const accepted = enoughSlots || await this.messageBoxApi.confirm(this.strings.get('GUI:EjectPlayers'), this.strings.get('GUI:Ok'), this.strings.get('GUI:Cancel'));
    cancellation.throwIfCancelled();
    if (generation !== this.selectionGeneration || revision !== this.selectionRevision) return;
    if (accepted) {
      await this.controller?.popScreen({
        gameMode: this.selectedGameMode,
        mapName: this.selectedMapName,
        changedMapFile: this.changedMapFile,
        ...(redirectedFromTitle && redirectedToTitle
          ? { redirectedFromTitle, redirectedToTitle }
          : {}),
      } satisfies MapSelScreenResult);
    } else restore();
  }

  private computeAvailableMaps(): Array<MapSelMap & { gameModes: MapSelGameModeEntry[] }> {
    return this.allMaps!.filter((map) => map.gameModes.some((mode) => mode.id === this.selectedGameMode!.id));
  }

  private refreshMapInfo(): void {
    this.controller?.setSidebarMpContent({
      text: this.strings.get(this.selectedGameMode!.label) + '\n\n' + this.allMaps!.find((map) => map.mapName === this.selectedMapName)?.mapTitle,
    });
  }

  async onLeave(): Promise<void> {
    this.selectionGeneration++;
    this.computeUsedSlots = undefined;
    this.availableGameModes = undefined;
    this.allMaps = undefined;
    this.messageBoxApi.destroy();
    this.form = undefined;
    this.mapFileUpdateTask?.cancel();
    this.mapFileUpdateTask = undefined;
    this.changedMapFile = undefined;
    this.loadedMapName = undefined;
    this.controller!.setMainComponent();
    this.disposables.dispose();
    this.submitCancellation = undefined;
    await this.controller!.hideSidebarButtons();
  }

  private updateMapDeferred({ updatePreview }: { updatePreview: boolean }): void {
    this.mapFileUpdateTask?.cancel();
    const mapName = this.selectedMapName!;
    const generation = this.selectionGeneration;
    const revision = ++this.selectionRevision;
    this.changedMapFile = undefined;
    this.loadedMapName = undefined;
    const task = new Task<void>(async (cancellation) => {
      if (this.controller) {
        if (updatePreview) this.controller.setSidebarPreview();
        const file = await this.mapFileLoader.load(mapName, cancellation);
        cancellation.throwIfCancelled();
        if (this.mapFileUpdateTask !== task || generation !== this.selectionGeneration) return;
        this.changedMapFile = file;
        this.loadedMapName = mapName;
        if (updatePreview && !cancellation.isCancelled()) {
          const preview = new MapPreviewRenderer(this.strings).render(new MapFile(file), this.lobbyType!, this.controller.getSidebarPreviewSize(), file.filename);
          this.controller.setSidebarPreview(preview);
        }
      }
    });
    this.mapFileUpdateTask = task;
    task.start().catch((error: unknown) => {
      if (error instanceof OperationCanceledError || this.mapFileUpdateTask !== task || generation !== this.selectionGeneration) return;
      this.errorHandler.handle(error, this.strings.get(error instanceof DownloadError ? 'TXT_DOWNLOAD_FAILED' : 'TXT_MAP_ERROR'), () => {
        if (generation !== this.selectionGeneration || revision !== this.selectionRevision || this.selectedMapName !== mapName) return;
        this.form?.show();
        this.controller?.showSidebarButtons();
      });
    }).finally(() => {
      if (this.mapFileUpdateTask === task) this.mapFileUpdateTask = undefined;
    });
  }
}
