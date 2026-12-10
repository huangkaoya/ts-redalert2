import React from 'react';
import { RECIPIENT_ALL, RECIPIENT_TEAM } from '../../../../../network/gservConfig';
import type { ChatHistoryInstance } from '../../../../chat/ChatHistory';
import { ChatInput } from '../../../../component/ChatInput';
import type { ChatInputProps, ChatInputSubmission } from '../../../../component/ChatInput';
import type { MessageListState } from './viewmodel/MessageList';

interface HudChatProps {
  messageList: MessageListState;
  chatHistory: ChatHistoryInstance;
  strings: StringLookup;
  onSubmit(message: ChatInputSubmission): void;
  onCancel(): void;
}

let __export_HudChat: React.FunctionComponent<HudChatProps>;
__export_HudChat = ({ messageList, chatHistory, strings, onSubmit, onCancel }) => {
  if (!messageList.isComposing) return null;
  const forceColor = messageList.localPlayer?.color.asHexString() ?? 'white';
  return React.createElement(ChatInput, {
    chatHistory,
    channels: [RECIPIENT_ALL, RECIPIENT_TEAM],
    className: 'game-chat-input',
    forceColor,
    noCycleHint: !0,
    submitEmpty: !0,
    strings,
    onKeyDown: (event) => {
      ('Escape' === event.key && event.preventDefault(), event.stopPropagation(), event.nativeEvent.stopImmediatePropagation());
    },
    onKeyUp: (event) => {
      (event.stopPropagation(), event.nativeEvent.stopImmediatePropagation());
    },
    onSubmit: (message) => {
      message.value.length ? onSubmit(message) : onCancel();
    },
    onCancel,
    onBlur: onCancel,
  });
};
export { __export_HudChat as HudChat };
