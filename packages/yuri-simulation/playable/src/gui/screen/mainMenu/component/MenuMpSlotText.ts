import React from 'react';
import * as ImageModule from '../../../component/Image';
import type { ImageComponent } from '../../../component/ImageContext';

const Image = ImageModule.Image as ImageComponent;

export interface MenuMpSlotTextProps {
  text: string;
  icon?: string;
  tooltip?: string;
}

let __export_MenuMpSlotText: (props: MenuMpSlotTextProps) => React.ReactElement;
__export_MenuMpSlotText = ({ text: e, icon: t, tooltip: i }) =>
  React.createElement(
    'div',
    {
      className: 'menu-mp-slot',
    },
    React.createElement(
      'pre',
      {
        className: 'menu-mp-slot-text',
      },
      e,
    ),
    t &&
      React.createElement(
        'div',
        {
          className: 'menu-mp-slot-icon',
          'data-r-tooltip': i,
        },
        React.createElement(Image, {
          src: t,
        }),
      ),
  );
export { __export_MenuMpSlotText as MenuMpSlotText };
