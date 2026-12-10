import type { Palette } from '../../../../../data/Palette';
import type { ShpFile } from '../../../../../data/ShpFile';
import { UiObject } from '../../../../UiObject';
import { jsx } from '../../../../jsx/jsx';
import { UiComponent } from '../../../../jsx/UiComponent';
import type { JsxIntrinsicFactory, JsxRenderable } from '../../../../jsx/JsxTypes';

interface SidebarIconButtonProps {
  image: ShpFile | string;
  palette: Palette | string;
  x?: number;
  y?: number;
  imageFrameOffset?: number;
  zIndex?: number;
  toggle?: boolean;
  disabled?: boolean;
  onClick?(): void;
  tooltip?: string;
}

interface SidebarIconButtonSprite {
  setFrame(frame: number): void;
}

type SidebarIconButtonUiObject = UiObject;

interface SidebarPointerEvent {
  button: number;
  stopPropagation?(): void;
}

const sidebarJsx = jsx as JsxIntrinsicFactory;

export class SidebarIconButton extends UiComponent<SidebarIconButtonProps, SidebarIconButtonUiObject> {
  private toggle: boolean | undefined = this.props.toggle;
  private disabled = !!this.props.disabled;
  private sprite: SidebarIconButtonSprite | undefined;

  private readonly handleMouseDown = (): void => {
    if (this.disabled) return;
    if (this.toggle === undefined) this.sprite!.setFrame((this.props.imageFrameOffset ?? 0) + 1);
    document.addEventListener('mouseup', this.onDocumentMouseUp);
    document.addEventListener('touchend', this.onDocumentMouseUp);
    document.addEventListener('touchcancel', this.onDocumentMouseUp);
  };

  private readonly onDocumentMouseUp = (): void => {
    if (this.toggle === undefined) this.sprite!.setFrame(this.props.imageFrameOffset ?? 0);
    document.removeEventListener('mouseup', this.onDocumentMouseUp);
    document.removeEventListener('touchend', this.onDocumentMouseUp);
    document.removeEventListener('touchcancel', this.onDocumentMouseUp);
  };

  createUiObject(): SidebarIconButtonUiObject {
    return new UiObject(new THREE.Object3D());
  }

  defineChildren(): JsxRenderable {
    const { image, imageFrameOffset, palette, x, y, onClick, tooltip } = this.props;
    return sidebarJsx('sprite', {
      image,
      palette,
      x,
      y,
      frame: this.getBaseFrameNo(imageFrameOffset ?? 0),
      onClick: (event: SidebarPointerEvent) => {
        event.stopPropagation?.();
        if (event.button === 0 && !this.disabled) onClick?.();
      },
      onMouseDown: (event: SidebarPointerEvent) => {
        event.stopPropagation?.();
        this.handleMouseDown();
      },
      onMouseUp: (event: SidebarPointerEvent) => {
        event.stopPropagation?.();
      },
      tooltip,
      ref: (sprite: SidebarIconButtonSprite) => {
        this.sprite = sprite;
      },
    });
  }

  private getBaseFrameNo(offset: number): number {
    return offset + (this.disabled ? 2 : this.toggle ? 1 : 0);
  }

  setToggleState(toggle: boolean): void {
    if (this.toggle === toggle) return;
    this.toggle = toggle;
    this.sprite!.setFrame(this.getBaseFrameNo(this.props.imageFrameOffset ?? 0));
  }

  setDisabled(disabled: boolean): void {
    if (this.disabled === disabled) return;
    this.disabled = disabled;
    this.sprite!.setFrame(this.getBaseFrameNo(this.props.imageFrameOffset ?? 0));
  }

  onDispose(): void {
    document.removeEventListener('mouseup', this.onDocumentMouseUp);
    document.removeEventListener('touchend', this.onDocumentMouseUp);
    document.removeEventListener('touchcancel', this.onDocumentMouseUp);
  }
}
