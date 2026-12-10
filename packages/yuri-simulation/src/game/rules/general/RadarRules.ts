import type { IniSection } from '../../../data/IniSection';

export enum RadarEventType {
  GenericCombat = 0,
  GenericNonCombat = 1,
  DropZone = 2,
  BaseUnderAttack = 3,
  HarvesterUnderAttack = 4,
  EnemyObjectSensed = 5,
  UnitReady = 6,
  UnitLost = 7,
  UnitRepaired = 8,
  SpyInfiltration = 9,
  BuildingCaptured = 10,
  BeaconPlaced = 11,
  ConstructionComplete = 12,
  ImpactSilent = 13,
  BridgeRepaired = 14,
  StructureAbandoned = 15,
  AllyUnderAttack = 16,
}

const magenta = { high: 0xff00ff, low: 0x800080 };
const yellow = { high: 0xffff00, low: 0x808000 };
const cyan = { high: 0x00ffff, low: 0x008080 };

// gamemd.exe table 0x007F0998 and DrawRadarEvent (0x00660050).
// Rows contain suppression distance, visibility, lifetime, uniqueness and marker colors.
const yuriEventRules = {
  [RadarEventType.GenericCombat]: [8, 200, 400, true, magenta],
  [RadarEventType.GenericNonCombat]: [8, 200, 400, false, yellow],
  [RadarEventType.DropZone]: [8, 200, 400, false, yellow],
  [RadarEventType.BaseUnderAttack]: [8, 200, 600, true, magenta],
  [RadarEventType.HarvesterUnderAttack]: [8, 200, 400, true, magenta],
  [RadarEventType.EnemyObjectSensed]: [6, 200, 400, true, cyan],
  [RadarEventType.UnitReady]: [2, 0, 200, true],
  [RadarEventType.UnitLost]: [8, 0, 200, true],
  [RadarEventType.UnitRepaired]: [2, 0, 400, true],
  [RadarEventType.SpyInfiltration]: [5, 0, 400, false],
  [RadarEventType.BuildingCaptured]: [8, 0, 100, false],
  [RadarEventType.BeaconPlaced]: [8, 200, 200, true, yellow],
  [RadarEventType.ConstructionComplete]: [8, 200, 400, false, yellow],
  [RadarEventType.ImpactSilent]: [8, 0, 5, false],
  [RadarEventType.BridgeRepaired]: [8, 0, 200, true],
  [RadarEventType.StructureAbandoned]: [8, 0, 400, true],
  [RadarEventType.AllyUnderAttack]: [8, 200, 600, true],
} satisfies Record<RadarEventType, readonly [number, number, number, boolean, { high: number; low: number }?]>;

const classicEventColors = new Map([
  [RadarEventType.EnemyObjectSensed, { high: 0xffff00, low: 0x848400 }],
  [RadarEventType.GenericNonCombat, { high: 0x00ffff, low: 0x008484 }],
]);

export function isRadarEventType(value: number): value is RadarEventType {
  return Object.hasOwn(yuriEventRules, value);
}

export interface RadarEventAnimationRules {
  eventMinRadius: number;
  eventSpeed: number;
  eventRotationSpeed: number;
  eventColorSpeed: number;
}

let __export_RadarRules: typeof r;
class r implements RadarEventAnimationRules {
  constructor(readonly usesYuriEvents = false) {}

  eventSuppressionDistances!: number[];
  eventVisibilityDurations!: number[];
  eventDurations!: number[];
  flashFrameTime!: number;
  combatFlashTime!: number;
  eventMinRadius!: number;
  eventSpeed!: number;
  eventRotationSpeed!: number;
  eventColorSpeed!: number;

  readIni(ini: IniSection): this {
    return (
      (this.eventSuppressionDistances = ini.getNumberArray('RadarEventSuppressionDistances')),
      (this.eventVisibilityDurations = ini.getNumberArray('RadarEventVisibilityDurations')),
      (this.eventDurations = ini.getNumberArray('RadarEventDurations')),
      (this.flashFrameTime = ini.getNumber('FlashFrameTime')),
      (this.combatFlashTime = ini.getNumber('RadarCombatFlashTime')),
      (this.eventMinRadius = ini.getNumber('RadarEventMinRadius')),
      (this.eventSpeed = ini.getNumber('RadarEventSpeed')),
      (this.eventRotationSpeed = ini.getNumber('RadarEventRotationSpeed')),
      (this.eventColorSpeed = ini.getNumber('RadarEventColorSpeed')),
      this
    );
  }
  getEventSuppresionDistance(eventType: RadarEventType): number {
    const distance = this.usesYuriEvents ? yuriEventRules[eventType]?.[0]
      : this.eventSuppressionDistances[eventType] ?? yuriEventRules[eventType]?.[0];
    if (distance === undefined)
      throw new RangeError('No event suppression distance is defined for type ' + RadarEventType[eventType]);
    return distance;
  }
  getEventVisibilityDuration(eventType: RadarEventType): number {
    const visibility = this.usesYuriEvents || eventType === RadarEventType.ImpactSilent ? yuriEventRules[eventType]?.[1]
      : this.eventVisibilityDurations[eventType] ?? yuriEventRules[eventType]?.[1];
    if (visibility === undefined)
      throw new RangeError('No event visibility duration is defined for type ' + RadarEventType[eventType]);
    return visibility;
  }
  getEventDuration(eventType: RadarEventType): number {
    const duration = this.usesYuriEvents || eventType === RadarEventType.ImpactSilent ? yuriEventRules[eventType]?.[2]
      : this.eventDurations[eventType] ?? yuriEventRules[eventType]?.[2];
    if (duration === undefined) throw new RangeError('No event duration is defined for type ' + RadarEventType[eventType]);
    return duration;
  }
  shouldSuppressEvent(eventType: RadarEventType): boolean {
    return this.usesClassicEvent(eventType) || (yuriEventRules[eventType]?.[3] ?? false);
  }
  getEventMarkerColors(eventType: RadarEventType): { high: number; low: number } | undefined {
    if (this.usesClassicEvent(eventType)) return classicEventColors.get(eventType) ?? { high: 0xff00ff, low: 0x840084 };
    return yuriEventRules[eventType]?.[4];
  }
  private usesClassicEvent(eventType: RadarEventType): boolean {
    return !this.usesYuriEvents && eventType >= RadarEventType.GenericCombat && eventType <= RadarEventType.EnemyObjectSensed;
  }
}
__export_RadarRules = r;
export { __export_RadarRules as RadarRules };
