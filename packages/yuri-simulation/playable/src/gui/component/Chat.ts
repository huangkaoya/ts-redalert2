import classNames from 'classnames';
import React from 'react';
import { ChatHistory } from '../chat/ChatHistory';
import { ChatMessageFormat } from '../chat/ChatMessageFormat';
import { ChatMessage, ChatRecipientType } from '../../network/chat/ChatMessage';
import { CONTENT_SAFETY_CHAT_NOTICE, isContentSafetyMode } from '../../util/contentSafety';
import { ChatInput } from './ChatInput';
import type { ChatInputHandle, ChatInputProps } from './ChatInput';

export interface ChatUserMessage extends ChatMessage {
  operator?: boolean;
  untrustedContent?: boolean;
}

export interface ChatSystemMessage {
  text: string;
  untrustedContent?: boolean;
  from?: undefined;
  to?: undefined;
}

export type ChatDisplayMessage = ChatUserMessage | ChatSystemMessage;

export interface ChatTooltips {
  input?: string;
  output?: string;
  button?: string;
}

export interface ChatProps {
  messages: ChatDisplayMessage[];
  tooltips?: ChatTooltips;
  strings: StringLookup;
  chatHistory?: InstanceType<typeof ChatHistory>;
  channels: string[];
  localUsername: string;
  userColors?: ReadonlyMap<string, string>;
  onSendMessage: ChatInputProps['onSubmit'];
  onCancelMessage?: ChatInputProps['onCancel'];
}

const recipientTypeClass = new Map<ChatRecipientType, string>([
  [ChatRecipientType.Channel, 'type-channel'],
  [ChatRecipientType.Page, 'type-page'],
  [ChatRecipientType.Whisper, 'type-whisper'],
]);

function isChatUserMessage(message: ChatDisplayMessage): message is ChatUserMessage {
  return message.from !== undefined;
}

export class Chat extends React.Component<ChatProps> {
  private messageList: HTMLElement | null = null;
  private textBox: ChatInputHandle | null = null;
  private prevMessageCount = 0;
  private prevOldestMessage: ChatDisplayMessage | undefined;
  private prevScrollHeight: number | undefined;

  render(): React.ReactElement {
    const { messages, tooltips, strings, chatHistory, channels } = this.props;
    const safetyMode = isContentSafetyMode();
    const visibleMessages = safetyMode
      ? [
          { text: CONTENT_SAFETY_CHAT_NOTICE } as ChatSystemMessage,
          ...messages.filter((message) => {
            if (!isChatUserMessage(message)) return message.text !== CONTENT_SAFETY_CHAT_NOTICE;
            return message.to?.type === ChatRecipientType.Whisper;
          }),
        ]
      : messages;
    return React.createElement(
      'div',
      {
        className: 'chat-wrapper',
      },
      React.createElement(
        'div',
        {
          className: 'messages',
          ref: (element) => (this.messageList = element),
          'data-r-tooltip': tooltips?.output,
        },
        visibleMessages.map((message, index) => this.renderMessage(message, index)),
      ),
      React.createElement(
        'div',
        {
          className: 'new-message-wrapper',
        },
        React.createElement(ChatInput, {
          ref: (element) => {
            this.textBox = element;
          },
          chatHistory,
          channels,
          className: 'new-message',
          tooltip: tooltips?.input,
          strings,
          onSubmit: (submission) => {
            if (isContentSafetyMode() && submission.recipient.type !== ChatRecipientType.Whisper) return;
            this.props.onSendMessage(submission);
          },
          onCancel: this.props.onCancelMessage,
        }),
        React.createElement('button', {
          className: 'icon-button send-message-button',
          'data-r-tooltip': tooltips?.button,
          onClick: () => this.textBox!.send(),
        }),
      ),
    );
  }

  componentDidUpdate(): void {
    if (this.props.messages[0] === this.prevOldestMessage && this.props.messages.length === this.prevMessageCount) return;
    this.prevMessageCount = this.props.messages.length;
    this.prevOldestMessage = this.props.messages[0];
    const scrollHeight = this.messageList!.scrollHeight;
    const clientHeight = this.messageList!.clientHeight;
    if (
      scrollHeight !== this.prevScrollHeight &&
      (!this.prevScrollHeight || Math.abs(this.messageList!.scrollTop - (this.prevScrollHeight - clientHeight)) <= 1)
    ) {
      this.messageList!.scrollTop = scrollHeight - clientHeight;
    }
    this.prevScrollHeight = scrollHeight;
  }

  private renderMessage(message: ChatDisplayMessage, index: number): React.ReactElement {
    const formatter = new ChatMessageFormat(this.props.strings, this.props.localUsername, this.props.userColors);
    if (isChatUserMessage(message)) {
      const prefix = formatter.formatPrefixHtml(message, (username) => {
        if (this.props.chatHistory && message.to.type !== ChatRecipientType.Page) {
          this.props.chatHistory.lastComposeTarget.value = {
            type: ChatRecipientType.Whisper,
            name: username,
          };
        }
      });
      const content = formatter.formatTextHtml(message.text, false);
      return React.createElement(
        'div',
        {
          key: index,
          className: classNames('message', recipientTypeClass.get(message.to.type), {
            'operator-message': message.operator,
          }),
        },
        React.createElement(React.Fragment, null, React.createElement('span', null, prefix), ' ', content),
      );
    }

    return React.createElement(
      'div',
      {
        key: index,
        className: 'message',
      },
      formatter.formatTextHtml(message.text, !message.untrustedContent),
    );
  }
}
