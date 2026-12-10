import { EventType } from './EventType';

export class UnitDeployUndeployEvent<Unit = object, DeployType = string> {
  unit: Unit;
  deployType: DeployType;
  type: EventType.UnitDeployUndeploy;

  constructor(unit: Unit, deployType: DeployType, readonly animation?: { image: string; startSound?: string }) {
    ((this.unit = unit), (this.deployType = deployType), (this.type = EventType.UnitDeployUndeploy));
  }
}
