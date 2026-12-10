import * as React from 'react';
import { formatTimeDuration } from '../../../util/format';
import { formatDisplayNickname } from '../../../util/nicknameCodec';
import type { ReplayScreenDetails, ReplayScreenStrings } from './ReplayScreenTypes';

export interface ReplayDetailsPaneProps {
  replayDetails: ReplayScreenDetails;
  strings: ReplayScreenStrings;
}

let __export_ReplayDetailsPane: (props: ReplayDetailsPaneProps) => React.ReactElement;
__export_ReplayDetailsPane = ({
  replayDetails: { engineVersion, durationSeconds, gameId, gameTimestamp, mapName, players },
  strings,
}) =>
  React.createElement(
    'div',
    {
      className: 'replay-details',
    },
    React.createElement(
      'table',
      null,
      React.createElement(
        'tbody',
        null,
        gameTimestamp
          ? React.createElement(
              'tr',
              null,
              React.createElement('td', null, strings.get('GUI:ReplayTime'), ':'),
              React.createElement(
                'td',
                {
                  dir: 'auto',
                },
                new Date(gameTimestamp * (String(gameTimestamp).length < 13 ? 1000 : 1)).toLocaleString(),
              ),
            )
          : null,
        React.createElement(
          'tr',
          null,
          React.createElement('td', null, strings.get('GUI:GameVersion'), ':'),
          React.createElement('td', null, engineVersion),
        ),
        gameId !== '0'
          ? React.createElement(
              'tr',
              null,
              React.createElement('td', null, strings.get('GUI:GameID'), ':'),
              React.createElement('td', null, gameId),
            )
          : null,
        mapName !== undefined &&
          React.createElement(
            'tr',
            null,
            React.createElement('td', null, strings.get('GUI:Map'), ':'),
            React.createElement('td', null, mapName),
          ),
        players &&
          React.createElement(
            'tr',
            null,
            React.createElement('td', null, strings.get('GUI:Players'), ':'),
            React.createElement(
              'td',
              null,
              players.map((player, index) =>
                React.createElement(
                  React.Fragment,
                  {
                    key: player.name,
                  },
                  index ? ', ' : '',
                  React.createElement(
                    'span',
                    {
                      style: {
                        color: player.color,
                      },
                    },
                    formatDisplayNickname(player.name),
                  ),
                ),
              ),
            ),
          ),
        durationSeconds !== undefined &&
          React.createElement(
            'tr',
            null,
            React.createElement('td', null, strings.get('GUI:Duration'), ':'),
            React.createElement('td', null, formatTimeDuration(durationSeconds)),
          ),
      ),
    ),
  );
export { __export_ReplayDetailsPane as ReplayDetailsPane };
