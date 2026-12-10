import React, { useEffect, useState } from 'react';
import { MapList } from '../../../../../engine/MapList';
import { Chat, type ChatDisplayMessage, type ChatProps } from '../../../../component/Chat';
import { ChannelUser, type ChannelUserMenuItem } from '../../../../component/ChannelUser';
import { Image } from '../../../../component/Image';
import { List, ListHeader, ListItem } from '../../../../component/List';
import { ChatHistory } from '../../../../chat/ChatHistory';
import { RankIndicator } from '../../lobby/component/RankIndicator';
import type { WolGameListEntry, WolUser } from '../../../../../network/WolConnection';
import { ChatRecipientType } from '../../../../../network/chat/ChatMessage';
import type { PlayerProfile } from '../../../../../network/ladder/PlayerProfile';
import {
  CONTENT_SAFETY_CUSTOM_MAP_LABEL,
  getSafeRoomDescription,
  isContentSafetyMode,
} from '../../../../../util/contentSafety';
import { formatDisplayNickname } from '../../../../../util/nicknameCodec';

type GameBrowserMapList = Pick<InstanceType<typeof MapList>, 'getByName'>;

export interface GameBrowserProps {
  strings: StringLookup;
  messages: ChatDisplayMessage[];
  chatHistory: InstanceType<typeof ChatHistory>;
  channels?: string[];
  localUsername: string;
  users: WolUser[];
  games: WolGameListEntry[];
  playerProfiles: ReadonlyMap<string, PlayerProfile>;
  mapList: GameBrowserMapList;
  onSendMessage: ChatProps['onSendMessage'];
  onRefreshClick(): void;
  onSelectGame(game: WolGameListEntry | undefined): void;
  onDoubleClickGame(game: WolGameListEntry): void;
}

interface GameListProps {
  games: WolGameListEntry[];
  selectedGame: WolGameListEntry | undefined;
  mapList: GameBrowserMapList;
  onClickGame(game: WolGameListEntry | undefined): void;
  onDoubleClickGame(game: WolGameListEntry): void;
  tooltip: string;
  strings: StringLookup;
  playerProfiles: ReadonlyMap<string, PlayerProfile>;
}

interface GameListItemProps {
  game: WolGameListEntry;
  uiMapName: string;
  customMap: boolean;
  selected: boolean;
  tooltip: string;
  ping: number;
  hostProfile: PlayerProfile | undefined;
  strings: StringLookup;
  onClick(game: WolGameListEntry): void;
  onDoubleClick(game: WolGameListEntry): void;
}

export const GameBrowser = (props: GameBrowserProps): React.ReactElement => {
  const [selectedGame, setSelectedGame] = useState<WolGameListEntry | undefined>(undefined);
  const [playerQuery, setPlayerQuery] = useState('');
  const playerMenuItems: ChannelUserMenuItem[] = [
    {
      label: props.strings.get('GUI:PlayerMenuMessage'),
      onClick: (user) => {
        props.chatHistory.lastComposeTarget.value = {
          type: ChatRecipientType.Whisper,
          name: user.name,
        };
      },
    },
  ];
  const query = playerQuery.trim().toLowerCase();
  const visibleUsers = query
    ? props.users.filter((user) => {
        const wireName = user.name.toLowerCase();
        const displayName = formatDisplayNickname(user.name).toLowerCase();
        return wireName.includes(query) || displayName.includes(query);
      })
    : props.users;
  const onSelectGame = (game: WolGameListEntry | undefined): void => {
    setSelectedGame(game);
    props.onSelectGame(game);
  };

  useEffect(() => {
    if (selectedGame && !props.games.find((game) => game.name === selectedGame.name)) onSelectGame(undefined);
  }, [props.games]);

  const strings = props.strings;
  return React.createElement(
    'div',
    { className: 'gamebrowser-wrapper' },
    React.createElement(
      'div',
      { className: 'gamebrowser-top' },
      React.createElement(
        'div',
        { className: 'games' },
        React.createElement(
          'div',
          { className: 'games-header' },
          React.createElement('button', {
            className: 'icon-button refresh-button',
            onClick: props.onRefreshClick,
            'data-r-tooltip': strings.get('STT:WOLLobbyRefreshChannels'),
          }),
          React.createElement('span', { className: 'games-label' }, strings.get('GUI:OpenGames')),
        ),
        React.createElement(GameList, {
          games: props.games,
          selectedGame,
          mapList: props.mapList,
          onClickGame: onSelectGame,
          onDoubleClickGame: (game) => {
            onSelectGame(game);
            props.onDoubleClickGame(game);
          },
          tooltip: strings.get('STT:LobbyListGames'),
          strings,
          playerProfiles: props.playerProfiles,
        }),
      ),
    ),
    React.createElement(
      'div',
      { className: 'gamebrowser-bottom' },
      React.createElement(Chat, {
        strings,
        messages: props.messages,
        channels: props.channels ?? [],
        chatHistory: props.chatHistory,
        localUsername: props.localUsername,
        onSendMessage: props.onSendMessage,
        tooltips: {
          input: strings.get('STT:LobbyEditInput'),
          output: strings.get('STT:LobbyEditOutput'),
          button: strings.get('STT:EmoteButton'),
        },
      }),
      React.createElement(
        'div',
        { className: 'players-column' },
        React.createElement('input', {
          className: 'players-search',
          type: 'text',
          value: playerQuery,
          placeholder: '搜索玩家',
          'aria-label': '搜索玩家',
          onChange: (event: React.ChangeEvent<HTMLInputElement>) => setPlayerQuery(event.target.value),
        }),
        React.createElement(
          List,
          { className: 'players-list', tooltip: strings.get('STT:LobbyListUsers') },
          visibleUsers.map((user) =>
            React.createElement(ChannelUser, {
              key: user.name,
              user,
              playerProfile: props.playerProfiles.get(user.name),
              strings,
              localUsername: props.localUsername,
              menuItems: playerMenuItems,
            }),
          ),
        ),
      ),
    ),
  );
};

