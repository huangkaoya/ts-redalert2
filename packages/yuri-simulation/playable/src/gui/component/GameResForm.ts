import classNames from 'classnames';
import React from 'react';
import type { GameResPromptOptions } from './GameResBoxApi';

export interface GameResFormProps {
  options: GameResPromptOptions;
  strings: StringLookup;
  defaultArchiveUrl?: string;
  onDownloadArchive(url: URL): void;
  onBrowseFolder(): void;
  onBrowseArchive(): void;
  onDrop(dataTransfer: DataTransfer): void;
  onAction(action: 'cdn' | 'retry' | 'clear-cdn' | 'leave-mod'): void;
}

function formString(strings: StringLookup, key: string, fallback: string): string {
  const value = strings.get(key);
  return value && value !== key ? value : fallback;
}

export function GameResForm({
  options,
  strings,
  defaultArchiveUrl,
  onDownloadArchive,
  onBrowseFolder,
  onBrowseArchive,
  onDrop,
  onAction,
}: GameResFormProps): React.ReactElement {
  const [dragTarget, setDragTarget] = React.useState<EventTarget | undefined>();
  const [archiveUrl, setArchiveUrl] = React.useState<string | undefined>(defaultArchiveUrl);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const onDragLeave = React.useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      if (event.target === dragTarget) setDragTarget(undefined);
    },
    [dragTarget],
  );

  React.useEffect(() => {
    inputRef.current?.focus();
  }, []);
  React.useEffect(() => {
    const preventDefault = (event: Event) => event.preventDefault();
    globalThis.addEventListener('drop', preventDefault);
    globalThis.addEventListener('dragover', preventDefault);
    return () => {
      globalThis.removeEventListener('drop', preventDefault);
      globalThis.removeEventListener('dragover', preventDefault);
    };
  }, []);

  return React.createElement(
    'div',
    null,
    React.createElement('div', { className: 'title' }, strings.get(options.recovery ? 'ts:res_recovery_title' : 'ts:res_choose_title')),
    !options.recovery && options.canUseCdn && React.createElement('p', null, strings.get('ts:res_cdn_hint')),
    options.recovery && React.createElement('p', { className: 'recovery-reason', role: 'alert' },
      strings.get('ts:res_recovery_' + options.recovery.reason, options.recovery.fileName ?? '')),
    options.modName && React.createElement('p', { className: 'mod-note' }, strings.get('ts:res_recovery_mod', options.modName)),
    React.createElement('div', { className: 'recovery-actions' },
      options.canRetry && React.createElement('button', { type: 'button', className: 'dialog-button', onClick: () => onAction('retry') }, strings.get('ts:res_retry')),
      options.canUseCdn && React.createElement('button', { type: 'button', className: 'dialog-button', onClick: () => onAction('cdn') }, strings.get('ts:res_use_cdn')),
      options.canClearLocal && React.createElement('button', { type: 'button', className: 'dialog-button clear-resources', onClick: () => onAction('clear-cdn') }, strings.get('ts:res_clear_cdn')),
    ),
    options.canClearLocal && React.createElement('p', { className: 'recovery-cleanup-note' }, strings.get('ts:res_clear_scope')),
    options.canImport &&
    React.createElement(
      'div',
      { className: 'browse-container' },
      React.createElement('p', null, strings.get('ts:res_import_hint')),
      defaultArchiveUrl && React.createElement(
        'form',
        {
          className: 'link-container',
          onSubmit: (event: React.FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            if (!archiveUrl) return;
            try {
              const url = new URL(archiveUrl.trim());
              if (url.protocol !== 'http:' && url.protocol !== 'https:') alert(strings.get('ts:gameres_invalid_url'));
              else if (url.protocol === 'http:' && location.protocol === 'https:') alert(strings.get('ts:gameres_insecure_url'));
              else onDownloadArchive(url);
            } catch {
              alert(strings.get('ts:gameres_invalid_url'));
            }
          },
        },
        React.createElement(
          'p',
          { className: 'link-field' },
          React.createElement('label', null, strings.get('ts:gameres_download_url')),
          React.createElement('input', {
            type: 'url',
            ref: inputRef,
            value: archiveUrl,
            onChange: (event: React.ChangeEvent<HTMLInputElement>) => setArchiveUrl(event.currentTarget.value),
            placeholder: 'https://',
          }),
        ),
        React.createElement(
          'p',
          { className: 'download-button' },
          React.createElement(
            'button',
            {
              type: 'submit',
              className: 'dialog-button',
              disabled: !archiveUrl?.trim(),
            },
            strings.get('ts:gameres_download_button'),
          ),
        ),
      ),
      React.createElement(
        'div',
        {
          className: classNames('drop-container', { 'dropzone-active': !!dragTarget }),
          onDragOver: (event: React.DragEvent<HTMLDivElement>) => event.preventDefault(),
          onDragLeave,
          onDragEnter: (event: React.DragEvent<HTMLDivElement>) => {
            if ([...event.dataTransfer.items].every((item) => item.kind === 'file')) setDragTarget(event.target);
          },
          onDrop: (event: React.DragEvent<HTMLDivElement>) => {
            event.preventDefault();
            if ([...event.dataTransfer.items].every((item) => item.kind === 'file')) onDrop(event.dataTransfer);
          },
        },
        React.createElement(
          'p',
          { className: 'desc' },
          strings.get('ts:gameres_drop_desc'),
          React.createElement('br', null),
          strings.get('ts:gameres_or'),
        ),
        React.createElement(
          'p',
          { className: 'browse-buttons' },
          React.createElement('button', { className: 'dialog-button', onClick: onBrowseFolder }, strings.get('ts:gameres_browse_folder')),
          React.createElement('button', { className: 'dialog-button', onClick: onBrowseArchive }, strings.get('ts:gameres_browse_archive')),
        ),
        React.createElement(
          'p',
          { className: 'archive-formats' },
          React.createElement('em', null, strings.get('ts:gameres_supported_archive_formats')),
        ),
      ),
    ),
    options.modName && React.createElement(
      'p',
      { className: 'leave-mod-row' },
      React.createElement('button', { type: 'button', className: 'dialog-button leave-mod', onClick: () => onAction('leave-mod') }, formString(strings, 'ts:res_leave_mod', '看不懂，我不玩mod了')),
    ),
  );
}
