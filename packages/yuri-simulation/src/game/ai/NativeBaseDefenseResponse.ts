import { nativeTeamDistance } from './NativeTeamThreatTargets';

type Coord = readonly [number, number, number];
type TargetDisposition = 'attacker' | 'other-armed' | undefined;

export function nativeBaseDefenseScore({
  attacker, current, range, speed, threat, target, harvest, otherTeam,
}: {
  attacker?: Coord;
  current: Coord;
  range: number;
  speed: number;
  threat: number;
  target?: TargetDisposition;
  harvest?: boolean;
  otherTeam?: boolean;
}): number {
  if (!attacker) return 0;
  if (target === 'attacker') return -threat | 0;
  if (target === 'other-armed' || harvest || otherTeam || !threat) return 0;
  const remaining = (nativeTeamDistance(current, attacker) - range) | 0;
  const score = threat << 10;
  if (remaining <= 0) return score;
  const travel = (speed >>> 0) <= 1 ? remaining :
    speed > 0 ? Math.max(1, Math.trunc(remaining / speed)) : 1;
  return Math.max(1, Math.trunc(score / travel));
}

/** RespondToBaseAttack's retained six slots, including retail's initial zero minimum. */
export class NativeBaseDefenseSelection<T> {
  private minimum = 0;
  private readonly slots: Array<{ member: T; score: number }> = [];

  constructor(public budget: number) {}

  consider(member: T, score: number, infantry: boolean, selfAnchor = false): void {
    if (!score) return;
    if (selfAnchor) {
      if (infantry) score = Math.imul(score, 100);
      else if (score > 0) score = Math.imul(score, 10);
    }
    if (score < 0) {
      this.budget = (this.budget + score) | 0;
      return;
    }
    if (this.slots.length < 6) {
      this.slots.push({ member, score });
      return;
    }
    if (score <= this.minimum) return;
    const previousMinimum = this.minimum;
    this.minimum = score;
    for (const slot of this.slots) {
      if (slot.score === previousMinimum) {
        slot.member = member;
        slot.score = score;
      } else if (slot.score < this.minimum) this.minimum = slot.score;
    }
  }

  ranked(): T[] {
    const ranked = [...this.slots];
    for (let index = 0; index < ranked.length; index++) {
      for (let later = index + 1; later < ranked.length; later++) {
        if (ranked[index].score < ranked[later].score) {
          [ranked[index], ranked[later]] = [ranked[later], ranked[index]];
        }
      }
    }
    return ranked.map(({ member }) => member);
  }
}
