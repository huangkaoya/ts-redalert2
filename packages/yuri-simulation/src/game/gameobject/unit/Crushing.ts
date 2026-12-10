import { MovementZone } from '../../type/MovementZone';

interface CrushSource {
  crusher: boolean;
  rules: { omniCrusher?: boolean; movementZone?: number };
}

interface CrushTarget {
  rules: { crushable: boolean; wall?: boolean; deployedCrushable?: boolean; omniCrushResistant?: boolean };
  deployerTrait?: { isDeployed(): boolean };
  invulnerableTrait?: { isActive(): boolean };
  isBuilding(): boolean;
  isOverlay(): boolean;
  isTechno(): boolean;
}

/** Retail UnitClass::Per_Cell_Process admits concrete wall overlays for CrusherAll. */
export function canCrushConcreteWalls(source: { crusher?: boolean; rules: { movementZone?: number } }): boolean {
  return !!source.crusher && source.rules.movementZone === MovementZone.CrusherAll;
}

/** Unit admission and cell entry share the retail ObjectClass::Is_Crushable_By test. */
export function canCrushObject(source: CrushSource, target: CrushTarget): boolean {
  if (!source.crusher && !source.rules.omniCrusher) return false;
  if (target.invulnerableTrait?.isActive()) return false;
  if (target.isOverlay() && target.rules.wall && canCrushConcreteWalls(source)) return true;
  if (source.rules.omniCrusher && target.isTechno() && !target.isBuilding() && !target.rules.omniCrushResistant) {
    return true;
  }
  return target.rules.crushable &&
    (target.rules.deployedCrushable !== false || !target.deployerTrait?.isDeployed());
}
