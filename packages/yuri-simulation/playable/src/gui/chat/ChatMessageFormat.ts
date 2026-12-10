import React from 'react';
import { ChatMessage, ChatRecipientType } from '../../network/chat/ChatMessage';
import { RECIPIENT_TEAM } from '../../network/gservConfig';
import { formatDisplayNickname } from '../../util/nicknameCodec';
import { ReactFormat } from '../ReactFormat';

export class ChatMessageFormat {
  constructor(
    private readonly strings: StringLookup,
    private readonly localUsername: string,
    private readonly userColors?: ReadonlyMap<string, string>,
  ) {}

  formatPrefixPlain(message: ChatMessage): string {
    const fromDisplay = formatDisplayNickname(message.from);
    if (message.to.type === ChatRecipientType.Channel) {
      return message.to.name === RECIPIENT_TEAM
        ? this.strings.get('TS:ChatFromAllies', fromDisplay)
        : this.strings.get('TS:ChatFrom', fromDisplay);
    }
    if (message.to.type === ChatRecipientType.Page) return this.strings.get('TS:PageFrom', fromDisplay);
    if (message.to.type !== ChatRecipientType.Whisper) throw new Error('Unknown message type ' + message.to.type);
    return message.from === this.localUsername
      ? this.strings.get('TS:To', formatDisplayNickname(message.to.name))
      : this.strings.get('TXT_FROM', fromDisplay);
  }

  formatPrefixHtml(message: ChatMessage, onUserClick?: (username: string) => void): React.ReactElement {
    const placeholder = '{user}';
    const username =
      message.to.type === ChatRecipientType.Whisper && message.from === this.localUsername ? message.to.name : message.from;
    let formattedUsername: React.ReactNode = formatDisplayNickname(username);
    let timestamp: string | undefined;

    if (message.to.type !== ChatRecipientType.Page) {
      const color = this.userColors?.get(message.from);
      if (color !== undefined) {
        formattedUsername = React.createElement('span', { style: { color } }, formattedUsername);
      }
      if (onUserClick) {
        const [prefix, suffix] = this.strings.get('TS:ChatUserLink', placeholder).split(placeholder);
        formattedUsername = React.createElement(
          'span',
          {
            className: 'user-link',
            onClick: () => onUserClick(username),
          },
          prefix,
          formattedUsername,
          suffix,
        );
      }
      timestamp =
        this.strings.get(
          'TS:ChatTimestamp',
          message.time.toLocaleTimeString(undefined, {
            timeStyle: 'short',
          }),
        ) + ' ';
    }

    let format: string;
    if (message.to.type === ChatRecipientType.Channel) {
      format =
        message.to.name === RECIPIENT_TEAM
          ? this.strings.get('TS:ChatFromAllies', placeholder)
          : this.strings.get('TS:ChatFrom', placeholder);
    } else if (message.to.type === ChatRecipientType.Page) {
      format = this.strings.get('TS:PageFrom', placeholder);
    } else {
      if (message.to.type !== ChatRecipientType.Whisper) throw new Error('Unknown message type ' + message.to.type);
      format =
        message.from === this.localUsername
          ? this.strings.get('TS:To', placeholder)
          : this.strings.get('TXT_FROM', placeholder);
    }
    const [prefix, suffix] = format.split(placeholder);
    return React.createElement(React.Fragment, null, timestamp, prefix, formattedUsername, suffix);
  }

  formatTextHtml(text: string, formatUrls: boolean): string | React.ReactElement {
    return formatUrls ? ReactFormat.formatUrls(text) : text;
  }
}
