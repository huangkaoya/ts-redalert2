import * as React from 'react';
import { Chat, type ChatDisplayMessage, type ChatProps } from '../../../../component/Chat';
import { List } from '../../../../component/List';
import { ChannelUser } from '../../../../component/ChannelUser';
import { ChatRecipientType } from '../../../../../network/chat/ChatMessage';
import type { WolUser } from '../../../../../network/WolConnection';
import type { PlayerProfile } from '../../../../../network/ladder/PlayerProfile';
import type { MainMenuStrings } from '../../MainMenuScreenTypes';
import { formatDisplayNickname } from '../../../../../util/nicknameCodec';

export interface QuickGameChatProps {
  channels: string[] | undefined;
  chatHistory: NonNullable<ChatProps['chatHistory']>;
  inviteToTeamDisabled?: boolean;
  localUsername: string;
  messages: ChatDisplayMessage[];
  onInviteToTeam: ((user: WolUser) => void) | undefined;
  onSendMessage: ChatProps['onSendMessage'];
  playerProfiles: ReadonlyMap<string, PlayerProfile>;
  strings: MainMenuStrings;
  users: WolUser[];
}

let __export_QuickGameChat: (props: QuickGameChatProps) => React.ReactElement;
__export_QuickGameChat = ({
  strings,
  messages,
  channels,
  localUsername,
  users,
  chatHistory,
  playerProfiles,
  onSendMessage,
  onInviteToTeam,
  inviteToTeamDisabled,
}) => {
  const [playerQuery, setPlayerQuery] = React.useState('');
  const query = playerQuery.trim().toLowerCase();
  const visibleUsers = query
    ? users.filter((user) =>
        user.name.toLowerCase().includes(query) || formatDisplayNickname(user.name).toLowerCase().includes(query),
      )
    : users;
  const menuItems: Array<{ label: string; onClick: (user: WolUser) => void }> = [
    {
      label: strings.get('GUI:PlayerMenuMessage'),
      onClick: (user: WolUser) => {
        chatHistory.lastComposeTarget.value = {
          type: ChatRecipientType.Whisper,
          name: user.name,
        };
      },
    },
  ];
  if (onInviteToTeam && !inviteToTeamDisabled) {
    menuItems.push({
      label: strings.get('GUI:PlayerMenuInvite'),
      onClick: onInviteToTeam,
    });
  }
  return React.createElement(
    React.Fragment,
    null,
    React.createElement(Chat, {
      strings,
      messages,
      channels: channels ?? [],
      chatHistory,
      localUsername,
      onSendMessage,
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
        visibleUsers.map((user) => React.createElement(ChannelUser, {
          key: user.name,
          user,
          playerProfile: playerProfiles.get(user.name),
          strings,
          localUsername,
          menuItems,
        })),
      ),
    ),
  );
};
export { __export_QuickGameChat as QuickGameChat };
