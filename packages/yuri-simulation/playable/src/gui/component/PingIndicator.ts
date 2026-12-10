import React from 'react';
import * as ImageModule from './Image';
import type { ImageComponent } from './ImageContext';
import { getPingQuality, pingIconByQuality } from './PingTypes';

const Image = ImageModule.Image as ImageComponent;

export interface PingIndicatorProps {
  ping?: number;
  strings: StringLookup;
}

let __export_PingIndicator: (props: PingIndicatorProps) => React.ReactElement;
__export_PingIndicator = ({ ping, strings }) => {
    const tooltip = undefined !== ping ? strings.get('Msg:PingInfo', ping) : undefined;
    return React.createElement(
      'div',
      {
        className: 'ping-indicator',
        'data-r-tooltip': tooltip,
        title: tooltip,
      },
      undefined !== ping
        ? React.createElement(Image, {
            src: pingIconByQuality.get(getPingQuality(ping)) + '.pcx',
          })
        : null,
    );
  };
export { __export_PingIndicator as PingIndicator };
