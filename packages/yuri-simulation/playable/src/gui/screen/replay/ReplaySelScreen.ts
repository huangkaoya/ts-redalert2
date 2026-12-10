import { jsx as createJsx } from '../../jsx/jsx';
import { HtmlView } from '../../jsx/HtmlView';
import { ReplaySel, type ReplaySelProps } from './ReplaySel';
import { Replay } from '../../../network/gamestate/Replay';
import { ScreenType } from '../ScreenType';
import { KeepReplayBox } from './KeepReplayBox';
import { CompositeDisposable } from '../../../util/disposable/CompositeDisposable';
import { ReplayStorageError } from '../../replay/ReplayStorageError';
import { ResourceLoader } from '../../../engine/ResourceLoader';
import { StorageQuotaError } from '../../../data/vfs/StorageQuotaError';
import { Task } from '@puzzl/core/lib/async/Task';
import { Parser, type GameOptions } from '../../../network/gameopt/Parser';
import { GameSpeed } from '../../../game/GameSpeed';
import { ReplayExistsError } from '../../replay/ReplayExistsError';
import { MainMenuScreen } from '../mainMenu/MainMenuScreen';
import { OperationCanceledError } from '@puzzl/core/lib/async/cancellation';
import { IOError } from '../../../data/vfs/IOError';
import { FileNotFoundError } from '../../../data/vfs/FileNotFoundError';
import { RouteHelper } from '../../../RouteHelper';
import { GameOptRandomGen } from '../../../game/gameopts/GameOptRandomGen';
import { OBS_COUNTRY_ID } from '../../../game/gameopts/constants';
import { resolveOldClientVersion } from '../../replay/OldClientVersionResolver';
import { markReturnToCurrentClient } from '../../../pwa/oldClientScope';
import type { OldClientVersionManifest } from '../../replay/OldClientVersionResolver';
import type { ReplayStorageEntry } from '../../replay/ReplayStorageTypes';
import type { ReplayScreenDetails } from './ReplayScreenTypes';
import type { HtmlReactElement } from '../../HtmlReactElement';
import type { UiObjectChild } from '../../UiObject';

interface ReplayController {
  hideSidebarButtons(): Promise<void> | undefined;
  popScreen(): Promise<void>;
  setMainComponent(component?: unknown): void;
  setSidebarButtons(buttons: Array<{ disabled?: boolean; isBottom?: boolean; label: string; onClick(): void; tooltip?: string }>): void;
  showSidebarButtons(): void;
  toggleMainVideo(visible: boolean): void;
}
interface ReplayRootController {
  goToScreen(screen: ScreenType, params?: unknown): void;
}
interface ReplayErrorHandler {
  handle(error: unknown, message: string, onDismiss: () => void): void;
}
interface ReplayMessageBox {
  confirm(message: string, confirmLabel: string, cancelLabel: string): Promise<boolean>;
  destroy(): void;
  show(message: string, confirmLabel?: string): void;
}
interface ReplayManager {
  deleteReplay(entry: ReplayStorageEntry): Promise<void>;
  importReplay(file: File): Promise<unknown>;
  keepReplay(id: string, name: string): Promise<void>;
  loadList(rebuild?: boolean): Promise<ReplayStorageEntry[]>;
  loadReplay(entry: ReplayStorageEntry): Promise<unknown>;
  loadSerializedReplay(entry: ReplayStorageEntry): Promise<string | Blob>;
}
type ReplayRenderable = UiObjectChild & { destroy(): void };
interface ReplayJsxRenderer {
  render(element: unknown): ReplayRenderable[];
}
interface ReplayUiScene {
  add(renderable: ReplayRenderable): void;
  remove(renderable: ReplayRenderable): void;
  viewport: ScreenRect;
}
interface ReplayRules {
  getMultiplayerColors(): ReadonlyMap<unknown, { asHexString(): string }>;
}
interface ReplaySentry {
  captureException(error: Error): void;
}
type ReplayForm = HtmlReactElement<ReplaySelProps>;

