import type { CancellationToken } from '@puzzl/core/lib/async/cancellation';
import type { ReactNode } from 'react';
import type { ResourceConfig, ResourceLoader } from '../../../../engine/ResourceLoader';
import type { ModSelProps } from './ModSel';
import type { ModManager } from './ModManager';
import type { HtmlReactElement } from '../../../HtmlReactElement';
import type { MainMenuScreenController, MainMenuStrings } from '../MainMenuScreenTypes';
import type { RootController } from '../../RootController';
import type { MessageBoxShowOptions } from '../../../component/MessageBoxApi';

export type ModSelForm = Pick<HtmlReactElement<ModSelProps>, 'applyOptions'>;
export type ModSelManager = Pick<InstanceType<typeof ModManager>, 'buildModList' | 'deleteModFiles' | 'getModDir' | 'listLocal' | 'listRemote' | 'loadMod'>;
export type ModSelResourceLoader = Pick<ResourceLoader, 'getResourceFileName' | 'loadResources'>;

export interface ModSelMessageBox {
  alert(message: string, buttonLabel: string): Promise<void>;
  confirm(message: unknown, confirmLabel?: string, cancelLabel?: string): Promise<boolean>;
  prompt(message: string, submitLabel: string, cancelLabel: string): Promise<string | undefined>;
  destroy(): void;
  show(message: unknown, buttonLabel?: string, onClose?: () => void, options?: MessageBoxShowOptions): void;
  updateText(message: ReactNode): void;
}

export interface ModSelErrorHandler {
  handle(error: unknown, message: string, onDismiss: () => void): void;
}

export interface ModSelSentry {
  captureException(error: Error): void;
}

export type ModSelRootController = Pick<InstanceType<typeof RootController>, 'goToScreen'>;
export type { CancellationToken, MainMenuScreenController, MainMenuStrings, ResourceConfig };
