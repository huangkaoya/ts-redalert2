import React from 'react';

export interface ToastsProps {
  messages: string[];
  viewport: ScreenRect;
  zIndex: number;
}

let __export_Toasts: (props: ToastsProps) => React.ReactElement;
__export_Toasts = ({ messages, viewport, zIndex }) => {
  return React.createElement(
    'div',
    {
      style: {
        position: 'absolute',
        top: viewport.x,
        left: viewport.y,
        width: viewport.width,
        zIndex,
      },
    },
    React.createElement(
      'div',
      {
        className: 'toasts',
      },
      messages.map((message, index) =>
        React.createElement(
          'div',
          {
            key: index,
            className: 'toast',
          },
          message,
        ),
      ),
    ),
  );
};
export { __export_Toasts as Toasts };
