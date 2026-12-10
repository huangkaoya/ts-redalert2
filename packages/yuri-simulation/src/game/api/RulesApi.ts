export interface RulesApiSource {
  allObjectRules: unknown;
  buildingRules: unknown;
  infantryRules: unknown;
  vehicleRules: unknown;
  aircraftRules: unknown;
  terrainRules: unknown;
  overlayRules: unknown;
  countryRules: unknown;
  general: unknown;
  ai: unknown;
  crateRules: unknown;
  combatDamage: unknown;
  radiation: unknown;

  hasObject(name: unknown, type: unknown): unknown;
  getObject(name: unknown, type: unknown): unknown;
  getBuilding(name: unknown): unknown;
  getWeapon(name: unknown): unknown;
  getWarhead(name: unknown): unknown;
  getProjectile(name: unknown): unknown;
  getOverlayName(id: unknown): unknown;
  getOverlayId(name: unknown): unknown;
  getOverlay(name: unknown): unknown;
  getCountry(name: unknown): unknown;
  getMultiplayerCountries(): unknown;
  getIni(): unknown;
}

const rulesByRulesApi = new WeakMap<object, RulesApiSource>();

class RulesApiImpl<Rules extends RulesApiSource = RulesApiSource> {
  constructor(e: Rules) {
    rulesByRulesApi.set(this, e);
  }
  get allObjectRules(): Rules['allObjectRules'] {
    return (rulesByRulesApi.get(this) as Rules).allObjectRules;
  }
  get buildingRules(): Rules['buildingRules'] {
    return (rulesByRulesApi.get(this) as Rules).buildingRules;
  }
  get infantryRules(): Rules['infantryRules'] {
    return (rulesByRulesApi.get(this) as Rules).infantryRules;
  }
  get vehicleRules(): Rules['vehicleRules'] {
    return (rulesByRulesApi.get(this) as Rules).vehicleRules;
  }
  get aircraftRules(): Rules['aircraftRules'] {
    return (rulesByRulesApi.get(this) as Rules).aircraftRules;
  }
  get terrainRules(): Rules['terrainRules'] {
    return (rulesByRulesApi.get(this) as Rules).terrainRules;
  }
  get overlayRules(): Rules['overlayRules'] {
    return (rulesByRulesApi.get(this) as Rules).overlayRules;
  }
  get countryRules(): Rules['countryRules'] {
    return (rulesByRulesApi.get(this) as Rules).countryRules;
  }
  get general(): Rules['general'] {
    return (rulesByRulesApi.get(this) as Rules).general;
  }
  get ai(): Rules['ai'] {
    return (rulesByRulesApi.get(this) as Rules).ai;
  }
  get crateRules(): Rules['crateRules'] {
    return (rulesByRulesApi.get(this) as Rules).crateRules;
  }
  get combatDamage(): Rules['combatDamage'] {
    return (rulesByRulesApi.get(this) as Rules).combatDamage;
  }
  get radiation(): Rules['radiation'] {
    return (rulesByRulesApi.get(this) as Rules).radiation;
  }
  hasObject(e: Parameters<Rules['hasObject']>[0], t: Parameters<Rules['hasObject']>[1]): ReturnType<Rules['hasObject']> {
    return (rulesByRulesApi.get(this) as Rules).hasObject(e, t) as ReturnType<Rules['hasObject']>;
  }
  getObject(e: Parameters<Rules['getObject']>[0], t: Parameters<Rules['getObject']>[1]): ReturnType<Rules['getObject']> {
    return (rulesByRulesApi.get(this) as Rules).getObject(e, t) as ReturnType<Rules['getObject']>;
  }
  getBuilding(e: Parameters<Rules['getBuilding']>[0]): ReturnType<Rules['getBuilding']> {
    return (rulesByRulesApi.get(this) as Rules).getBuilding(e) as ReturnType<Rules['getBuilding']>;
  }
  getWeapon(e: Parameters<Rules['getWeapon']>[0]): ReturnType<Rules['getWeapon']> {
    return (rulesByRulesApi.get(this) as Rules).getWeapon(e) as ReturnType<Rules['getWeapon']>;
  }
  getWarhead(e: Parameters<Rules['getWarhead']>[0]): ReturnType<Rules['getWarhead']> {
    return (rulesByRulesApi.get(this) as Rules).getWarhead(e) as ReturnType<Rules['getWarhead']>;
  }
  getProjectile(e: Parameters<Rules['getProjectile']>[0]): ReturnType<Rules['getProjectile']> {
    return (rulesByRulesApi.get(this) as Rules).getProjectile(e) as ReturnType<Rules['getProjectile']>;
  }
  getOverlayName(e: Parameters<Rules['getOverlayName']>[0]): ReturnType<Rules['getOverlayName']> {
    return (rulesByRulesApi.get(this) as Rules).getOverlayName(e) as ReturnType<Rules['getOverlayName']>;
  }
  getOverlayId(e: Parameters<Rules['getOverlayId']>[0]): ReturnType<Rules['getOverlayId']> {
    return (rulesByRulesApi.get(this) as Rules).getOverlayId(e) as ReturnType<Rules['getOverlayId']>;
  }
  getOverlay(e: Parameters<Rules['getOverlay']>[0]): ReturnType<Rules['getOverlay']> {
    return (rulesByRulesApi.get(this) as Rules).getOverlay(e) as ReturnType<Rules['getOverlay']>;
  }
  getCountry(e: Parameters<Rules['getCountry']>[0]): ReturnType<Rules['getCountry']> {
    return (rulesByRulesApi.get(this) as Rules).getCountry(e) as ReturnType<Rules['getCountry']>;
  }
  getMultiplayerCountries(): ReturnType<Rules['getMultiplayerCountries']> {
    return (rulesByRulesApi.get(this) as Rules).getMultiplayerCountries() as ReturnType<Rules['getMultiplayerCountries']>;
  }
  getIni(): ReturnType<Rules['getIni']> {
    return (rulesByRulesApi.get(this) as Rules).getIni() as ReturnType<Rules['getIni']>;
  }
}

export const RulesApi: typeof RulesApiImpl = RulesApiImpl;
export type RulesApi<Rules extends RulesApiSource = RulesApiSource> = RulesApiImpl<Rules>;
