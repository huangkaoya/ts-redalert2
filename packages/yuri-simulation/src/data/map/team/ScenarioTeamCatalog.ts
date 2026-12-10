import type { IniFile } from '../../IniFile';
import type { IniSection } from '../../IniSection';
import type {
  ScenarioScriptAction,
  ScenarioScriptType,
  ScenarioTaskForce,
  ScenarioTeamType,
} from '../../MapFile';
import { ScenarioMissionType } from './ScenarioMissionType';
import { ScenarioScriptActionType } from './ScenarioScriptActionType';
import { isScenarioUnloadPolicy } from './ScenarioUnloadPolicy';
import {
  parseScenarioAiTriggerType,
  type ScenarioAiTriggerType,
} from './ScenarioAiTriggerType';

type ScenarioIni = Pick<IniFile, 'getSection'> & Partial<Pick<IniFile, 'getOrderedSections'>>;

export interface ScenarioTeamCatalog {
  scripts: Map<string, ScenarioScriptType>;
  taskForces: Map<string, ScenarioTaskForce>;
  teams: Map<string, ScenarioTeamType>;
  aiTriggers: Map<string, ScenarioAiTriggerType>;
}

export function isScenarioGlobalAiEnabled(map: ScenarioIni, id: string): boolean {
  return map.getSection('AITriggerTypesEnable')?.getBool(id) ?? false;
}

function readNumberedSlots(section: IniSection, capacity: number): string[] {
  return Array.from({ length: capacity }, (_, index) => section.getString(String(index))).filter(Boolean);
}

function readListedIds(source: ScenarioIni, sectionName: string): string[] {
  return [...(source.getSection(sectionName)?.entries.values() ?? [])]
    .filter((value): value is string => typeof value === 'string' && !!readOptionalName(value));
}

function readAlphabeticIndex(value: string): number {
  return value
    .toUpperCase()
    .split('')
    .reduce((result, character) => result * 26 + character.charCodeAt(0) - 'A'.charCodeAt(0) + 1, 0) - 1;
}

function readOptionalName(value: string): string | undefined {
  return value && !/^(?:none|<none>)$/i.test(value) ? value : undefined;
}

function readTeamBool(section: IniSection, key: string, current = false): boolean {
  const initial = section.getString(key).trim()[0]?.toUpperCase();
  if (initial && '1TY'.includes(initial)) return true;
  if (initial && '0FN'.includes(initial)) return false;
  return current;
}

function readScriptActions(id: string, section: IniSection): ScenarioScriptAction[] {
  return readNumberedSlots(section, 50).flatMap((value): ScenarioScriptAction[] => {
    const [type, parameter] = value.split(',').map(Number);
    if (!Number.isFinite(type) || !Number.isFinite(parameter) || ScenarioScriptActionType[type] === undefined) return [];
    if (type === ScenarioScriptActionType.Unload) {
      if (!isScenarioUnloadPolicy(parameter)) {
        console.warn(`Scenario script ${id} has invalid unload policy ${parameter}. Skipping action.`);
        return [];
      }
      return [{ type, parameter }];
    }
    if (type === ScenarioScriptActionType.AssignMission) {
      if (!Number.isInteger(parameter) || ScenarioMissionType[parameter] === undefined) {
        console.warn(`Scenario script ${id} has invalid mission ${parameter}. Skipping action.`);
        return [];
      }
      return [{ type, parameter: parameter as ScenarioMissionType }];
    }
    return [{
      type: type as Exclude<ScenarioScriptActionType, ScenarioScriptActionType.AssignMission | ScenarioScriptActionType.Unload>,
      parameter,
    }];
  });
}

/**
 * Reads RA2's TeamType directory from an INI without activating it.
 *
 * Campaign maps keep many of their AI trigger definitions in the shipping
 * ai.ini and only serialize the selected ids in [AITriggerTypesEnable].  The
 * returned catalog uses `enableSource` for the individual enable flags.
 */
