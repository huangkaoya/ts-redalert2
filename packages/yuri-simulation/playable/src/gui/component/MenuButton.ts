import React from 'react';

export interface MenuButtonConfig {
  label: React.ReactNode;
  disabled: boolean;
  tooltip?: string;
}
export interface MenuButtonBox {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface MenuButtonProps {
  buttonConfig?: MenuButtonConfig;
  box: MenuButtonBox;
  onMouseDown?: React.MouseEventHandler<HTMLElement>;
  onMouseUp?: React.MouseEventHandler<HTMLElement>;
  onClick?: React.MouseEventHandler<HTMLElement>;
}

let __export_MenuButton: typeof r;
class r extends React.Component<MenuButtonProps> {
  render(): React.ReactElement | null {
    var e = this.props['buttonConfig'];
    return e
      ? React.createElement(
          'div',
          {
            className: this.getClassName(e),
            style: this.getStyle(),
            onMouseDown: (e) => this.onMouseDown(e),
            onMouseUp: (e) => this.onMouseUp(e),
            onClick: (e) => this.onClick(e),
            'data-r-tooltip': e.tooltip,
          } as React.HTMLAttributes<HTMLDivElement>,
          e.label,
        )
      : null;
  }
  getClassName(e: MenuButtonConfig): string {
    let t = ['menu-button'];
    return (e.disabled && t.push('disabled'), t.join(' '));
  }
  getStyle(): React.CSSProperties {
    var e = this.props.box;
    return {
      position: 'absolute',
      left: e.x,
      top: e.y,
      width: e.width,
      height: e.height,
      lineHeight: e.height + 1 + 'px',
    };
  }
  onMouseDown(e: React.MouseEvent<HTMLElement>): void {
    !this.props.buttonConfig!.disabled && this.props.onMouseDown && this.props.onMouseDown(e);
  }
  onMouseUp(e: React.MouseEvent<HTMLElement>): void {
    !this.props.buttonConfig!.disabled && this.props.onMouseUp && this.props.onMouseUp(e);
  }
  onClick(e: React.MouseEvent<HTMLElement>): void {
    !this.props.buttonConfig!.disabled && this.props.onClick && this.props.onClick(e);
  }
}
__export_MenuButton = r;
export { __export_MenuButton as MenuButton };
