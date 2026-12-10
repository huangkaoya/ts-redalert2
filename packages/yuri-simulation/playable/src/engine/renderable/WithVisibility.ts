export interface RenderableVisibilityTarget { get3DObject(): Pick<ThreeObject3DLike, 'visible'> | undefined }
let __export_WithVisibility: typeof i;
class i {
  visible: boolean;
  target: RenderableVisibilityTarget | undefined;

  constructor() {
    this.visible = !0;
  }
  setVisible(visible: boolean): void {
    ((this.visible = visible), this.updateVisibility());
  }
  isVisible(): boolean {
    return this.visible;
  }
  updateVisibility(): void {
    if (this.target) {
      let object3D = this.target.get3DObject();
      object3D && (object3D.visible = this.visible);
    }
  }
  applyTo(target: RenderableVisibilityTarget): void {
    ((this.target = target), this.updateVisibility());
  }
}
__export_WithVisibility = i;
export { __export_WithVisibility as WithVisibility };
