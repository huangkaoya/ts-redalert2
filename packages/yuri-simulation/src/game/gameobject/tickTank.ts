/**
 * TickTank is a building-typed deploy form (Grizzly turret, Tiberian Sun tick tank).
 * Engine object type stays Building for footprint / art; play rules treat it as a unit.
 */
import type { ObjectType } from '../../engine/type/ObjectType';

/** `ObjectType.Building`. Kept as a literal so this helper stays import-free at runtime. */
const BUILDING_OBJECT_TYPE: ObjectType = 2;

export interface TickTankRules {
  tickTank?: boolean;
}

export interface TickTankObject {
  isBuilding(): boolean;
  rules: TickTankRules;
}

export interface TickTankVehicleFormObject {
  isVehicle(): boolean;
  rules: TickTankRules & { deploysInto?: string };
}

export interface TickTankDeployToggleObject {
  isBuilding(): boolean;
  isVehicle(): boolean;
  rules: TickTankRules & { deploysInto?: string };
}

export interface TickTankDeployRulesLookup {
  hasObject(name: string, type: ObjectType): boolean | undefined;
  getObject(name: string, type: ObjectType): TickTankRules;
}

export function isTickTank(object: TickTankObject): object is TickTankObject & { rules: TickTankRules & { tickTank: true } } {
  return object.isBuilding() && object.rules.tickTank === true;
}

export function isBaseStructure(object: TickTankObject): boolean {
  return object.isBuilding() && !isTickTank(object);
}

export function isTickTankVehicleForm(
  object: TickTankVehicleFormObject,
  rules: TickTankDeployRulesLookup,
): boolean {
  const dest = object.rules.deploysInto;
  if (!object.isVehicle() || !dest) return false;
  if (!rules.hasObject(dest, BUILDING_OBJECT_TYPE)) return false;
  return rules.getObject(dest, BUILDING_OBJECT_TYPE).tickTank === true;
}

export function isTickTankDeployToggle(
  object: TickTankDeployToggleObject,
  rules: TickTankDeployRulesLookup,
): boolean {
  return isTickTank(object) || isTickTankVehicleForm(object, rules);
}
