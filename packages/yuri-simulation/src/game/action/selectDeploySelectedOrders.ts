import {
  isTickTankDeployToggle,
  isTickTankVehicleForm,
} from '../gameobject/tickTank';
import type {
  TickTankDeployRulesLookup,
  TickTankDeployToggleObject,
} from '../gameobject/tickTank';

export interface DeploySelectedSourceObject extends TickTankDeployToggleObject {
  isInfantry(): boolean;
  deployerTrait?: { isDeployed(): boolean };
}

export interface DeploySelectedOrder<T extends DeploySelectedSourceObject = DeploySelectedSourceObject> {
  sourceObject: T;
}

export function selectToggleDeployOrders<T>(
  orders: readonly T[],
  isUndeployed: (order: T) => boolean,
): T[] {
  const undeployed = orders.filter(isUndeployed);
  return undeployed.length ? undeployed : [...orders];
}

export function isDeploySelectedUndeployed<T extends DeploySelectedOrder>(
  order: T,
  rules: TickTankDeployRulesLookup,
): boolean {
  const object = order.sourceObject;
  if ((object.isInfantry() || object.isVehicle()) && object.deployerTrait) {
    return object.deployerTrait.isDeployed() !== true;
  }
  return isTickTankVehicleForm(object, rules);
}

export function selectDeploySelectedOrders<T extends DeploySelectedOrder>(
  deploys: readonly T[],
  rules: TickTankDeployRulesLookup,
): T[] {
  const toggle: T[] = [];
  const passthrough: T[] = [];
  for (const order of deploys) {
    const object = order.sourceObject;
    if ((object.isInfantry() || object.isVehicle()) && object.deployerTrait) {
      toggle.push(order);
    } else if (isTickTankDeployToggle(object, rules)) {
      toggle.push(order);
    } else {
      passthrough.push(order);
    }
  }
  return [
    ...passthrough,
    ...selectToggleDeployOrders(toggle, (order) => isDeploySelectedUndeployed(order, rules)),
  ];
}
