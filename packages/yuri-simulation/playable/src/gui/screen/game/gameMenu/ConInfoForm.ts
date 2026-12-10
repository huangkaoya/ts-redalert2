import React from 'react';
import { OBS_COUNTRY_NAME } from '../../../../game/gameopts/constants';
import type { LoadInfo } from '../../../../network/gameopt/LoadInfoParser';
import { PlayerConnectionStatus } from '../../../../network/gamestate/PlayerConnectionStatus';
import { CON_INFO_THRESH_MILLIS, LAG_STATE_THRESH_MILLIS, RECIPIENT_ALL, RECIPIENT_TEAM, TURN_TIMEOUT_MILLIS } from '../../../../network/gservConfig';
import { Chat, type ChatDisplayMessage } from '../../../component/Chat';
import type { ChatInputSubmission } from '../../../component/ChatInput';
import { CountryIcon } from '../../../component/CountryIcon';
import { formatDisplayNickname } from '../../../../util/nicknameCodec';
import type { ChatHistory } from '../../../chat/ChatHistory';

interface ConInfoPlayer {
  name: string;
  isAi: boolean;
  color: {
    asHexString(): string;
  };
  country: {
    name: string;
  } | undefined;
}

export interface ConInfoFormProps {
  strings: StringLookup;
  conInfos: LoadInfo[] | undefined;
  players: ConInfoPlayer[];
  localPlayer: ConInfoPlayer;
  messages: ChatDisplayMessage[];
  chatHistory: InstanceType<typeof ChatHistory>;
  onSendMessage(message: ChatInputSubmission): void;
}

let __export_ConInfoForm: (props: ConInfoFormProps) => React.ReactElement;
__export_ConInfoForm = ({ strings, conInfos, players, localPlayer, messages, chatHistory, onSendMessage }) => {
  const [timeAllowed, setTimeAllowed] = React.useState(() =>
    Math.floor((TURN_TIMEOUT_MILLIS - LAG_STATE_THRESH_MILLIS - CON_INFO_THRESH_MILLIS) / 1e3),
  );
  return (
    React.useEffect(() => {
      const interval = setInterval(() => setTimeAllowed(Math.max(0, timeAllowed - 1)), 1e3);
      return () => clearInterval(interval);
    }, [timeAllowed]),
    React.createElement(
      'div',
      {
        className: 'con-info-form',
      },
      React.createElement(
        'div',
        {
          className: 'con-info-form-content',
        },
        React.createElement(
          'table',
          null,
          React.createElement(
            'thead',
            null,
            React.createElement(
              'tr',
              null,
              React.createElement('th', null),
              React.createElement(
                'th',
                {
                  className: 'player-name',
                },
                strings.get('GUI:Player'),
              ),
              React.createElement(
                'th',
                {
                  className: 'player-ping',
                },
                strings.get('GUI:Ping'),
              ),
              React.createElement(
                'th',
                {
                  className: 'player-time',
                },
                strings.get('GUI:Time'),
              ),
            ),
          ),
          React.createElement(
            'tbody',
            null,
            players
              .filter((player) => !player.isAi)
              .map((player) => {
                const conInfo = conInfos?.find((entry) => entry.name === player.name);
                return React.createElement(
                  'tr',
                  {
                    key: player.name,
                    style: {
                      color: player.color.asHexString(),
                      opacity: conInfo && conInfo.status !== PlayerConnectionStatus.Connected ? 0.5 : 1,
                    },
                  },
                  React.createElement(
                    'td',
                    null,
                    React.createElement(CountryIcon, {
                      country: player.country ? player.country.name : OBS_COUNTRY_NAME,
                    }),
                  ),
                  React.createElement(
                    'td',
                    {
                      className: 'player-name',
                    },
                    formatDisplayNickname(player.name),
                  ),
                  React.createElement(
                    'td',
                    {
                      className: 'player-ping',
                    },
                    React.createElement('meter', {
                      value: conInfo?.ping ?? 1e3,
                      max: 1e3,
                      low: 150,
                      high: 500,
                      optimum: 0,
                    }),
                  ),
                  React.createElement(
                    'td',
                    {
                      className: 'player-time',
                    },
                    conInfo ? Math.floor(conInfo.lagAllowanceMillis / 1e3) : void 0,
                  ),
                );
              }),
          ),
        ),
      ),
      React.createElement(
        'div',
        {
          className: 'con-info-form-footer',
        },
        React.createElement(
          'div',
          {
            className: 'time-allowed',
          },
          strings.get('TXT_TIME_ALLOWED', timeAllowed),
        ),
        React.createElement(
          'div',
          {
            className: 'chat',
          },
          React.createElement(Chat, {
            strings,
            messages,
            channels: [RECIPIENT_ALL, RECIPIENT_TEAM],
            chatHistory,
            userColors: new Map(players.map((player) => [player.name, player.color.asHexString()])),
            localUsername: localPlayer.name,
            onSendMessage,
          }),
        ),
      ),
    )
  );
};
export { __export_ConInfoForm as ConInfoForm };
