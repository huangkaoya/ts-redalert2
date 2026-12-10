import React from 'react';
import { ChatRecipientType } from '../../network/chat/ChatMessage';
import type { ChatRecipient } from '../../network/chat/ChatMessage';
import { RECIPIENT_ALL, RECIPIENT_TEAM } from '../../network/gservConfig';
import { CONTENT_SAFETY_CHAT_NOTICE, isContentSafetyMode } from '../../util/contentSafety';
import type { ChatHistoryInstance } from '../chat/ChatHistory';

export const IMPLICIT_CHANNEL_NAME = '';

export interface ChatInputSubmission {
  recipient: ChatRecipient;
  value: string;
}

export interface ChatInputHandle {
  send(): void;
}

export interface ChatInputProps {
  chatHistory?: ChatHistoryInstance;
  channels: string[];
  strings: StringLookup;
  className?: string;
  tooltip?: string;
  forceColor?: string;
  noCycleHint?: boolean;
  submitEmpty?: boolean;
  disabled?: boolean;
  placeholderOverride?: string;
  onKeyDown?(event: React.KeyboardEvent<HTMLInputElement>): void;
  onKeyUp?(event: React.KeyboardEvent<HTMLInputElement>): void;
  onBlur?(): void;
  onCancel?(isEmpty: boolean): void;
  onSubmit(message: ChatInputSubmission): void;
}

