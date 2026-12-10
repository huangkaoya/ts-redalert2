import React from 'react';
import { CancellationTokenSource, OperationCanceledError } from '@puzzl/core/lib/async/cancellation';
import { IOError } from '../../../../data/vfs/IOError';
import { FileNotFoundError } from '../../../../data/vfs/FileNotFoundError';
import { StorageQuotaError } from '../../../../data/vfs/StorageQuotaError';
import * as EngineModule from '../../../../engine/Engine';
import { FileSystemUtil } from '../../../../engine/gameRes/FileSystemUtil';
import { ArchiveExtractionError } from '../../../../engine/gameRes/importError/ArchiveExtractionError';
import { InvalidArchiveError } from '../../../../engine/gameRes/importError/InvalidArchiveError';
import { CompositeDisposable } from '../../../../util/disposable/CompositeDisposable';
import { DownloadInProgress } from '../../../component/DownloadInProgress';
import { HtmlViewComponent } from '../../../jsx/HtmlView';
import { jsx } from '../../../jsx/jsx';
import { ScreenType as RootScreenType } from '../../ScreenType';
import { MainMenuScreen } from '../MainMenuScreen';
import { ScreenType } from '../ScreenType';
import { BadModArchiveError } from './BadModArchiveError';
import { DuplicateModError } from './DuplicateModError';
import { Mod } from './Mod';
import { ModImporter } from './ModImporter';
import { ModDownloadPrompt } from './ModDownloadPrompt';
import { ModSel } from './ModSel';
import { ModStatus } from './ModStatus';
import type { Mod as ModInstance } from './Mod';
import type { MainMenuJsxRenderer } from '../MainMenuScreenTypes';
import type {
  MainMenuScreenController,
  MainMenuStrings,
  ModSelErrorHandler,
  ModSelForm,
  ModSelManager,
  ModSelMessageBox,
  ModSelResourceLoader,
  ModSelRootController,
  ModSelSentry,
} from './ModSelScreenTypes';

const Engine = EngineModule.Engine;
const errorDetails = (error: unknown): { cause?: unknown; message?: string; name?: string } =>
  error as { cause?: unknown; message?: string; name?: string };
let __export_ModSelScreen: typeof C;

class C extends MainMenuScreen<MainMenuScreenController> {
  readonly title: string;
  private readonly disposables = new CompositeDisposable();
  private readonly handleSelectMod: (mod: ModInstance, shouldLoad?: boolean) => Promise<void>;
  private availableMods: ModInstance[] = [];
  private activeMod: ModInstance | undefined;
  private selectedMod: ModInstance | undefined;
  private form: ModSelForm | undefined;

  constructor(
    private readonly rootController: ModSelRootController,
    private readonly strings: MainMenuStrings,
    private readonly jsxRenderer: MainMenuJsxRenderer,
    private readonly errorHandler: ModSelErrorHandler,
    private readonly messageBoxApi: ModSelMessageBox,
    private readonly modManager: ModSelManager,
    private readonly activeModId: string | undefined,
    private readonly modSdkUrl: string | undefined,
    private readonly modResourceLoader: ModSelResourceLoader,
    private readonly sentry: ModSelSentry | undefined,
  ) {
    super();
    this.title = this.strings.get('GUI:Mods');
    this.handleSelectMod = async (mod, shouldLoad) => {
      const changed = this.selectedMod?.id !== mod.id;
      this.selectedMod = mod;
      if (changed) this.updateSidebarButtons();
      this.form?.applyOptions((options) => { options.selectedMod = mod; });
      if (shouldLoad && mod !== this.activeMod && mod.status === ModStatus.Installed) await this.loadOrUnloadMod(mod);
    };
  }

  async onEnter(): Promise<void> {
    this.availableMods = [];
    this.controller!.toggleMainVideo(false);
    this.initForm();
    const mods = await this.loadAvailableMods();
    if (!mods) return;
    this.availableMods = mods;
    this.activeMod = mods.find((mod) => mod.id === this.activeModId);
    this.selectedMod = this.activeMod;
    this.form!.applyOptions((options) => {
      options.mods = mods;
      options.activeMod = this.activeMod;
      options.selectedMod = this.selectedMod;
    });
    this.initSidebar();
  }

  async loadAvailableMods(): Promise<ModInstance[] | undefined> {
    try {
      const [local, remote] = await Promise.all([
        this.modManager.listLocal(),
        this.modManager.listRemote().catch((error: unknown) => console.warn('Failed to fetch remote mods', [error])),
      ]);
      return await this.modManager.buildModList(local, remote ? remote : undefined);
    } catch (error) {
      const details = errorDetails(error);
      if (!(error instanceof IOError || error instanceof FileNotFoundError || error instanceof StorageQuotaError))
        this.sentry?.captureException(new Error(`Failed to load mod list (${details.name ?? details.message})`, { cause: error }));
      this.handleError(error, this.strings.get('GUI:ModListError'));
    }
  }

