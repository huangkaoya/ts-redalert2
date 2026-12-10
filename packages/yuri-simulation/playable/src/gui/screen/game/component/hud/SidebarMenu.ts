import React from 'react';
import type { Palette } from '../../../../../data/Palette';
import type { ShpFile } from '../../../../../data/ShpFile';
import { MenuButton } from '../../../../component/MenuButton';
import { HtmlContainer } from '../../../../HtmlContainer';
import { UiObject } from '../../../../UiObject';
import { createRef, jsx } from '../../../../jsx/jsx';
import { HtmlView } from '../../../../jsx/HtmlView';
import { UiComponent } from '../../../../jsx/UiComponent';
import type { JsxRenderable } from '../../../../jsx/JsxTypes';

interface SidebarMenuButton {
  label: React.ReactNode;
  disabled?: boolean;
  isBottom?: boolean;
  onClick?(): void;
}

interface SidebarMenuProps {
  buttons: SidebarMenuButton[];
  buttonImg: ShpFile;
  buttonPal: Palette | string;
  menuHeight: number;
  portraitWidth?: number;
}

interface PortraitMenuButtonsProps {
  buttons: SidebarMenuButton[];
}

export const PORTRAIT_MENU_BUTTONS_HEIGHT = 104;

function PortraitMenuButtons({ buttons }: PortraitMenuButtonsProps): React.ReactElement {
  return React.createElement(
    'div',
    {
      className: 'ra2web-portrait-menu-buttons',
      style: {
        display: 'grid',
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        gridAutoRows: 'minmax(44px, auto)',
        gap: 8,
        maxHeight: PORTRAIT_MENU_BUTTONS_HEIGHT,
        overflowY: 'auto',
        overscrollBehavior: 'contain',
        touchAction: 'pan-y',
        padding: 2,
        boxSizing: 'border-box',
      },
      onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => event.stopPropagation(),
      onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => event.stopPropagation(),
      onTouchStart: (event: React.TouchEvent<HTMLDivElement>) => event.stopPropagation(),
      onTouchEnd: (event: React.TouchEvent<HTMLDivElement>) => event.stopPropagation(),
    },
    buttons.map((button, index) => React.createElement(
      'button',
      {
        key: index,
        type: 'button',
        disabled: button.disabled === true,
        'data-portrait-menu-button': index,
        'data-portrait-menu-bottom': button.isBottom === true,
        onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
          event.stopPropagation();
          if (!button.disabled) button.onClick?.();
        },
        style: {
          minHeight: 44,
          minWidth: 0,
          margin: 0,
          padding: '8px 10px',
          boxSizing: 'border-box',
          border: '1px solid #84969f',
          borderRadius: 3,
          background: 'linear-gradient(#293840, #101a21)',
          boxShadow: 'inset 0 1px 0 #4a5c63, 0 2px 3px #0008',
          color: button.disabled ? '#738087' : '#e6eef0',
          font: '600 15px "Fira Sans Condensed", Arial, sans-serif',
          lineHeight: '20px',
          whiteSpace: 'normal',
          overflowWrap: 'anywhere',
          touchAction: 'manipulation',
          cursor: button.disabled ? 'default' : 'pointer',
        },
      },
      button.label,
    )),
  );
}

type SidebarMenuUiObject = UiObject;

interface SidebarMenuSprite {
  setFrame(frame: number): void;
}

type JsxFactory = (type: unknown, props: unknown, ...children: unknown[]) => JsxRenderable;

const sidebarMenuJsx = jsx as JsxFactory;

export class SidebarMenu extends UiComponent<SidebarMenuProps, SidebarMenuUiObject> {
  createUiObject(): SidebarMenuUiObject {
    return new UiObject(new THREE.Object3D(), new HtmlContainer());
  }

  defineChildren(): JsxRenderable[] {
    if (this.props.portraitWidth !== undefined) {
      if (!(this.props.portraitWidth > 0)) throw new RangeError('Portrait menu width must be positive');
      return [sidebarMenuJsx(HtmlView, {
        component: PortraitMenuButtons,
        props: { buttons: this.props.buttons },
        width: this.props.portraitWidth,
        height: PORTRAIT_MENU_BUTTONS_HEIGHT,
      })];
    }
    return this.props.buttons.map((button, index) => this.createButton(button, index));
  }

  private createButton(button: SidebarMenuButton, index: number): JsxRenderable {
    const { buttonImg } = this.props;
    const position = {
      x: 0,
      y: button.isBottom ? this.props.menuHeight - buttonImg.height : index * buttonImg.height,
    };
    const box = {
      x: position.x,
      y: position.y,
      width: buttonImg.width,
      height: buttonImg.height,
    };
    const sprite = createRef<SidebarMenuSprite>();
    return sidebarMenuJsx(
      'fragment',
      null,
      sidebarMenuJsx('sprite', {
        image: buttonImg,
        palette: this.props.buttonPal,
        x: position.x,
        y: position.y,
        ref: sprite,
      }),
      sidebarMenuJsx(HtmlView, {
        component: MenuButton,
        props: {
          buttonConfig: {
            label: button.label,
            disabled: !!button.disabled,
          },
          box,
          onMouseDown: () => {
            sprite.current!.setFrame(1);
            const onMouseUp = () => {
              sprite.current!.setFrame(0);
              document.removeEventListener('mouseup', onMouseUp);
            };
            document.addEventListener('mouseup', onMouseUp);
          },
          onClick: () => {
            button.onClick?.();
          },
        },
      }),
    );
  }
}
