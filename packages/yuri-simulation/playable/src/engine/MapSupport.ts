import { Rules } from '../game/rules/Rules';
import { TileSets } from '../game/theater/TileSets';
import { Engine } from './Engine';
import { TheaterType } from './TheaterType';
import { ObjectType } from './type/ObjectType';
import type {
  MapSupportMap,
  MapSupportRejection,
  MapSupportRejectionCode,
  MapSupportStrings,
} from './MapSupportTypes';
import { isSpecialMissionMap, readSpecialMissionLayout } from '../game/scenario/SpecialMission';

function reject(
  code: MapSupportRejectionCode,
  message: string,
  detail?: string | number,
): MapSupportRejection {
  return detail === undefined ? { code, message } : { code, message, detail };
}

export class MapSupport {
  static check(map: MapSupportMap, strings: MapSupportStrings): string | undefined {
    return MapSupport.checkDetailed(map, strings)?.message;
  }

  /** Same checks and same order as {@link check}, but also reports which rule
   * rejected the map so the cause can be grouped and counted in telemetry. */
  static checkDetailed(map: MapSupportMap, strings: MapSupportStrings, campaign = false): MapSupportRejection | undefined {
    if (map.iniFormat < 4) return reject('ini-format', strings.get('TS:MapUnsupportedGame'), map.iniFormat);
    const specialMission = isSpecialMissionMap(map);
    if (specialMission) {
      const houses = map.getSection('Houses');
      const layout = readSpecialMissionLayout(map);
      if (!houses) {
        return reject('special-mission-player', '特别任务地图缺少 [Houses]');
      }
      if (!layout.playerHouseName) {
        return reject('special-mission-player', '特别任务地图缺少 [Basic] Player=');
      }
      if (!map.getSection(layout.playerHouseName)) {
        return reject('special-mission-player', `特别任务地图缺少玩家家 [${layout.playerHouseName}]`);
      }
      if (!layout.humanHouseNames.length) {
        return reject('special-mission-player', '特别任务地图缺少 [Houses] 中的玩家家');
      }
    }
    if (!campaign && !specialMission && map.startingLocations.length < 2) {
      return reject(
        'starting-locations',
        strings.get('TXT_SCENARIO_TOO_SMALL', map.startingLocations.length),
        map.startingLocations.length,
      );
    }
    if (!Engine.supportsTheater(map.theaterType)) {
      return reject(
        'theater',
        strings.get('TS:MapUnsupportedTheater', TheaterType[map.theaterType]),
        TheaterType[map.theaterType],
      );
    }
    const tiles = new TileSets(Engine.getTheaterIni(Engine.getActiveEngine(), map.theaterType));
    if (map.maxTileNum > tiles.readMaxTileNum()) {
      return reject('tile-set', strings.get('TS:MapUnsupportedTileSet'), map.maxTileNum);
    }
    const rules = new Rules(Engine.getRules().clone().mergeWith(map));
    if (!rules.hasOverlayId(map.maxOverlayId)) {
      return reject('overlay-id', strings.get('TS:MapUnsupportedOverlay', map.maxOverlayId), map.maxOverlayId);
    }
    const sections = rules.getIni().getOrderedSections().map((section) => section.name.toLowerCase());
    for (const weapon of rules.weaponTypes.values()) {
      if (!rules.getIni().getSection(weapon)) {
        return reject('weapon-section-missing', strings.get('TS:MapUnsupportedWeapon', weapon), weapon);
      }
      const value = rules.getWeapon(weapon);
      const projectile = value.projectile;
      const warhead = value.warhead;
      if (!projectile || !warhead) {
        return reject('weapon-refs-missing', strings.get('TS:MapUnsupportedWeapon', weapon), weapon);
      }
      if (!sections.includes(projectile.toLowerCase())) {
        return reject('projectile-missing', strings.get('TS:MapUnsupportedProjectile', projectile), projectile);
      }
      if (!sections.includes(warhead.toLowerCase())) {
        return reject('warhead-missing', strings.get('TS:MapUnsupportedWarhead', warhead), warhead);
      }
    }
    for (const name of [...rules.general.baseUnit, ...rules.general.harvesterUnit]) {
      if (name && !rules.hasObject(name, ObjectType.Vehicle)) {
        return reject('base-or-harvester-unit', strings.get('TS:MapUnsupportedTechno', name), name);
      }
    }
    for (const name of rules.general.defaultMirageDisguises) {
      if (name && !rules.terrainRules.has(name)) {
        return reject('mirage-terrain', strings.get('TS:MapUnsupportedTerrain', name), name);
      }
    }
    for (const name of [
      rules.general.engineer,
      rules.general.crew.alliedCrew,
      rules.general.crew.sovietCrew,
      rules.general.alliedDisguise,
      rules.general.sovietDisguise,
    ]) {
      if (name && !rules.infantryRules.has(name)) {
        return reject('crew-or-disguise-infantry', strings.get('TS:MapUnsupportedTechno', name), name);
      }
    }
    for (const name of [rules.crateRules.crateImg, rules.crateRules.waterCrateImg]) {
      if (name && !rules.overlayRules.has(name)) {
        return reject('crate-overlay', strings.get('TS:MapUnsupportedOverlay', name), name);
      }
    }
    for (const rule of rules.buildingRules.values()) {
      if (rule.undeploysInto && !rules.hasObject(rule.undeploysInto, ObjectType.Vehicle)) {
        return reject('undeploys-into', strings.get('TS:MapUnsupportedTechno', rule.undeploysInto), rule.undeploysInto);
      }
    }
    for (const rule of [
      ...rules.infantryRules.values(),
      ...rules.vehicleRules.values(),
      ...rules.aircraftRules.values(),
    ]) {
      if (rule.spawns && !rules.hasObject(rule.spawns, ObjectType.Aircraft)) {
        return reject('spawns', strings.get('TS:MapUnsupportedTechno', rule.spawns), rule.spawns);
      }
      if (rule.deploysInto && !rules.hasObject(rule.deploysInto, ObjectType.Building)) {
        return reject('deploys-into', strings.get('TS:MapUnsupportedTechno', rule.deploysInto), rule.deploysInto);
      }
    }
  }
}