function ChatInputImpl(
  {
    chatHistory,
    channels,
    strings,
    className,
    tooltip,
    forceColor,
    noCycleHint,
    submitEmpty,
    disabled,
    placeholderOverride,
    onKeyDown,
    onKeyUp,
    onBlur,
    onCancel,
    onSubmit,
  }: ChatInputProps,
  ref: React.ForwardedRef<ChatInputHandle>,
): React.ReactElement {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [targets, setTargets] = React.useState<ChatRecipient[]>(() => getTargets());
  const [target, setTarget] = React.useState<ChatRecipient>(() => {
    const rememberedTarget = chatHistory?.lastComposeTarget.value;
    return isTargetAllowed(rememberedTarget)
      ? rememberedTarget
      : {
          type: ChatRecipientType.Channel,
          name: channels[0] ?? IMPLICIT_CHANNEL_NAME,
        };
  });
  const [lastKey, setLastKey] = React.useState<string | undefined>();
  const [lastMessage, setLastMessage] = React.useState<string | undefined>();
  const [isFocused, setFocused] = React.useState(!1);
  const [isCycling, setCycling] = React.useState(!1);
  const safetyLocksChannel = isContentSafetyMode() && target.type !== ChatRecipientType.Whisper;
  const inputDisabled = Boolean(disabled) || safetyLocksChannel;

  function getTargets(): ChatRecipient[] {
    const recipients = (channels.length ? channels : [IMPLICIT_CHANNEL_NAME]).map((name) => ({
      type: ChatRecipientType.Channel,
      name,
    }));
    const lastWhisperFrom = chatHistory?.lastWhisperFrom.value;
    const lastWhisperTo = chatHistory?.lastWhisperTo.value;
    if (lastWhisperFrom)
      recipients.push({
        type: ChatRecipientType.Whisper,
        name: lastWhisperFrom,
      });
    if (lastWhisperTo && lastWhisperTo !== lastWhisperFrom)
      recipients.push({
        type: ChatRecipientType.Whisper,
        name: lastWhisperTo,
      });
    return recipients;
  }

  function isTargetAllowed(candidate: ChatRecipient | undefined): candidate is ChatRecipient {
    return !!candidate && (candidate.type !== ChatRecipientType.Channel || channels.includes(candidate.name));
  }

  function setComposeTarget(nextTarget: ChatRecipient): void {
    (chatHistory && (chatHistory.lastComposeTarget.value = nextTarget), setTarget(nextTarget));
  }

  React.useEffect(() => {
    if (!inputDisabled) inputRef.current?.focus();
  }, [inputDisabled]);
  React.useEffect(() => {
    isTargetAllowed(target) ||
      setTarget({
        type: ChatRecipientType.Channel,
        name: channels[0] ?? IMPLICIT_CHANNEL_NAME,
      });
  }, [channels]);
  React.useEffect(() => {
    if (!chatHistory) return;
    const handleTargetChange = (nextTarget: ChatRecipient) => {
      target !== nextTarget && isTargetAllowed(nextTarget) && (setTarget(nextTarget), inputRef.current?.focus());
    };
    const updateTargets = () => {
      setTargets(getTargets());
    };
    chatHistory.lastComposeTarget.onChange.subscribe(handleTargetChange);
    chatHistory.lastWhisperFrom.onChange.subscribe(updateTargets);
    chatHistory.lastWhisperTo.onChange.subscribe(updateTargets);
    return () => {
      (chatHistory.lastComposeTarget.onChange.unsubscribe(handleTargetChange),
        chatHistory.lastWhisperFrom.onChange.unsubscribe(updateTargets),
        chatHistory.lastWhisperTo.onChange.unsubscribe(updateTargets));
    };
  }, [target, chatHistory, channels]);
  React.useImperativeHandle(
    ref,
    () => ({
      send() {
        if (inputDisabled) return;
        const input = inputRef.current;
        if (!input) return;
        const value = input.value;
        value.length && (onSubmit({ recipient: target, value }), (input.value = ''), input.focus(), setLastMessage(value));
      },
    }),
    [target, inputDisabled],
  );

  const recipientLabel = (() => {
    if (inputDisabled) return '';
    if (target.type === ChatRecipientType.Channel)
      return target.name === RECIPIENT_TEAM ? strings.get('TS:ToAllies') : target.name === RECIPIENT_ALL ? strings.get('TS:ToAll') : '';
    if (target.type === ChatRecipientType.Whisper) return strings.get('TS:To', target.name);
    throw new Error(`Recipient type ${target.type} not implemented`);
  })();
  const placeholder = safetyLocksChannel
    ? CONTENT_SAFETY_CHAT_NOTICE
    : (placeholderOverride ??
      (!noCycleHint && isFocused && !isCycling && (1 < targets.length || target.type === ChatRecipientType.Whisper)
        ? strings.get('TS:ChatCycleHint', 'Tab')
        : undefined));

  return React.createElement(
    'div',
    { className },
    recipientLabel && React.createElement('label', { style: { color: forceColor } }, recipientLabel),
    React.createElement('input', {
      type: 'text',
      autoComplete: 'off',
      spellCheck: !1,
      ref: inputRef,
      maxLength: 128,
      disabled: inputDisabled,
      readOnly: inputDisabled,
      'data-r-tooltip': tooltip,
      placeholder,
      style: { color: forceColor },
      onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (inputDisabled) return;
        ('Tab' === event.key && event.preventDefault(), event.repeat || setLastKey(event.key), onKeyDown?.(event));
      },
      onKeyUp: (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (inputDisabled) return;
        const input = event.target as HTMLInputElement;
        if ('Enter' === event.key) {
          if ('Enter' === lastKey && (input.value.length || submitEmpty)) {
            const value = input.value;
            onSubmit({ recipient: target, value });
            value.length && ((input.value = ''), setLastMessage(value));
          }
        } else if ('Tab' === event.key) {
          if ('Tab' === lastKey && (1 !== targets.length || targets[0].name !== target.name)) {
            let targetIndex = targets.findIndex((candidate) => candidate.type === target.type && candidate.name === target.name);
            targetIndex = -1 === targetIndex ? 0 : (targetIndex + 1) % targets.length;
            const nextTarget = targets[targetIndex];
            (setCycling(!0), setComposeTarget(nextTarget));
          }
        } else if ('ArrowUp' === event.key && lastMessage) input.value = lastMessage;
        else 'Escape' === event.key && 'Process' !== lastKey && (onCancel?.(0 === input.value.length), (input.value = ''));
        onKeyUp?.(event);
      },
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
        const value = event.target.value;
        const whisperMatch = value.match(/^\/(?:page|whisper|w|msg|m) ([A-Za-z0-9-_']+) /i);
        if (whisperMatch) {
          setComposeTarget({
            type: ChatRecipientType.Whisper,
            name: whisperMatch[1],
          });
          event.target.value = '';
        }
        const replyMatch = value.match(/^\/r(eply)? /i);
        if (replyMatch) {
          chatHistory?.lastWhisperFrom.value !== undefined &&
            setComposeTarget({
              type: ChatRecipientType.Whisper,
              name: chatHistory.lastWhisperFrom.value,
            });
          event.target.value = '';
        }
        whisperMatch || replyMatch || placeholder === undefined || setCycling(!0);
      },
      onFocus: () => {
        setFocused(!0);
      },
      onBlur: () => {
        (setFocused(!1), onBlur?.());
      },
    }),
  );
}

export const ChatInput = React.forwardRef(ChatInputImpl);