const r = { jsx: createJsx as (type: unknown, props: unknown, ...children: unknown[]) => unknown };
const s = { HtmlView };
const i = { ReplaySel };
const c = { Replay };
const a = { ScreenType };
const n = { KeepReplayBox };
const g = { CompositeDisposable };
const o = { ReplayStorageError };
const l = { ResourceLoader };
const h = { StorageQuotaError };
const u = { Task };
const d = { Parser };
const p = { GameSpeed };
const m = { ReplayExistsError };
const f = { MainMenuScreen };
const y = { OperationCanceledError };
const T = { IOError };
const v = { FileNotFoundError };
const b = { RouteHelper };
const S = { GameOptRandomGen };
const w = { OBS_COUNTRY_ID };

let __export_ReplaySelScreen: typeof E;
class E extends f.MainMenuScreen<ReplayController> {
  engineVersion: string;
  engineModHash: number;
  activeMod: string | undefined;
  oldClientsBaseUrl: string | undefined;
  rootController: ReplayRootController;
  strings: StringLookup;
  jsxRenderer: ReplayJsxRenderer;
  errorHandler: ReplayErrorHandler;
  messageBoxApi: ReplayMessageBox;
  replayManager: ReplayManager;
  uiScene: ReplayUiScene;
  rules: ReplayRules;
  sentry: ReplaySentry | undefined;
  title: string;
  disposables: CompositeDisposable;
  availableReplays!: ReplayStorageEntry[];
  selectedReplay: ReplayStorageEntry | undefined;
  form: ReplayForm | undefined;
  fileInput: HTMLInputElement | undefined;
  clientVersions: OldClientVersionManifest | undefined;
  currentReplayUrl: string | undefined;
  replayDetailsTask: Task<void> | undefined;
  handleSelectReplay: (replay: ReplayStorageEntry, start?: boolean) => void;

