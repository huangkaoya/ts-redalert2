import type { WolAccount } from './WolAccount';
import type { IrcTransportCandidate } from './IrcConnection';

export interface WolConnectOptions extends WolAccount {
  url: string;
  transports?: IrcTransportCandidate[];
}
