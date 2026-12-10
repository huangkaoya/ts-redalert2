import * as DataStreamModule from '../../../data/DataStream';
import * as stringUtil from '../../../util/string';
import type { Parser } from '../../gameopt/Parser';
import type { Serializer } from '../../gameopt/Serializer';
import type { PlayerActionPayload } from '../PlayerActionPayload';
import { ReplayEvent } from './ReplayEvent';
import { ReplayEventType } from './ReplayEventType';

type DataStreamLike = {
  position: number;
  byteLength: number;
  readUint8(): number;
  readUint16(endian?: number): number;
  readUint8Array(byteLength: number): Uint8Array;
  writeUint8(value: number): void;
  writeUint16(value: number, endian?: number): void;
  writeUint8Array(value: Uint8Array | number[]): void;
  toUint8Array(): Uint8Array;
};

const DataStream: {
  new (data?: Uint8Array): DataStreamLike;
} = DataStreamModule.DataStream;
const base64StringToUint8Array: (value: string) => Uint8Array = stringUtil.base64StringToUint8Array;
const uint8ArrayToBase64String: (value: Uint8Array) => string = stringUtil.uint8ArrayToBase64String;

export type TurnActionsReplayPayload = Array<[number, PlayerActionPayload[]]>;

export class TurnActionsReplayEvent extends ReplayEvent<TurnActionsReplayPayload> {
  constructor(
    private gameOptsParser: Parser,
    private gameOptsSerializer: Serializer,
    tickNo: number,
  ) {
    super(ReplayEventType.TurnActions, tickNo);
  }

  serialize(): string {
    const stream = new DataStream();
    this.gameOptsSerializer.serializeAllPlayerActions(stream, new Map(this.payload));
    return uint8ArrayToBase64String(stream.toUint8Array());
  }

  unserialize(data: string): void {
    const stream = new DataStream(base64StringToUint8Array(data));
    const payload = this.gameOptsParser.parseAllPlayerActions(stream);
    this.payload = [...payload];
  }
}
