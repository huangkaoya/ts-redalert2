import type { LadderType } from './wladderConfig';

export interface LadderHead {
  id: number;
  name: string;
  type: LadderType;
  divisionName?: string;
}