export function readScenarioTeamCatalog(
  source: ScenarioIni,
  enableSource?: ScenarioIni,
  previous?: ScenarioTeamCatalog,
): ScenarioTeamCatalog {
  const scripts = new Map<string, ScenarioScriptType>();
  const taskForces = new Map<string, ScenarioTaskForce>();
  const teams = new Map<string, ScenarioTeamType>();
  const aiTriggers = new Map<string, ScenarioAiTriggerType>();
  const sections = new Map(source.getOrderedSections?.().map(section => [section.name.toUpperCase(), section]));
  const sectionFor = (id: string) => source.getSection(id) ?? sections.get(id.toUpperCase());
  const previousTeams = new Map([...previous?.teams.values() ?? []].map(team => [team.id.toUpperCase(), team]));
  const previousForces = new Map([...previous?.taskForces.values() ?? []].map(force => [force.id.toUpperCase(), force]));

  for (const [index, id] of readListedIds(source, 'ScriptTypes').entries()) {
    const section = sectionFor(id);
    if (section) scripts.set(id, { id, index, actions: readScriptActions(id, section) });
  }

  for (const [index, id] of readListedIds(source, 'TaskForces').entries()) {
    const section = sectionFor(id);
    if (!section) continue;
    const entries = readNumberedSlots(section, 6).flatMap((value) => {
      const [rawCount, objectName] = value.split(',');
      const count = Number(rawCount);
      return Number.isFinite(count) && objectName?.trim() ? [{ count, objectName: objectName.trim() }] : [];
    });
    const prior = previousForces.get(id.toUpperCase());
    taskForces.set(id, { id: prior?.id ?? id, index, group: section.getNumber('Group', prior?.group ?? -1), entries });
  }

  for (const [index, id] of readListedIds(source, 'TeamTypes').entries()) {
    const section = sectionFor(id);
    if (!section) continue;
    const prior = previousTeams.get(id.toUpperCase());
    const waypoint = section.getString('Waypoint');
    const transportWaypoint = section.getString('TransportWaypoint');
    const houseName = section.has('House') ? readOptionalName(section.getString('House').trim()) : prior?.houseName;
    teams.set(id, {
      id: prior?.id ?? id,
      index,
      houseName,
      scriptId: section.getString('Script', prior?.scriptId),
      taskForceId: section.getString('TaskForce', prior?.taskForceId),
      tagId: readOptionalName(section.getString('Tag', prior?.tagId ?? 'None')),
      waypoint: waypoint ? readAlphabeticIndex(waypoint) : prior?.waypoint,
      transportWaypoint: transportWaypoint ? readAlphabeticIndex(transportWaypoint) : prior?.transportWaypoint,
      veteranLevel: Math.max(0, section.getNumber('VeteranLevel', (prior?.veteranLevel ?? 0) + 1) - 1),
      aggressive: readTeamBool(section, 'Aggressive', prior?.aggressive),
      annoyance: readTeamBool(section, 'Annoyance', prior?.annoyance),
      autocreate: readTeamBool(section, 'Autocreate', prior?.autocreate),
      avoidThreats: readTeamBool(section, 'AvoidThreats', prior?.avoidThreats),
      droppod: readTeamBool(section, 'Droppod', prior?.droppod),
      full: readTeamBool(section, 'Full', prior?.full),
      group: section.getNumber('Group', prior?.group ?? -1),
      guardSlower: readTeamBool(section, 'GuardSlower', prior?.guardSlower),
      isBaseDefense: readTeamBool(section, 'IsBaseDefense', prior?.isBaseDefense),
      loadable: readTeamBool(section, 'Loadable', prior?.loadable),
      looseRecruit: readTeamBool(section, 'LooseRecruit', prior?.looseRecruit),
      max: section.getNumber('Max', prior?.max ?? -1),
      onTransOnly: readTeamBool(section, 'OnTransOnly', prior?.onTransOnly),
      prebuild: readTeamBool(section, 'Prebuild', prior?.prebuild),
      priority: section.getNumber('Priority', prior?.priority ?? 7),
      recruiter: readTeamBool(section, 'Recruiter', prior?.recruiter),
      reinforce: readTeamBool(section, 'Reinforce', prior?.reinforce),
      suicide: readTeamBool(section, 'Suicide', prior?.suicide),
      techLevel: section.getNumber('TechLevel', prior?.techLevel ?? -1),
      transportsReturnOnUnload: readTeamBool(section, 'TransportsReturnOnUnload', prior?.transportsReturnOnUnload),
      useTransportOrigin: readTeamBool(section, 'UseTransportOrigin', prior?.useTransportOrigin),
      areTeamMembersRecruitable: readTeamBool(section, 'AreTeamMembersRecruitable', prior?.areTeamMembersRecruitable ?? true),
      onlyTargetHouseEnemy: readTeamBool(section, 'OnlyTargetHouseEnemy', prior?.onlyTargetHouseEnemy),
    });
  }

  for (const [id, value] of source.getSection('AITriggerTypes')?.entries ?? []) {
    if (typeof value !== 'string') continue;
    try {
      aiTriggers.set(id, parseScenarioAiTriggerType(id, value, !!enableSource));
    } catch (error) {
      if (!(error instanceof TypeError || error instanceof RangeError)) throw error;
      console.warn(error.message);
    }
  }
  applyAiTriggerEnables(aiTriggers, enableSource ?? source, false);

  return { scripts, taskForces, teams, aiTriggers };
}

/** Fixed AIMD entries retain their order and enabled byte when a map overrides their definition. */
export function mergeScenarioAiTriggers(
  fixed: ReadonlyMap<string, ScenarioAiTriggerType> | undefined,
  local: ReadonlyMap<string, ScenarioAiTriggerType>,
  map: ScenarioIni,
  usesMultiplayerRules: boolean,
): ScenarioAiTriggerType[] {
  const ignoreGlobal = map.getSection('Basic')?.getBool('IgnoreGlobalAITriggers');
  const combined = new Map<string, ScenarioAiTriggerType>();
  for (const trigger of fixed?.values() ?? []) combined.set(trigger.id.toUpperCase(), trigger);
  const localKeys = new Set<string>();
  for (const trigger of local.values()) {
    const key = trigger.id.toUpperCase();
    const previous = combined.get(key);
    localKeys.add(key);
    combined.set(key, previous ? { ...trigger, enabled: previous.enabled } : trigger);
  }
  applyAiTriggerEnables(combined, map, usesMultiplayerRules);
  return [...combined].filter(([key]) => !ignoreGlobal || localKeys.has(key)).map(([, trigger]) => trigger);
}

function applyAiTriggerEnables(
  triggers: Map<string, ScenarioAiTriggerType>,
  map: ScenarioIni,
  usesMultiplayerRules: boolean,
): void {
  const actualKeys = new Map([...triggers.keys()].map((key) => [key.toUpperCase(), key]));
  const enables = map.getSection('AITriggerTypesEnable');
  for (const id of enables?.entries.keys() ?? []) {
    const key = actualKeys.get(id.toUpperCase());
    const trigger = key === undefined ? undefined : triggers.get(key);
    if (key === undefined || !trigger) continue;
    const enabled = usesMultiplayerRules || isScenarioGlobalAiEnabled(map, id);
    if (trigger.enabled !== enabled) triggers.set(key, { ...trigger, enabled });
  }
}
