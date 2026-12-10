import { UiObject } from '../../../UiObject';
import type { RadarEventAnimationRules } from '../../../../game/rules/general/RadarRules';

let __export_MinimapPing: typeof r;
class r extends UiObject {
  private readonly radarRules: RadarEventAnimationRules;
  private readonly hiColor: ThreeColorLike;
  private readonly lowColor: ThreeColorLike;
  private readonly matHiColor: ThreeColorLike;
  private readonly matLowColor: ThreeColorLike;
  private colorLerpFactor: number;
  private lastUpdate: number | undefined;

  constructor(
    radarRules: RadarEventAnimationRules,
    highColor: number,
    lowColor: number,
  ) {
    super();
    ((this.radarRules = radarRules),
      (this.colorLerpFactor = 0),
      (this.hiColor = new THREE.Color(highColor)),
      (this.lowColor = new THREE.Color(lowColor)),
      (this.matHiColor = this.hiColor.clone()),
      (this.matLowColor = this.lowColor.clone()));
    const radius = radarRules.eventMinRadius;
    const pingLine = this.createPingRectLine(radius, radius, this.matHiColor, this.matLowColor);
    ((pingLine.name = 'minimap_ping'),
      (pingLine.scale.x = 15),
      (pingLine.scale.y = 15),
      this.set3DObject(pingLine),
      (this.get3DObject().matrixAutoUpdate = !0));
  }

  createPingRectLine(width: number, height: number, highColor: ThreeColorLike, lowColor: ThreeColorLike): ThreeLineSegmentsLike {
    const geometry = new THREE.Geometry();
    const vertices = [
      new THREE.Vector3(-0.5 * width, -0.5 * height, 0),
      new THREE.Vector3(-0.5 * width, 0.5 * height, 0),
      new THREE.Vector3(0.5 * width, 0.5 * height, 0),
      new THREE.Vector3(0.5 * width, -0.5 * height, 0),
    ];
    const colors = [highColor, lowColor];
    vertices.forEach((vertex, index) => {
      (geometry.vertices.push(vertex, vertices[(index + 1) % vertices.length]),
        geometry.colors.push(colors[index % 2], colors[(index + 1) % 2]));
    });
    const material = new THREE.LineBasicMaterial({
      vertexColors: THREE.VertexColors,
      side: THREE.DoubleSide,
    });
    return new THREE.LineSegments(geometry, material);
  }

  get3DObject(): ThreeLineSegmentsLike {
    return super.get3DObject() as ThreeLineSegmentsLike;
  }

  update(time: number): void {
    (super.update(time), this.lastUpdate || (this.lastUpdate = time));
    let ticks = ((time - this.lastUpdate) / 1e3) * 60;
    this.lastUpdate = time;
    const object = this.get3DObject();
    const scaleStep = this.radarRules.eventSpeed / this.radarRules.eventMinRadius;
    ((object.scale.x = Math.max(1, object.scale.x - scaleStep * ticks)),
      (object.scale.y = Math.max(1, object.scale.y - scaleStep * ticks)),
      (object.rotation.z = object.rotation.z + this.radarRules.eventRotationSpeed * ticks),
      1 === object.scale.x &&
        (object.rotation.z = Math.min(object.rotation.z, (Math.floor(object.rotation.z / (Math.PI / 2)) * Math.PI) / 2)),
      (this.colorLerpFactor = (this.colorLerpFactor + this.radarRules.eventColorSpeed * ticks) % 2));
    ticks = Math.min(1, this.colorLerpFactor) - Math.max(0, this.colorLerpFactor - 1);
    (this.matHiColor.copy(this.hiColor).lerp(this.lowColor, ticks),
      this.matLowColor.copy(this.lowColor).lerp(this.hiColor, ticks),
      (object.geometry.colorsNeedUpdate = !0));
  }

  destroy(): void {
    (super.destroy(), this.get3DObject().material.dispose(), this.get3DObject().geometry.dispose());
  }
}
__export_MinimapPing = r;
export { __export_MinimapPing as MinimapPing };
