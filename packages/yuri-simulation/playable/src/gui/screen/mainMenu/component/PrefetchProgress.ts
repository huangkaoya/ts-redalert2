import React from 'react';
import { DownloadInProgress } from '../../../component/DownloadInProgress';
import type { MainMenuStrings } from '../MainMenuScreenTypes';

export type PrefetchProgressProps = { progress: number; statusText: string; strings: MainMenuStrings; downloading?: boolean };

let __export_PrefetchProgress: (props: PrefetchProgressProps) => React.ReactElement;
__export_PrefetchProgress = ({ progress, statusText, strings, downloading }) =>
  React.createElement(
    'div',
    {
      className: 'prefetch-progress',
    },
    React.createElement(
      'div',
      null,
      React.createElement('label', null, statusText),
      React.createElement('progress', {
        value: progress,
        max: 100,
      }),
      downloading ? React.createElement(DownloadInProgress, { strings }) : null,
    ),
  );
export { __export_PrefetchProgress as PrefetchProgress };
