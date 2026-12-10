import * as React from 'react';
import { List, ListItem } from '../../component/List';
import * as StorageWarningModule from './StorageWarning';
import * as ReplayDetailsPaneModule from './ReplayDetailsPane';
import type { ReplayStorageEntry } from '../../replay/ReplayStorageTypes';
import type { ReplayScreenDetails, ReplayScreenStrings } from './ReplayScreenTypes';

export interface ReplaySelProps {
  onSelectReplay(replay: ReplayStorageEntry, start?: boolean): void;
  replays: ReplayStorageEntry[] | undefined;
  selectedReplay: ReplayStorageEntry | undefined;
  selectedReplayDetails: ReplayScreenDetails | undefined;
  strings: ReplayScreenStrings;
}

let __export_ReplaySel: (props: ReplaySelProps) => React.ReactElement;
__export_ReplaySel = ({ strings, replays, selectedReplay, selectedReplayDetails, onSelectReplay }) => {
  const selectedReplayRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    selectedReplayRef.current?.scrollIntoView();
  }, []);
  return React.createElement(
    'div',
    {
      className: 'replay-sel-form',
    },
    React.createElement(
      List,
      {
        title: strings.get('GUI:SelectReplay'),
        className: 'replay-list',
      },
      replays
        ? replays.map((replay) => {
            const selected = replay.id === selectedReplay?.id;
            return React.createElement(
              ListItem,
              {
                key: replay.id,
                selected,
                innerRef: selected ? selectedReplayRef : null,
                onClick: () => onSelectReplay(replay),
                onDoubleClick: () => onSelectReplay(replay, true),
                style: {
                  display: 'flex',
                },
              },
              React.createElement(
                'div',
                {
                  className: 'replay-name',
                },
                replay.keep ? '' : '* ',
                replay.name,
              ),
              React.createElement(
                'div',
                {
                  className: 'replay-time',
                  dir: 'auto',
                },
                new Date(replay.timestamp).toLocaleString(),
              ),
            );
          })
        : React.createElement(
            ListItem,
            {
              style: {
                textAlign: 'center',
              },
            },
            strings.get('GUI:LoadingEx'),
          ),
    ),
    selectedReplayDetails &&
      React.createElement(ReplayDetailsPaneModule.ReplayDetailsPane, {
        replayDetails: selectedReplayDetails,
        strings,
      }),
    React.createElement(StorageWarningModule.StorageWarning, {
      strings,
    }),
  );
};
export { __export_ReplaySel as ReplaySel };
