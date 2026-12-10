export enum ChatRecipientType {
  Channel = 0,
  Page = 1,
  Whisper = 2,
}

export interface ChatRecipient {
  type: ChatRecipientType;
  name: string;
}

export interface ChatMessage {
  from: string;
  to: ChatRecipient;
  text: string;
  time: Date;
}
