import { CanvasUtils, type DrawTextOptions } from './CanvasUtils';

let __export_OverlayUtils: typeof OverlayUtils;
class OverlayUtils {
  static createGroundCircle(e: number, t: number | string): ThreeLineLike {
    var i = new THREE.LineBasicMaterial({
      color: t,
      transparent: !0,
      depthTest: !1,
      depthWrite: !1,
    });
    let r = new THREE.CircleGeometry(e, 64);
    (r.vertices.shift(), r.vertices.push(r.vertices[0]));
    let s = new THREE.Line(r, i);
    return ((s.rotation.x = Math.PI / 2), (s.renderOrder = 1e6), s);
  }
  static createTextBox(e: string, t: DrawTextOptions): HTMLCanvasElement {
    let i = document.createElement('canvas');
    i.width = i.height = 0;
    var r = i.getContext('2d', {
      alpha: !t.backgroundColor || !!t.backgroundColor.match(/^rgba/),
    }) as CanvasRenderingContext2D;
    return (
      CanvasUtils.drawText(r, e, 0, 0, {
        ...t,
        autoEnlargeCanvas: !0,
      }),
      i
    );
  }
}
__export_OverlayUtils = OverlayUtils;
export { __export_OverlayUtils as OverlayUtils };
