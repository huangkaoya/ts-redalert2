let __export_ExtraLightHelper: typeof i;
class i {
  static multiplyShp(target: ThreeVector3Like, base: ThreeVector3Like, factor: number): void {
    target.copy(base).add(base.clone().addScalar(1).multiplyScalar(factor));
  }

  static multiplyVxl(target: ThreeVector3Like, base: ThreeVector3Like, factor: number, extraFactor: number): void {
    target.copy(base).addScalar(2 * extraFactor * factor);
  }
}
__export_ExtraLightHelper = i;
export { __export_ExtraLightHelper as ExtraLightHelper };