  private initForm(): void {
    this.controller!.setMainComponent(this.jsxRenderer.render(jsx(HtmlViewComponent, {
      innerRef: (form: ModSelForm) => { this.form = form; },
      component: ModSel,
      props: { strings: this.strings, mods: undefined, activeMod: undefined, selectedMod: undefined, onSelectMod: this.handleSelectMod },
    }))[0]);
  }

  private initSidebar(): void { this.updateSidebarButtons(); this.controller!.showSidebarButtons(); }

  private updateSidebarButtons(): void {
    this.controller?.setSidebarButtons([
      {
        label: this.selectedMod && this.selectedMod === this.activeMod ? this.strings.get('GUI:UnloadMod') : this.selectedMod?.isInstalled() ? this.strings.get('GUI:LoadMod') : this.strings.get('GUI:ModActionInstall'),
        disabled: !this.selectedMod,
        onClick: async () => this.onModAction(),
      },
      { label: this.strings.get('GUI:ImportMod'), tooltip: this.strings.get('STT:ImportMod'), onClick: async () => this.pickAndImportMod() },
      {
        label: this.strings.get('GUI:UninstallMod'), tooltip: this.strings.get('STT:UninstallMod'),
        disabled: !(this.selectedMod?.isInstalled() && this.activeMod !== this.selectedMod), onClick: async () => this.uninstallSelectedMod(),
      },
      { label: this.strings.get('GUI:BrowseMod'), tooltip: this.strings.get('STT:BrowseMod'), onClick: () => this.controller?.pushScreen(ScreenType.OptionsStorage, { startIn: Engine.rfsSettings.modDir + (this.selectedMod?.isInstalled() ? '/' + this.selectedMod.id : '') }) },
      ...(this.modSdkUrl ? [{ label: this.strings.get('GUI:ModSDK'), tooltip: this.strings.get('STT:ModSDK'), onClick: () => window.open(this.modSdkUrl, '_blank') }] : []),
      { label: this.strings.get('GUI:Back'), isBottom: true, onClick: () => this.controller?.popScreen() },
    ]);
  }

  private async onModAction(): Promise<void> {
    const mod = this.selectedMod!;
    if (mod.status === ModStatus.Installed || mod === this.activeMod) { await this.loadOrUnloadMod(mod); return; }
    const sizeMb = (mod.meta.downloadSize || 0) / 1024 / 1024;
    if (mod.meta.manualDownload) {
      const isUpdate = mod.status === ModStatus.UpdateAvailable;
      const prompt = React.createElement(ModDownloadPrompt, { url: mod.meta.download, sizeMb, isUpdate, strings: this.strings, onClick: () => this.messageBoxApi.destroy() });
      if (isUpdate) {
        if (!(await this.messageBoxApi.confirm(prompt, this.strings.get('GUI:Close'), this.strings.get('GUI:ModActionLoadAnyway')))) await this.loadOrUnloadMod(mod);
      } else this.messageBoxApi.show(prompt, this.strings.get('GUI:Close'), () => {});
      return;
    }
    let update = false;
    if (mod.status === ModStatus.UpdateAvailable) {
      if (!(await this.messageBoxApi.confirm(this.strings.get('GUI:ModUpdateAvail') + '\n\n' + this.strings.get('GUI:UpdateModPrompt', mod.latestVersion, sizeMb), this.strings.get('GUI:ModActionUpdate'), this.strings.get('GUI:ModActionLoadAnyway')))) { await this.loadOrUnloadMod(mod); return; }
      update = true;
    } else if (sizeMb > 10 && !(await this.messageBoxApi.confirm(this.strings.get('GUI:InstallModDownloadPrompt', sizeMb), this.strings.get('GUI:Continue'), this.strings.get('GUI:Cancel')))) return;
    let file: File;
    try { file = await this.downloadMod(mod); } catch (error) { if (!(error instanceof OperationCanceledError)) this.errorHandler.handle(error, this.strings.get('GUI:DownloadFailed'), () => {}); return; }
    try { await this.importModFromFile(file, update); } catch (error) { this.handleModImportError(error); return; }
    if (update) await this.loadOrUnloadMod(mod);
  }

  private async pickAndImportMod(): Promise<void> {
    try {
      const file = await FileSystemUtil.pickArchiveFile();
      if (!file) return;
      await this.importModFromFile(file, false);
    } catch (error) { this.handleModImportError(error); }
  }

  private async uninstallSelectedMod(): Promise<void> {
    const mod = this.selectedMod!;
    if (!(await this.messageBoxApi.confirm(this.strings.get('GUI:ConfirmUninstallMod', mod.name), this.strings.get('GUI:Ok'), this.strings.get('GUI:Cancel')))) return;
    this.messageBoxApi.show(this.strings.get('GUI:WorkingPleaseWait'));
    try { await this.modManager.deleteModFiles(mod.id); }
    catch (error) { this.errorHandler.handle(error, error instanceof StorageQuotaError ? this.strings.get('ts:storage_quota_exceeded') : this.strings.get('GUI:UninstallModError'), () => {}); return; }
    finally { this.messageBoxApi.destroy(); }
    const mods = await this.loadAvailableMods();
    if (!mods) return;
    this.availableMods = mods; this.selectedMod = undefined;
    this.form?.applyOptions((options) => { options.mods = mods; options.selectedMod = undefined; }); this.updateSidebarButtons();
  }

