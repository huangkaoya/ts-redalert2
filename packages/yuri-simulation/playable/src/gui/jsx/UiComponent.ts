type UiObjectFactory<Props, UiObject> = {
  createUiObject(props: Props): UiObject;
};

let __export_UiComponent: typeof i;
class i<Props, UiObject> {
  props: Props;
  uiObject: UiObject;

  constructor(props: Props) {
    ((this.props = props),
      (this.uiObject = (this as this & UiObjectFactory<Props, UiObject>).createUiObject(props)));
  }

  getUiObject(): UiObject {
    return this.uiObject;
  }
}
__export_UiComponent = i;
export { __export_UiComponent as UiComponent };
