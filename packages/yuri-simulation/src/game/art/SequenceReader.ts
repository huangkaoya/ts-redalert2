import { IniSection } from '../../data/IniSection';
import { SequenceType } from './SequenceType';

export interface SequenceParams {
  type: SequenceType;
  startFrame: number;
  frameCount: number;
  facingMult: number;
  onlyFacing: number | undefined;
}

let __export_SequenceReader: typeof i;
const onlyFacingByDirection = new Map([
  ['E', 5],
  ['S', 3],
  ['W', 1],
  ['N', 7],
]);
class i {
  readIni(ini: IniSection): Map<SequenceType, SequenceParams> {
    let sequences = new Map<SequenceType, SequenceParams>();
    for (var [sequenceName, rawValue] of ini.entries) {
      const type = SequenceType[sequenceName as keyof typeof SequenceType] as SequenceType | undefined;
      if (type !== undefined) {
        const fields = (rawValue as string).split(',');
        const params: SequenceParams = {
          type,
          startFrame: Number(fields[0]),
          frameCount: Number(fields[1]),
          facingMult: Number(fields[2]),
          onlyFacing: fields[3] ? onlyFacingByDirection.get(fields[3]) : void 0,
        };
        sequences.set(type, params);
      }
    }
    return sequences;
  }
}
__export_SequenceReader = i;
export { __export_SequenceReader as SequenceReader };