  constructor(e: string, t: number, i: string | undefined, r: string | undefined, s: ReplayRootController, a: StringLookup, n: ReplayJsxRenderer, o: ReplayErrorHandler, l: ReplayMessageBox, c: ReplayManager, h: ReplayUiScene, u: ReplayRules, d: ReplaySentry | undefined) {
    (super(),
      (this.engineVersion = e),
      (this.engineModHash = t),
      (this.activeMod = i),
      (this.oldClientsBaseUrl = r),
      (this.rootController = s),
      (this.strings = a),
      (this.jsxRenderer = n),
      (this.errorHandler = o),
      (this.messageBoxApi = l),
      (this.replayManager = c),
      (this.uiScene = h),
      (this.rules = u),
      (this.sentry = d),
      (this.title = this.strings.get('GUI:Replays')),
      (this.disposables = new g.CompositeDisposable()),
      (this.handleSelectReplay = (t, e) => {
        var i = this.selectedReplay?.id !== t.id;
        ((this.selectedReplay = t),
          i && this.updateSidebarButtons(),
          this.form!.applyOptions((e) => {
            ((e.selectedReplay = t), (e.selectedReplayDetails = void 0));
          }),
          e ? this.loadSelectedReplay() : this.loadReplayDetails(t));
      }));
  }
  async onEnter() {
    ((this.availableReplays = []), this.controller!.toggleMainVideo(!1), this.initForm());
    try {
      this.availableReplays = await this.replayManager.loadList(!0);
    } catch (e) {
      return (
        e instanceof T.IOError ||
          e instanceof v.FileNotFoundError ||
          e instanceof h.StorageQuotaError ||
          this.sentry?.captureException(
            new Error(`Failed to load replay list (${(e as { name?: unknown; message?: unknown }).name ?? (e as { message?: unknown }).message})`, {
              cause: e,
            }),
          ),
        void this.handleError(e, this.strings.get('GUI:ReplayListError'))
      );
    }
    ((this.selectedReplay = this.availableReplays[0]),
      this.form!.applyOptions((e) => {
        ((e.replays = this.availableReplays), (e.selectedReplay = this.selectedReplay));
      }),
      void 0 !== this.selectedReplay && this.loadReplayDetails(this.selectedReplay),
      this.initSidebar(),
      this.initFileInput());
  }
  initForm() {
    this.controller!.setMainComponent(
      this.jsxRenderer.render(
        r.jsx(s.HtmlView, {
          innerRef: (e: unknown) => (this.form = e as ReplayForm),
          component: i.ReplaySel,
          props: {
            strings: this.strings,
            replays: void 0,
            selectedReplay: void 0,
            selectedReplayDetails: void 0,
            onSelectReplay: this.handleSelectReplay,
          },
        }),
      )[0],
    );
  }
  initFileInput() {
    let e = (this.fileInput = document.createElement('input'));
    (e.setAttribute('type', 'file'),
      e.setAttribute('accept', c.Replay.extension),
      e.setAttribute('style', 'display: none'),
      document.body.appendChild(e));
    const t = async () => {
      var e = this.fileInput!.files?.[0];
      if (e)
        try {
          (await this.replayManager.importReplay(e),
            (this.availableReplays = await this.replayManager.loadList()),
            this.form!.applyOptions((e) => {
              ((e.replays = this.availableReplays), (e.selectedReplay = this.syncSelectedReplay()));
            }),
            this.updateSidebarButtons());
        } catch (e) {
          let t;
          ((t =
            e instanceof h.StorageQuotaError
              ? this.strings.get('ts:storage_quota_exceeded')
              : e instanceof o.ReplayStorageError
                ? this.strings.get('GUI:SaveReplayError')
                : this.strings.get('GUI:ImportReplayError')),
            this.errorHandler.handle(e, t, () => {}));
        }
    };
    (e.addEventListener('change', t),
      this.disposables.add(() => {
        (this.fileInput && document.body.removeChild(this.fileInput),
          this.fileInput?.removeEventListener('change', t),
          (this.fileInput = void 0));
      }));
  }
  initSidebar() {
    (this.updateSidebarButtons(), this.controller!.showSidebarButtons());
  }
  updateSidebarButtons() {
    const selectedReplayMeta = this.syncSelectedReplay();
    const hasSelectedReplay = !!selectedReplayMeta;
    this.controller?.setSidebarButtons([
      {
        label: this.strings.get('GUI:LoadReplay'),
        disabled: !hasSelectedReplay,
        onClick: () => {
          this.loadSelectedReplay();
        },
      },
      {
        label: this.strings.get(selectedReplayMeta?.keep ? 'GUI:RenameReplay' : 'GUI:KeepReplay'),
        tooltip: selectedReplayMeta?.keep ? void 0 : this.strings.get('STT:KeepReplay'),
        disabled: !hasSelectedReplay,
        onClick: () => {
          const replay = this.getSelectedReplayMeta();
          if (!replay) return;
          this.showKeepReplayBox(replay.name, (name: string) => {
            this.replayManager
              .keepReplay(replay.id, name)
              .then(async () => {
                ((this.availableReplays = await this.replayManager.loadList()),
                  this.form!.applyOptions((e) => {
                    ((e.replays = this.availableReplays), (e.selectedReplay = this.syncSelectedReplay()));
                  }),
                  this.updateSidebarButtons());
              })
              .catch((e) => {
                let t;
                ((t =
                  e instanceof m.ReplayExistsError
                    ? this.strings.get('GUI:ReplayExistsError')
                    : this.strings.get('GUI:SaveReplayError')),
                  this.errorHandler.handle(e, t, () => {}));
              });
          });
        },
      },
      {
        label: this.strings.get('GUI:ImportReplay'),
        tooltip: this.strings.get('STT:ImportReplay'),
        onClick: () => {
          if (void 0 !== this.fileInput!.click) this.fileInput!.click();
          else {
            let e = document.createEvent('Event');
            (e.initEvent('click', !0, !0), this.fileInput!.dispatchEvent(e));
          }
        },
      },
      {
        label: this.strings.get('GUI:ExportReplay'),
        tooltip: this.strings.get('STT:ExportReplay'),
        disabled: !hasSelectedReplay,
        onClick: () => {
          this.exportCurrentReplay().catch((e) =>
            this.errorHandler.handle(e, this.strings.get('GUI:ReplayError'), () => {}),
          );
        },
      },
      {
        label: this.strings.get('GUI:DeleteReplay'),
        disabled: !hasSelectedReplay,
        onClick: async () => {
          const replay = this.getSelectedReplayMeta();
          if (!replay) return;
          if (
            await this.messageBoxApi.confirm(
              this.strings.get('GUI:ConfirmDeleteReplay', replay.name),
              this.strings.get('GUI:Ok'),
              this.strings.get('GUI:Cancel'),
            )
          ) {
            try {
              await this.replayManager.deleteReplay(replay);
            } catch (e) {
              const errorMessage =
                e instanceof h.StorageQuotaError
                  ? this.strings.get('ts:storage_quota_exceeded')
                  : this.strings.get('GUI:DeleteReplayError');
              return void this.errorHandler.handle(e, errorMessage, () => {});
            }
            ((this.selectedReplay = void 0),
              (this.availableReplays = await this.replayManager.loadList()),
              this.form!.applyOptions((e) => {
                ((e.replays = this.availableReplays), (e.selectedReplay = void 0), (e.selectedReplayDetails = void 0));
              }),
              this.updateSidebarButtons());
          }
        },
      },
      {
        label: this.strings.get('GUI:Back'),
        isBottom: !0,
        onClick: () => {
          this.controller?.popScreen();
        },
      },
    ]);
  }
  async loadSelectedReplay(): Promise<void> {
    const t = this.getSelectedReplayMeta();
    if (!t) return;
    let i;
    try {
      var serializedReplay = await this.replayManager.loadSerializedReplay(t);
      i = await new c.Replay().parseHeader(serializedReplay);
    } catch (e) {
      return void this.errorHandler.handle(e, this.strings.get('GUI:ReplayError'), () => {});
    }
    if (i.engineVersion !== this.engineVersion || i.modHash !== this.engineModHash) {
      if (!this.clientVersions && this.oldClientsBaseUrl) {
        this.messageBoxApi.show(this.strings.get('GUI:LoadingEx'));
        try {
          let e = new l.ResourceLoader(this.oldClientsBaseUrl, { retry: true });
          this.clientVersions = (await e.loadJson('versions.json')) as OldClientVersionManifest;
        } catch (e) {
          console.warn("Couldn't download client version list", e);
        } finally {
          this.messageBoxApi.destroy();
        }
      }
      const oldClientVersion = resolveOldClientVersion(this.clientVersions, i.engineVersion, i.modHash);
      if (oldClientVersion) {
        const routeQuery = this.activeMod ? `?${b.RouteHelper.modQueryStringName}=` + encodeURIComponent(this.activeMod) : '';
        markReturnToCurrentClient();
        window.location.assign(`${this.oldClientsBaseUrl}v${oldClientVersion}/${routeQuery}#/replay/` + t.id);
      } else if (i.engineVersion !== this.engineVersion) {
        this.messageBoxApi.show(
          this.strings.get('GUI:ReplayVersionMismatch', i.engineVersion),
          this.strings.get('GUI:Ok'),
        );
      } else {
        this.messageBoxApi.show(this.strings.get('GUI:ReplayModMismatch'), this.strings.get('GUI:Ok'));
      }
      return;
    }
    if (i.modHash === this.engineModHash) {
      let e;
      try {
        e = await this.replayManager.loadReplay(t);
      } catch (e) {
        return void this.errorHandler.handle(e, this.strings.get('GUI:ReplayError'), () => {});
      }
      this.rootController.goToScreen(a.ScreenType.Replay, {
        replay: e,
      });
    } else this.messageBoxApi.show(this.strings.get('GUI:ReplayModMismatch'), this.strings.get('GUI:Ok'));
  }
  showKeepReplayBox(e: string, t: (name: string) => void): void {
    const i = this.jsxRenderer.render(
      r.jsx(s.HtmlView, {
        component: n.KeepReplayBox,
        props: {
          defaultName: e,
          strings: this.strings,
          onSubmit: (e: string) => {
            (t(e), i.destroy());
          },
          onDismiss: () => {
            i.destroy();
          },
          viewport: this.uiScene.viewport,
        },
      }),
    )[0]!;
    (this.uiScene.add(i), this.disposables.add(i, () => this.uiScene.remove(i)));
  }
  async exportCurrentReplay(): Promise<void> {
    const e = this.getSelectedReplayMeta();
    if (!e) return;
    const serializedReplay = await this.replayManager.loadSerializedReplay(e);
    this.currentReplayUrl && URL.revokeObjectURL(this.currentReplayUrl);
    const url = URL.createObjectURL(
      new Blob([serializedReplay], {
        type: 'application/octet-stream',
      }),
    );
    this.currentReplayUrl = url;
    let i = document.createElement('a');
    (i.setAttribute('href', url),
      i.setAttribute('download', e.name + c.Replay.extension),
      document.body.appendChild(i),
      i.click(),
      document.body.removeChild(i));
  }
  getSelectedReplayMeta(): ReplayStorageEntry | undefined {
    const selectedReplay = this.selectedReplay;
    if (selectedReplay) return this.availableReplays.find((e) => e.id === selectedReplay.id);
  }
  syncSelectedReplay(): ReplayStorageEntry | undefined {
    const selectedReplayMeta = this.getSelectedReplayMeta();
    if (this.selectedReplay && !selectedReplayMeta) {
      this.selectedReplay = undefined;
      this.form?.applyOptions((options) => {
        ((options.selectedReplay = undefined), (options.selectedReplayDetails = undefined));
      });
      return undefined;
    }
    if (selectedReplayMeta) this.selectedReplay = selectedReplayMeta;
    return selectedReplayMeta;
  }
  async onLeave(): Promise<void> {
    (this.currentReplayUrl && URL.revokeObjectURL(this.currentReplayUrl),
      (this.clientVersions = void 0),
      (this.availableReplays.length = 0),
      (this.form = void 0),
      this.messageBoxApi.destroy(),
      this.disposables.dispose(),
      this.replayDetailsTask?.cancel(),
      (this.replayDetailsTask = void 0),
      this.controller!.setMainComponent(),
      await this.controller!.hideSidebarButtons());
  }
  loadReplayDetails(l: ReplayStorageEntry): void {
    (this.replayDetailsTask?.cancel(),
      (this.replayDetailsTask = new u.Task<void>(async (t) => {
        let i = await this.replayManager.loadSerializedReplay(l);
        var r = await new c.Replay().parseHeader(i);
        t.throwIfCancelled();
        let s: GameOptions | undefined, a: number | undefined;
        if (r.engineVersion === this.engineVersion) {
          let e = new c.Replay();
          (e.unserialize('string' == typeof i ? i : await i.text(), l),
            t.throwIfCancelled(),
            (s = e.gameOpts),
            (a = Math.floor(e.endTick! / p.GameSpeed.BASE_TICKS_PER_SECOND)));
        } else
          try {
            s = new d.Parser().parseOptions(r.gameOptsSerialized);
          } catch (e) {
            console.warn("Replay couldn't be parsed", e);
          }
        let n: ReplayScreenDetails['players'];
        if (s) {
          let e = S.GameOptRandomGen.factory(r.gameId, r.gameTimestamp),
            t = e.generateColors(s),
            i = this.getAvailablePlayerColors();
          n = s.humanPlayers
            .filter((e) => e.countryId !== w.OBS_COUNTRY_ID)
            .map((e) => ({
              name: e.name,
              color: i[t.get(e) ?? e.colorId],
            }));
        }
        let o = {
          gameId: r.gameId,
          gameTimestamp: r.gameTimestamp || void 0,
          engineVersion: r.engineVersion,
          durationSeconds: a,
          mapName: s?.mapTitle,
          players: n,
        };
        this.form!.applyOptions((e) => {
          e.selectedReplayDetails = o;
        });
      })),
      this.replayDetailsTask.start().catch((e) => {
        e instanceof y.OperationCanceledError || console.error(e);
      }));
  }
  getAvailablePlayerColors(): string[] {
    return [...this.rules.getMultiplayerColors().values()].map((e) => e.asHexString());
  }
  handleError(e: unknown, t: string): void {
    this.errorHandler.handle(e, t, () => {
      this.rootController.goToScreen(a.ScreenType.MainMenuRoot);
    });
  }
}
__export_ReplaySelScreen = E;
export { __export_ReplaySelScreen as ReplaySelScreen };
