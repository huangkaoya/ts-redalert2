import { LineCurve } from './LineCurve';

let __export_CurvePath: typeof r;
class r extends THREE.CurvePath {
  closePath(): void {
    let firstPoint = this.curves[0].getPoint(0);
    var lastPoint = this.curves[this.curves.length - 1].getPoint(1);
    firstPoint.equals(lastPoint) || this.curves.push(new LineCurve(lastPoint, firstPoint));
  }
}
__export_CurvePath = r;
export { __export_CurvePath as CurvePath };
