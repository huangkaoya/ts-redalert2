import React from 'react';
import * as ImageModule from './Image';
import type { ImageComponent } from './ImageContext';

const Image = ImageModule.Image as ImageComponent;

export interface ChannelOpIndicatorProps {
  operator: boolean;
}

let __export_ChannelOpIndicator: (props: ChannelOpIndicatorProps) => React.ReactElement;
__export_ChannelOpIndicator = ({ operator }) =>
  React.createElement(
    'div',
    {
      className: 'channel-op-indicator',
    },
    operator
      ? React.createElement(Image, {
          src: 'woloper.pcx',
        })
      : null,
  );
export { __export_ChannelOpIndicator as ChannelOpIndicator };
