import type { Game } from '../../Game';
import type { GameObjectLimboData, GamePlayer, GameTechnoObject } from '../../GameContracts';
import type { OreTile } from '../task/harvester/GatherOreTaskTypes';
import type { HarvesterGame, HarvesterTrait, HarvesterUnit } from './HarvesterTrait';
import type { MindControllableObject, MindControlGame } from './MindControlTypes';
import type { MindControllableTrait } from './MindControllableTrait';
import type { MindControllerTrait } from './MindControllerTrait';
import type { TransportTrait } from './TransportTrait';
import { prepareControlTransfer } from './prepareControlTransfer';

export type RepeatCaptureTransferGame = Pick<InstanceType<typeof Game>,
  'alliances' | 'changeObjectOwner' | 'getCivilianPlayer' | 'getUnitSelection' |
  'scenarioTeamRuntime' | 'events' | 'afterTick' | 'map' | 'rules' | 'gameOpts' |
  'usesStockResourceEconomy' | 'currentTick'>;

interface TransferUnit extends GameTechnoObject, Pick<MindControllableObject, 'unitOrderTrait' | 'moveTrait' | 'attackTrait'> {
  isDisposed: boolean;
  limboData: GameObjectLimboData | undefined;
  attackTrait?: NonNullable<MindControllableObject['attackTrait']> & { clearDistributedTargeting?(): void };
  rules: GameTechnoObject['rules'] & { consideredAircraft?: boolean; spawned?: boolean };
  dockableTrait?: { dock?: object };
  locomotorLiftTrait?: { isLifted(): boolean; getTarget(): unknown };
  mindControllableTrait?: Pick<InstanceType<typeof MindControllableTrait>, 'detachTemporaryControl' | 'isPermanentlyControlled'> & {
    getOriginalOwner(): GamePlayer | undefined;
  };
  mindControllerTrait?: Pick<InstanceType<typeof MindControllerTrait>, 'releaseTargets'>;
  transportTrait?: Pick<InstanceType<typeof TransportTrait>, 'resetForControlTransfer'> & { units: TransferUnit[] };
  invulnerableTrait?: { isActive(): boolean };
  warpedOutTrait?: { isActive(): boolean };
  berserkTrait?: { isActive(): boolean };
  submergibleTrait?: { isSubmerged(): boolean };
  parasiteableTrait?: { isInfested(): boolean };
  temporalTrait?: { getTarget(): unknown };
  drainPowerTrait?: { isActive(): boolean };
  airSpawnTrait?: object;
  slaveMinerTrait?: object;
  slaveOwner?: object;
  harvesterTrait?: Pick<HarvesterTrait, 'restartAfterHostileCapture'>;
}

interface TransferPlan {
  host: TransferSnapshot;
  riders: TransferSnapshot[];
}

interface TransferSnapshot {
  unit: TransferUnit;
  owner: GamePlayer;
  tile: GameTechnoObject['tile'];
}

function areFriendly(receiver: GamePlayer, owner: GamePlayer, game: RepeatCaptureTransferGame): boolean {
  return receiver === owner || game.alliances.areAllied(receiver, owner);
}

function isTransferable(unit: TransferUnit): boolean {
  return unit.isUnit() && !unit.isAircraft() && !unit.isDestroyed && !unit.isDisposed && !unit.isCrashing &&
    unit.rules.legalTarget && !unit.rules.consideredAircraft && !unit.rules.spawned && unit.owner.isCombatant() &&
    unit.owner.getOwnedObjectById(unit.id) === unit && !unit.dockableTrait?.dock &&
    !unit.invulnerableTrait?.isActive() && !unit.warpedOutTrait?.isActive() &&
    !unit.locomotorLiftTrait?.isLifted() && !unit.locomotorLiftTrait?.getTarget() &&
    !unit.berserkTrait?.isActive() && !unit.submergibleTrait?.isSubmerged() &&
    !unit.parasiteableTrait?.isInfested() && !unit.temporalTrait?.getTarget() && !unit.drainPowerTrait?.isActive() &&
    !unit.airSpawnTrait && !unit.slaveMinerTrait && !unit.slaveOwner && !unit.mindControllableTrait?.isPermanentlyControlled();
}