const GameList = ({
  games,
  selectedGame,
  onClickGame,
  onDoubleClickGame,
  tooltip,
  strings,
  playerProfiles,
  mapList,
}: GameListProps): React.ReactElement =>
  React.createElement(
    React.Fragment,
    null,
    React.createElement(
      ListHeader,
      { className: 'game game-list-header' },
      React.createElement(
        'span',
        { className: 'game-flags' },
        React.createElement('span', { className: 'game-type' }),
        React.createElement('span', { className: 'game-pass-locked' }),
        React.createElement('span', { className: 'game-obs' }),
      ),
      React.createElement('span', { className: 'game-map' }, strings.get('GUI:Map')),
      React.createElement('span', { className: 'game-name' }, strings.get('GUI:RoomDesc')),
      React.createElement('span', { className: 'game-players' }, '👤'),
      React.createElement('span', { className: 'game-host' }, strings.get('GUI:HostName')),
      React.createElement('span', { className: 'game-ping' }, strings.get('GUI:Ping')),
    ),
    React.createElement(
      List,
      { className: 'games-list', tooltip },
      games.map((game) => {
        const ping = game.hostPing;
        const hostProfile = playerProfiles.get(game.hostName);
        const rank = hostProfile?.rank;
        const map = mapList.getByName(game.mapName);
        const uiMapName =
          (!map?.official && isContentSafetyMode()
            ? CONTENT_SAFETY_CUSTOM_MAP_LABEL
            : !map?.official && game.hostMuted
              ? strings.get('GUI:CustomMap')
              : map?.getFullMapTitle(strings)) || game.mapName;
        return React.createElement(GameListItem, {
          key: game.name,
          game,
          uiMapName,
          customMap: !map?.official,
          ping,
          hostProfile,
          tooltip: [
            ...(game.modName ? ['' + strings.get('GUI:GameMod', game.modName)] : []),
            strings.get('TXT_MAP', uiMapName),
            ping ? strings.get('WOL:GamePing', ping) : strings.get('TXT_UNKNOWN_PING'),
            ...(rank !== undefined ? [strings.get('TXT_HOST_RANK') + ' ' + rank] : []),
          ].join(', '),
          selected: game.name === selectedGame?.name,
          strings,
          onClick: onClickGame,
          onDoubleClick: onDoubleClickGame,
        });
      }),
    ),
  );

const GameListItem = ({
  game,
  uiMapName,
  customMap,
  selected,
  tooltip,
  ping,
  hostProfile,
  strings,
  onClick,
  onDoubleClick,
}: GameListItemProps): React.ReactElement =>
  React.createElement(
    ListItem,
    {
      key: game.name,
      className: 'game',
      selected,
      disabled: !!game.resLocked,
      tooltip,
      onClick: () => {
        if (!game.resLocked) onClick(game);
      },
      onDoubleClick: () => {
        if (!game.resLocked) onDoubleClick(game);
      },
    },
    React.createElement(
      'span',
      { className: 'game-flags' },
      React.createElement(
        'span',
        {
          className: 'game-type',
          title:
            game.modName || !customMap
              ? '' + strings.get('GUI:GameMod', game.modName || strings.get('GUI:Official'))
              : '' + strings.get('GUI:CustomMap'),
        },
        game.modName || customMap
          ? React.createElement(Image, { src: 'settings.png' })
          : React.createElement(Image, { src: game.tournament ? 'woltrny.pcx' : 'gt18.pcx' }),
      ),
      React.createElement(
        'span',
        { className: 'game-pass-locked' },
        game.passLocked ? React.createElement(Image, { src: 'wolpriv.pcx' }) : null,
      ),
      React.createElement(
        'span',
        { className: 'game-obs' },
        game.observable ? React.createElement(Image, { src: 'wolob.pcx' }) : null,
      ),
    ),
    React.createElement('span', { className: 'game-map', title: uiMapName }, uiMapName),
    (() => {
      const safeDescription = getSafeRoomDescription(game.description, game.hostMuted);
      return React.createElement('span', { className: 'game-name', title: safeDescription }, safeDescription);
    })(),
    React.createElement(
      'span',
      { className: 'game-players' },
      game.maxPlayers ? game.humanPlayers + game.aiPlayers + '/' + (game.maxPlayers - (game.observable ? 1 : 0)) : '?/?',
    ),
    React.createElement(
      'span',
      { className: 'game-host' },
      formatDisplayNickname(game.hostName),
      hostProfile !== undefined && React.createElement(RankIndicator, { playerProfile: hostProfile, strings }),
    ),
    React.createElement(
      'span',
      { className: 'game-ping' },
      ping
        ? React.createElement('meter', {
            value: ping,
            max: 300,
            low: 100,
            high: 250,
            optimum: 0,
            title: ping + 'ms',
          })
        : null,
    ),
  );
