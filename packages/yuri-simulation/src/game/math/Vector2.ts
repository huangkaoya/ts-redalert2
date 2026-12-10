import { GameMath } from './GameMath';

class i extends THREE.Vector2 {
  length(): number {
    return GameMath.sqrt(this.x * this.x + this.y * this.y);
  }
  angle(): number {
    let e = GameMath.atan2(this.y, this.x);
    return (e < 0 && (e += 2 * Math.PI), e);
  }
  distanceTo(e: Pick<ThreeVector2Like, 'x' | 'y'>): number {
    return GameMath.sqrt(this.distanceToSquared(e));
  }
  rotateAround(e: ThreeVector2Like, t: number): this {
    var i = GameMath.cos(t),
      r = GameMath.sin(t),
      s = this.x - e.x,
      a = this.y - e.y;
    return ((this.x = s * i - a * r + e.x), (this.y = s * r + a * i + e.y), this);
  }
}

/** Value is the real class; type stays structural for API / duck consumers. */
export const Vector2: typeof i = i;
export type Vector2 = ThreeVector2Like;
