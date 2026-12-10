import { Vector3 } from './Vector3';

class i extends THREE.CubicBezierCurve3 {
  constructor(start?: ThreeVector3Like, control1?: ThreeVector3Like, control2?: ThreeVector3Like, end?: ThreeVector3Like) {
    super(start || new Vector3(), control1 || new Vector3(), control2 || new Vector3(), end || new Vector3());
  }
  getPoint(time: number, target?: ThreeVector3Like): ThreeVector3Like {
    return super.getPoint(time, target || new Vector3());
  }
}

export const CubicBezierCurve3: typeof i = i;
export type CubicBezierCurve3 = InstanceType<typeof i>;
