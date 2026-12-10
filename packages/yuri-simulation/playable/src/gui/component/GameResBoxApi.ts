import classNames from 'classnames';
import { polyfillDataTransferItem, showDirectoryPicker } from 'file-system-access';
import React from 'react';
import { FileSystemUtil } from '../../engine/gameRes/FileSystemUtil';
import { HtmlReactElement } from '../HtmlReactElement';
import { BoxedVar } from '../../util/BoxedVar';
import { Dialog } from './Dialog';
import type { DialogProps } from './DialogTypes';
import { GameResForm } from './GameResForm';
import type { ResourceRecoveryProblem } from '../../engine/gameRes/GameResRecovery';

export type GameResSelection = FileSystemHandle | URL | 'cdn' | 'retry' | 'clear-cdn' | 'leave-mod';
export interface GameResPromptOptions {
  canUseCdn: boolean;
  canClearLocal: boolean;
  canRetry: boolean;
  canImport: boolean;
  modName?: string;
  recovery?: ResourceRecoveryProblem;
}

const archivePicker = FileSystemUtil;
const DialogComponent: React.ComponentType<DialogProps> = Dialog;

export class GameResBoxApi {
  constructor(
    private readonly viewport: BoxedVar<ScreenRect>,
    private readonly strings: StringLookup,
    private readonly rootEl: HTMLElement,
  ) {}

  async promptForGameRes(defaultArchiveUrl: string | undefined, options: GameResPromptOptions): Promise<GameResSelection> {
    await polyfillDataTransferItem();
    return await new Promise<GameResSelection>((resolve) => {
      let dialog: HtmlReactElement<DialogProps> | undefined;
      const resize = (viewport: ScreenRect): void => {
        dialog!.setSize(viewport.width, viewport.height);
        dialog!.applyOptions((options) => {
          options.viewport = viewport;
        });
      };
      const close = (): void => {
        this.viewport.onChange.unsubscribe(resize);
        const element = dialog!.getElement();
        if (element) this.rootEl.removeChild(element);
        dialog!.unrender();
        dialog = undefined;
      };
      const createdDialog = HtmlReactElement.factory<DialogProps>(DialogComponent, {
        className: classNames('game-res-box'),
        buttons: [],
        children: React.createElement(GameResForm, {
          defaultArchiveUrl,
          options,
          strings: this.strings,
          onDrop: async (dataTransfer) => {
            if (!options.canImport || !dataTransfer.items.length) return;
            try {
              const handle = await dataTransfer.items[0].getAsFileSystemHandle();
              if (!handle) return;
              close();
              resolve(handle);
            } catch (error) {
              console.error(error);
            }
          },
          onBrowseFolder: async () => {
            try {
              const handle = await showDirectoryPicker({ _preferPolyfill: true });
              close();
              resolve(handle);
            } catch (error) {
              console.error(error);
            }
          },
          onBrowseArchive: async () => {
            try {
              const handle = await archivePicker.showArchivePicker();
              close();
              resolve(handle);
            } catch (error) {
              console.error(error);
            }
          },
          onDownloadArchive: (url) => {
            close();
            resolve(url);
          },
          onAction: (action: 'cdn' | 'retry' | 'clear-cdn' | 'leave-mod') => {
            close();
            resolve(action);
          },
        }),
        viewport: this.viewport.value,
      });
      dialog = createdDialog;
      this.viewport.onChange.subscribe(resize);
      createdDialog.setSize(this.viewport.value.width, this.viewport.value.height);
      createdDialog.render();
      this.rootEl.appendChild(createdDialog.getElement()!);
    });
  }
}