function planTransfer(candidate: GameTechnoObject, receiver: GamePlayer, game: RepeatCaptureTransferGame): TransferPlan | undefined {
  const host = candidate as TransferUnit;
  if (!receiver.isCombatant() || !host.isSpawned || host.limboData || !isTransferable(host) ||
      areFriendly(receiver, host.owner, game)) return;

  const baseOwner = host.mindControllableTrait?.getOriginalOwner() ?? host.owner;
  const riders: TransferSnapshot[] = [];
  const seen = new Set<TransferUnit>();
  for (const rider of host.transportTrait?.units ?? []) {
    if (rider === host || seen.has(rider) || rider.isSpawned || rider.limboData?.boardedTransport !== host ||
        !rider.limboData.inTransport || rider.limboData.inGarrison || rider.transportTrait?.units.length ||
        !isTransferable(rider)) return;
    seen.add(rider);
    if (areFriendly(receiver, rider.owner, game)) continue;
    if (rider.owner !== baseOwner) return;
    riders.push({ unit: rider, owner: rider.owner, tile: rider.tile });
  }
  return { host: { unit: host, owner: host.owner, tile: host.tile }, riders };
}

export function canTransferRepeatCaptureUnit(unit: GameTechnoObject, receiver: GamePlayer, game: RepeatCaptureTransferGame): boolean {
  return planTransfer(unit, receiver, game) !== undefined;
}

function canCommit(target: TransferSnapshot, receiver: GamePlayer, game: RepeatCaptureTransferGame, carrier?: TransferUnit): boolean {
  const { unit, owner, tile } = target;
  if (unit.owner !== owner || !receiver.isCombatant() || !isTransferable(unit) || areFriendly(receiver, owner, game))
    return false;
  return carrier
    ? carrier.isSpawned && !carrier.isDestroyed && !carrier.isDisposed && carrier.owner === receiver &&
      !unit.isSpawned && unit.limboData?.boardedTransport === carrier && !!unit.limboData.inTransport &&
      !!carrier.transportTrait?.units.includes(unit)
    : unit.isSpawned && !unit.limboData && unit.tile === tile;
}

function commitTransfer(target: TransferSnapshot, receiver: GamePlayer, game: RepeatCaptureTransferGame, carrier?: TransferUnit): boolean {
  if (!canCommit(target, receiver, game, carrier)) return false;
  const { unit } = target;
  unit.transportTrait?.resetForControlTransfer();
  prepareControlTransfer(unit, receiver, game);
  if (!canCommit(target, receiver, game, carrier)) return false;

  unit.mindControllableTrait?.detachTemporaryControl();
  if (unit.limboData) {
    unit.limboData.selected = false;
    delete unit.limboData.controlGroup;
  }
  game.getUnitSelection().resetUnitState(unit);
  unit.attackTrait?.clearDistributedTargeting?.();
  game.changeObjectOwner(unit, receiver);
  if (unit.owner === receiver && !unit.isDestroyed && unit.isSpawned && unit.harvesterTrait)
    unit.harvesterTrait.restartAfterHostileCapture(unit as unknown as HarvesterUnit<OreTile>, game as unknown as HarvesterGame);
  return true;
}

export function transferRepeatCaptureUnits(units: readonly GameTechnoObject[], receiver: GamePlayer, game: RepeatCaptureTransferGame): number {
  const plans = [...new Set(units)].sort((left, right) => left.id - right.id).flatMap(unit => {
    const plan = planTransfer(unit, receiver, game);
    return plan ? [plan] : [];
  });
  const controllers: TransferUnit[] = [];
  let transferred = 0;
  for (const { host, riders } of plans) {
    // Previous ownership notifications were synchronous. Recheck membership and
    // the original planned owners before admitting the next transport cohort.
    const current = planTransfer(host.unit, receiver, game);
    if (!current || current.riders.length !== riders.length || current.riders.some((rider, index) =>
      rider.unit !== riders[index].unit || rider.owner !== riders[index].owner)) continue;

    if (!commitTransfer(host, receiver, game)) continue;
    transferred++;
    if (host.unit.mindControllerTrait) controllers.push(host.unit);
    for (const rider of riders) {
      if (commitTransfer(rider, receiver, game, host.unit) && rider.unit.mindControllerTrait) controllers.push(rider.unit);
    }
  }

  // A controller and its victim can both be captured. After direct handoff of
  // those victims, the controller's list contains only uncaptured targets.
  for (const controller of controllers) {
    if (!controller.isDestroyed && !controller.isDisposed && controller.owner === receiver)
      controller.mindControllerTrait?.releaseTargets(game as unknown as MindControlGame);
  }
  return transferred;
}
