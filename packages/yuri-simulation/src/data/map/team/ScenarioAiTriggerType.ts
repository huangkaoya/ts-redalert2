/** RA2 1.006 [AITriggerTypes] condition ids, as named by the original FinalAlert 2 source. */
export enum ScenarioAiTriggerConditionType {
  /** FinalAlert/ai.ini uses -1 for an unconditional AITrigger. */
  None = -1,
  EnemyOwns = 0,
  HouseOwns = 1,
  EnemyPowerYellow = 2,
  EnemyPowerRed = 3,
  EnemyCashExceeds = 4,
  IronCurtainNearlyCharged = 5,
  ChronosphereNearlyCharged = 6,
  NeutralOwns = 7,
}

/** Comparator enum serialized in the first eight bytes of the 32-byte condition field. */
export enum ScenarioAiTriggerComparatorType {
  Less = 0,
  LessOrEqual = 1,
  Equal = 2,
  GreaterOrEqual = 3,
  Greater = 4,
  NotEqual = 5,
}

export interface ScenarioAiTriggerComparator {
  operand: number;
  type: ScenarioAiTriggerComparatorType;
}

/**
 * One of the four comparator slots serialized by FinalAlert 2.
 *
 * FA2sp may leave editor scratch data in slots that the selected condition does
 * not consume. Keep those bytes losslessly for inspection/round-tripping, but
 * only interpret a slot as ScenarioAiTriggerComparator when the condition
 * actually uses it.
 */
export interface ScenarioAiTriggerComparatorSlot {
  operand: number;
  type: number;
  rawBytes: string;
}

export type ScenarioAiTriggerCondition = {
  type:
    | ScenarioAiTriggerConditionType.EnemyOwns
    | ScenarioAiTriggerConditionType.HouseOwns
    | ScenarioAiTriggerConditionType.NeutralOwns;
  /** With no object type the native ownership counter is zero. */
  objectName?: string;
  comparison: ScenarioAiTriggerComparator;
} | {
  type: ScenarioAiTriggerConditionType.EnemyCashExceeds;
  comparison: ScenarioAiTriggerComparator;
} | {
  type:
    | ScenarioAiTriggerConditionType.None
    | ScenarioAiTriggerConditionType.EnemyPowerYellow
    | ScenarioAiTriggerConditionType.EnemyPowerRed
    | ScenarioAiTriggerConditionType.IronCurtainNearlyCharged
    | ScenarioAiTriggerConditionType.ChronosphereNearlyCharged;
};

export interface ScenarioAiTriggerDifficultyFlags {
  easy: boolean;
  medium: boolean;
  hard: boolean;
}

export interface ScenarioAiTriggerType {
  id: string;
  name: string;
  primaryTeamId: string;
  ownerName: string;
  /** Authored token 3. Runtime admission derives its threshold from the two TaskForces. */
  techLevel: number;
  condition: ScenarioAiTriggerCondition;
  /** All four comparator slots are retained because the engine class serializes 32 bytes. */
  comparators: readonly [
    ScenarioAiTriggerComparatorSlot,
    ScenarioAiTriggerComparatorSlot,
    ScenarioAiTriggerComparatorSlot,
    ScenarioAiTriggerComparatorSlot,
  ];
  conditionBytes: string;
  weightCurrent: number;
  weightMinimum: number;
  weightMaximum: number;
  isForSkirmish: boolean;
  sideIndex: number;
  /** Authored token 13. The selector gets base-defense status from the TeamTypes. */
  isForBaseDefense: boolean;
  secondaryTeamId?: string;
  difficulties: ScenarioAiTriggerDifficultyFlags;
  enabled: boolean;
}

function readInt32LE(hex: string, byteOffset: number): number {
  const bytes = Array.from({ length: 4 }, (_unused, index) =>
    Number.parseInt(hex.slice(2 * (byteOffset + index), 2 * (byteOffset + index + 1)), 16));
  return (bytes[0] | bytes[1] << 8 | bytes[2] << 16 | bytes[3] << 24) | 0;
}

function readComparatorSlot(conditionBytes: string, index: number): ScenarioAiTriggerComparatorSlot {
  return {
    operand: readInt32LE(conditionBytes, 8 * index),
    type: readInt32LE(conditionBytes, 8 * index + 4),
    rawBytes: conditionBytes.slice(16 * index, 16 * (index + 1)).toUpperCase(),
  };
}