  async loadOrUnloadMod(mod: ModInstance): Promise<void> { await this.controller?.hideSidebarButtons(); this.modManager.loadMod(mod !== this.activeMod ? mod.id : undefined); }

  async downloadMod(mod: ModInstance): Promise<File> {
    const source = mod.meta.download;
    if (!source) throw new Error('Mod meta is missing download');
    const cancellation = new CancellationTokenSource();
    let dialogOpen = true;
    let downloading = false;
    let progress: number | undefined;
    const cancel = () => {
      if (!dialogOpen) return;
      dialogOpen = false;
      cancellation.cancel();
    };
    const updateMessage = () => {
      if (!dialogOpen) return;
      const message = progress === undefined ? this.strings.get('TS:Downloading') : this.strings.get('TS:DownloadingPg', progress);
      this.messageBoxApi.updateText(downloading
        ? React.createElement(React.Fragment, null, message, React.createElement(DownloadInProgress, { strings: this.strings }))
        : message);
    };
    this.messageBoxApi.show(this.strings.get('TS:Downloading'), this.strings.get('GUI:Cancel'), cancel, { onDispose: cancel });
    const resource = { id: 'archive', src: source, type: 'binary' as const, sizeHint: mod.meta.downloadSize };
    try {
      const resources = await this.modResourceLoader.loadResources([resource], cancellation.token, (value) => {
        progress = value;
        updateMessage();
      }, (active) => {
        downloading = active;
        updateMessage();
      });
      const bytes = resources.pop('archive');
      return new File([new Uint8Array(bytes)], this.modResourceLoader.getResourceFileName(resource) as string);
    } finally {
      if (dialogOpen) {
        dialogOpen = false;
        this.messageBoxApi.destroy();
      }
    }
  }

  async importModFromFile(file: File, update: boolean): Promise<void> {
    this.messageBoxApi.show(this.strings.get('ts:import_preparing_for_import'));
    let imported;
    try { imported = await new ModImporter(this.strings, this.messageBoxApi, navigator.storage).import(file, this.modManager.getModDir(), update, (message) => this.messageBoxApi.updateText(message)); }
    finally { this.messageBoxApi.destroy(); }
    if (!imported) return;
    const mod = new Mod(imported, undefined); const index = this.availableMods.findIndex((entry) => entry.id === mod.id);
    if (index !== -1) this.availableMods.splice(index, 1, mod); else this.availableMods.unshift(mod);
    this.selectedMod = mod; this.form?.applyOptions((options) => { options.mods = this.availableMods; options.selectedMod = mod; }); this.updateSidebarButtons();
  }

  handleModImportError(error: unknown): void {
    const details = errorDetails(error); let message = this.strings.get('GUI:ImportModError');
    if (error instanceof BadModArchiveError) message += '\n\n' + this.strings.get('GUI:ImportModBadArchive');
    else if (error instanceof DuplicateModError) message += '\n\n' + this.strings.get('GUI:ImportDuplicateModError');
    else if (error instanceof InvalidArchiveError) message += '\n\n' + this.strings.get('ts:import_invalid_archive');
    else if (error instanceof ArchiveExtractionError) message += '\n\n' + this.strings.get(errorDetails(details.cause).message?.match(/out of memory|allocation/i) ? 'ts:import_out_of_memory' : 'ts:import_archive_extract_failed');
    else if (details.message?.match(/out of memory|allocation/i)) message += '\n\n' + this.strings.get('ts:import_out_of_memory');
    else if (details.name === 'QuotaExceededError' || error instanceof StorageQuotaError) message += '\n\n' + this.strings.get('ts:storage_quota_exceeded');
    else if (!(error instanceof IOError || error instanceof FileNotFoundError)) this.sentry?.captureException(new Error('Mod import failed ' + (details.message ?? details.name), { cause: error }));
    this.errorHandler.handle(error, message, () => {});
  }

  async onStack(): Promise<void> { await this.onLeave(); }
  onUnstack(): void { void this.onEnter(); }
  async onLeave(): Promise<void> { this.availableMods.length = 0; this.form = undefined; this.messageBoxApi.destroy(); this.disposables.dispose(); this.controller!.setMainComponent(); await this.controller!.hideSidebarButtons(); }
  handleError(error: unknown, message: string): void { this.errorHandler.handle(error, message, () => this.rootController.goToScreen(RootScreenType.MainMenuRoot)); }
}

__export_ModSelScreen = C;
export { __export_ModSelScreen as ModSelScreen };
