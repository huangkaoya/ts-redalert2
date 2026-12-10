import { clamp } from "../../util/math";
import type { RaceInputState } from "./RaceTypes";

export function encodeRaceInput(input: RaceInputState): Uint8Array {
  const bytes = new Uint8Array(6);
  bytes[0] = (clamp(input.steer, -127, 127) + 128) & 0xff;
  bytes[1] = clamp(input.throttle, 0, 127) & 0xff;
  bytes[2] = clamp(input.brake, 0, 127) & 0xff;
  bytes[3] =
    (input.useItem ? 1 : 0) | (input.useSkill ? 2 : 0) | (input.drift ? 4 : 0) | (input.reset ? 8 : 0) | (input.fire ? 16 : 0) | (clamp(input.itemSlot | 0, 0, 5) << 5);
  const target = input.targetIndex >= 0 ? clamp(input.targetIndex | 0, 0, 65534) : 65535;
  bytes[4] = target & 255;
  bytes[5] = target >>> 8;
  return bytes;
}

export function decodeRaceInput(bytes: Uint8Array): RaceInputState {
  return {
    steer: (bytes[0] ?? 128) - 128,
    throttle: bytes[1] ?? 0,
    brake: bytes[2] ?? 0,
    drift: Boolean((bytes[3] ?? 0) & 4),
    useItem: Boolean((bytes[3] ?? 0) & 1),
    useSkill: Boolean((bytes[3] ?? 0) & 2),
    reset: Boolean((bytes[3] ?? 0) & 8),
    fire: Boolean((bytes[3] ?? 0) & 16),
    itemSlot: clamp((bytes[3] ?? 0) >>> 5, 0, 5),
    targetIndex: bytes.length >= 6 ? ((bytes[4] | (bytes[5] << 8)) === 65535 ? -1 : bytes[4] | (bytes[5] << 8))
      : bytes.length < 5 || bytes[4] === 255 ? -1 : clamp(bytes[4], 0, 7),
  };
}