function parseComparator(conditionBytes: string, index: number): ScenarioAiTriggerComparator {
  const operand = readInt32LE(conditionBytes, 8 * index);
  const type = readInt32LE(conditionBytes, 8 * index + 4);
  if (!Number.isInteger(type) || ScenarioAiTriggerComparatorType[type] === undefined) {
    throw new RangeError(`Unknown AI trigger comparator ${type} in slot ${index}`);
  }
  return { operand, type };
}

function finiteNumber(value: string, field: string, id: string): number {
  const result = Number(value);
  if (!Number.isFinite(result)) throw new TypeError(`AI trigger ${id} has invalid ${field} "${value}"`);
  return result;
}

export function parseScenarioAiTriggerType(id: string, value: string, enabled: boolean): ScenarioAiTriggerType {
  const fields = value.split(',').map((field) => field.trim());
  if (fields.length !== 18) throw new TypeError(`AI trigger ${id} must have 18 fields, got ${fields.length}`);
  const [
    name,
    primaryTeamId,
    ownerName,
    rawTechLevel,
    rawConditionType,
    conditionObject,
    rawConditionBytes,
    rawWeightCurrent,
    rawWeightMinimum,
    rawWeightMaximum,
    rawIsForSkirmish,
    ,
    rawSideIndex,
    rawIsForBaseDefense,
    rawSecondaryTeamId,
    rawEasy,
    rawMedium,
    rawHard,
  ] = fields;
  if (!/^[0-9a-f]{64}$/i.test(rawConditionBytes)) {
    throw new TypeError(`AI trigger ${id} has an invalid 32-byte condition field`);
  }
  const conditionType = finiteNumber(rawConditionType, 'condition type', id);
  if (!Number.isInteger(conditionType) || ScenarioAiTriggerConditionType[conditionType] === undefined) {
    throw new RangeError(`AI trigger ${id} has unknown condition type ${conditionType}`);
  }
  const comparators = [0, 1, 2, 3].map((index) => readComparatorSlot(rawConditionBytes, index)) as unknown as ScenarioAiTriggerType['comparators'];
  let condition: ScenarioAiTriggerCondition;
  switch (conditionType) {
    case ScenarioAiTriggerConditionType.EnemyOwns:
    case ScenarioAiTriggerConditionType.HouseOwns:
    case ScenarioAiTriggerConditionType.NeutralOwns:
      condition = {
        type: conditionType,
        objectName: conditionObject && !/^<?none>?$/i.test(conditionObject) ? conditionObject : undefined,
        comparison: parseComparator(rawConditionBytes, 0),
      };
      break;
    case ScenarioAiTriggerConditionType.EnemyCashExceeds:
      condition = { type: conditionType, comparison: parseComparator(rawConditionBytes, 0) };
      break;
    default:
      condition = { type: conditionType };
      break;
  }
  return {
    id,
    name,
    primaryTeamId,
    ownerName,
    techLevel: finiteNumber(rawTechLevel, 'tech level', id),
    condition,
    comparators,
    conditionBytes: rawConditionBytes.toUpperCase(),
    weightCurrent: finiteNumber(rawWeightCurrent, 'current weight', id),
    weightMinimum: finiteNumber(rawWeightMinimum, 'minimum weight', id),
    weightMaximum: finiteNumber(rawWeightMaximum, 'maximum weight', id),
    isForSkirmish: !!Number(rawIsForSkirmish),
    sideIndex: finiteNumber(rawSideIndex, 'side index', id),
    isForBaseDefense: !!Number(rawIsForBaseDefense),
    secondaryTeamId: rawSecondaryTeamId && !/^<?none>?$/i.test(rawSecondaryTeamId) ? rawSecondaryTeamId : undefined,
    difficulties: { easy: !!Number(rawEasy), medium: !!Number(rawMedium), hard: !!Number(rawHard) },
    enabled,
  };
}

export function compareScenarioAiTriggerValue(value: number, comparison: ScenarioAiTriggerComparator): boolean {
  switch (comparison.type) {
    case ScenarioAiTriggerComparatorType.Less: return value < comparison.operand;
    case ScenarioAiTriggerComparatorType.LessOrEqual: return value <= comparison.operand;
    case ScenarioAiTriggerComparatorType.Equal: return value === comparison.operand;
    case ScenarioAiTriggerComparatorType.GreaterOrEqual: return value >= comparison.operand;
    case ScenarioAiTriggerComparatorType.Greater: return value > comparison.operand;
    case ScenarioAiTriggerComparatorType.NotEqual: return value !== comparison.operand;
  }
}
