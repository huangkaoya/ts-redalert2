import * as React from 'react';
import type { DialogButton, DialogProps } from './DialogTypes';

let __export_Dialog: typeof r;
class r extends React.Component<DialogProps> {
  render(): React.ReactNode {
    return this.props.hidden
      ? null
      : React.createElement(
          'div',
          {
            style: this.getWrapperStyle(),
          },
          React.createElement(
            'div',
            {
              className: 'message-box ' + (this.props.className || ''),
            },
            React.createElement(
              'div',
              {
                className: 'message-box-content',
              },
              this.props.children,
            ),
            React.createElement(
              'div',
              {
                className: 'message-box-footer',
              },
              this.props.buttons.map((e, t) => this.renderButton(e, t)),
            ),
          ),
        );
  }
  renderButton(e: DialogButton, t: number): React.ReactElement {
    return React.createElement(
      'button',
      {
        key: t,
        className: 'dialog-button',
        onClick: e.onClick,
        disabled: e.disabled,
      },
      e.label,
    );
  }
  getWrapperStyle(): React.CSSProperties {
    var e = this.props.viewport;
    return {
      position: 'absolute',
      top: e.x,
      left: e.y,
      width: e.width,
      height: e.height,
      zIndex: this.props.zIndex,
    };
  }
}
__export_Dialog = r;
export { __export_Dialog as Dialog };
