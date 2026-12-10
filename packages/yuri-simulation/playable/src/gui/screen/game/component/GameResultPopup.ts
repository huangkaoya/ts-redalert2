import { HtmlContainer } from '../../../HtmlContainer';
import * as UiObjectModule from '../../../UiObject';
import * as JsxModule from '../../../jsx/jsx';
import { UiComponent } from '../../../jsx/UiComponent';
import type { JsxIntrinsicFactory, JsxRenderable } from '../../../jsx/JsxTypes';

export enum GameResultType {
  SpVictory,
  SpDefeat,
  MpVictory,
  MpDefeat,
}

interface GameResultPopupProps {
  viewport: ScreenRect;
  type: GameResultType;
}

type GameResultUiObject = InstanceType<typeof UiObjectModule.UiObject>;

interface GameResultSprite {
  getSize(): { width: number; height: number };
  setPosition(x: number, y: number): void;
}

let __export_GameResultPopup: typeof i;
class i extends UiComponent<GameResultPopupProps, GameResultUiObject> {
  createUiObject({ viewport }: GameResultPopupProps): GameResultUiObject {
    const UiObject = UiObjectModule.UiObject as new (
      object: ThreeObject3DLike,
      container: HtmlContainer,
    ) => GameResultUiObject;
    const uiObject = new UiObject(new THREE.Object3D(), new HtmlContainer());
    return (
      uiObject.setPosition(viewport.x, viewport.y),
      uiObject.getHtmlContainer()!.setSize(viewport.width, viewport.height),
      uiObject
    );
  }

  defineChildren(): JsxRenderable {
    const { viewport, type } = this.props;
    const jsx = JsxModule.jsx as JsxIntrinsicFactory;
    return jsx('sprite', {
      image: 'grfxtxt.shp',
      palette: 'grfxtxt.pal',
      ref: (sprite: GameResultSprite) => {
        const size = sprite.getSize();
        sprite.setPosition((viewport.width - size.width) / 2, (viewport.height - size.height) / 2);
      },
      frame: type,
    });
  }
}
__export_GameResultPopup = i;
export { __export_GameResultPopup as GameResultPopup };
