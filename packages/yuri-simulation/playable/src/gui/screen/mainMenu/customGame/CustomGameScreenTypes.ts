import type { HtmlReactElement } from '../../../HtmlReactElement';
import type { ChatDisplayMessage } from '../../../component/Chat';
import type { GameBrowserProps } from './component/GameBrowser';
import type { WolChannelEvent, WolChannelUsers, WolConnection, WolGameListEntry, WolUser } from '../../../../network/WolConnection';
import type { WolService } from '../../../../network/WolService';
import type { WLadderService } from '../../../../network/ladder/WLadderService';

export type CustomGameConnection = Pick<
  WolConnection,
  | 'getCurrentUser'
  | 'getServerName'
  | 'getProtocolDiagnostics'
  | 'isOpen'
  | 'joinChannel'
  | 'leaveChannel'
  | 'listGames'
  | 'partyInviteUnavailable'
  | 'sendChatMessage'
  | 'onChannelUsers'
  | 'onChatMessage'
  | 'onClose'
  | 'onJoinChannel'
  | 'onLeaveChannel'
  | 'onPartyUpdate'
>;

export type CustomGameWolService = Pick<WolService, 'closeWolConnection' | 'getConfig' | 'onWolConnectionLost'>;
export type CustomGameLadderService = Pick<WLadderService, 'getUrl' | 'listSearch'>;
export type CustomGameBrowser = Pick<HtmlReactElement<GameBrowserProps>, 'applyOptions' | 'refresh'>;
export type CustomGameMapList = GameBrowserProps['mapList'];

export interface CustomGameServerRegions {
  getSize(): number;
}

export interface CustomGameErrorHandler {
  handle(error: unknown, message: string, onDismiss: () => void): void;
}

export interface CustomGameEnterParams {
  messages?: ChatDisplayMessage[];
}

export type { CustomGameConnection as Connection, WolChannelEvent, WolChannelUsers };
