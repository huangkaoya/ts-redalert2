import { DataStream } from '../../data/DataStream';
import { Action } from './Action';
import { ActionType } from './ActionType';

export enum DebugCommandType {
  SetGlobalDebugText,
  SetUnitDebugText,
}

interface SetGlobalDebugTextParams {
  text: string;
}

interface SetUnitDebugTextParams {
  unitId: number;
  label: string | undefined;
}

type DebugCommandParams<Type extends DebugCommandType> = Type extends DebugCommandType.SetGlobalDebugText
  ? SetGlobalDebugTextParams
  : Type extends DebugCommandType.SetUnitDebugText
    ? SetUnitDebugTextParams
    : never;

export type AnyDebugCommand =
  | DebugCommand<DebugCommandType.SetGlobalDebugText>
  | DebugCommand<DebugCommandType.SetUnitDebugText>;

let __export_DebugCommand: typeof DebugCommand;
class DebugCommand<Type extends DebugCommandType> {
  type: Type;
  params: DebugCommandParams<Type>;

  constructor(type: Type, params: DebugCommandParams<Type>) {
    ((this.type = type), (this.params = params));
  }
}
__export_DebugCommand = DebugCommand;

interface DebugActionGameObject {
  isTechno(): boolean;
  debugLabel?: string;
}

interface DebugActionGame {
  getWorld(): { hasObjectId(id: number): boolean };
  getObjectById(id: number): DebugActionGameObject;
  debugText: { value: string };
}

let __export_DebugAction: typeof DebugAction;
class DebugAction extends Action {
  game: DebugActionGame;
  command!: AnyDebugCommand;

  constructor(game: DebugActionGame) {
    (super(ActionType.DebugCommand), (this.game = game));
  }

  static decodePayload(data: Uint8Array): {
    commandType: DebugCommandType;
    params: SetUnitDebugTextParams | SetGlobalDebugTextParams | undefined;
  } {
    const stream = new DataStream(data);
    const commandType = stream.readUint8() as DebugCommandType;
    return commandType === DebugCommandType.SetUnitDebugText
      ? {
          commandType,
          params: {
            unitId: stream.readUint32(),
            label: stream.readCString() || void 0,
          },
        }
      : commandType === DebugCommandType.SetGlobalDebugText
        ? {
            commandType,
            params: {
              text: stream.readCString(),
            },
          }
        : { commandType, params: void 0 };
  }

  static encodePayload(payload: {
    commandType: DebugCommandType;
    params: SetUnitDebugTextParams | SetGlobalDebugTextParams | undefined;
  }): Uint8Array {
    const stream = new DataStream();
    stream.writeUint8(payload.commandType);
    if (payload.commandType === DebugCommandType.SetUnitDebugText) {
      const params = payload.params as SetUnitDebugTextParams;
      stream.writeUint32(params.unitId);
      stream.writeCString(params.label || '');
    } else {
      if (payload.commandType !== DebugCommandType.SetGlobalDebugText)
        throw new Error(`Debug command ${payload.commandType} not implemented`);
      const params = payload.params as SetGlobalDebugTextParams;
      stream.writeCString(params.text);
    }
    return stream.toUint8Array();
  }

  unserialize(data: Uint8Array): void {
    const payload = DebugAction.decodePayload(data);
    if (payload.commandType === DebugCommandType.SetUnitDebugText) {
      this.command = new DebugCommand(payload.commandType, payload.params as SetUnitDebugTextParams);
      return;
    }
    if (payload.commandType === DebugCommandType.SetGlobalDebugText) {
      this.command = new DebugCommand(payload.commandType, payload.params as SetGlobalDebugTextParams);
      return;
    }
    console.warn(`Debug command ${payload.commandType} not implemented`);
  }

  serialize(): Uint8Array {
    return DebugAction.encodePayload({
      commandType: this.command.type,
      params: this.command.params,
    });
  }

  process(): void {
    if (this.command.type === DebugCommandType.SetUnitDebugText) {
      const { unitId, label } = this.command.params;
      if (this.game.getWorld().hasObjectId(unitId)) {
        const gameObject = this.game.getObjectById(unitId);
        gameObject.isTechno() && (gameObject.debugLabel = label);
      }
    } else
      this.command.type === DebugCommandType.SetGlobalDebugText
        ? (this.game.debugText.value = this.command.params.text)
        : console.warn(`Debug command ${(this.command as { type: number }).type} not implemented`);
  }
}
__export_DebugAction = DebugAction;
export { __export_DebugCommand as DebugCommand, __export_DebugAction as DebugAction };
